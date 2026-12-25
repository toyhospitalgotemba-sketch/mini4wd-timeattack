import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Chevron, Dialog, Icon, PageHead, PinPad, useToast } from '../components/ui.jsx';
import { formatDateShort, todayStr } from '../lib/format.js';
import { hasAdminSession, lockAdmin, unlockAdmin } from '../lib/adminSession.js';

function EventRows({ events, onSetLive, busyId, showEdit }) {
  if (!events.length) return <p className="hint">まだ開催がありません</p>;
  return (
    <div className="col" style={{ gap: 8 }}>
      {events.map((e) => (
        <div key={e.id} className="card row between organizer-event-row">
          <div className="col" style={{ gap: 3, minWidth: 0 }}>
            <div className="row wrap" style={{ gap: 6 }}>
              <b style={{ fontSize: 17 }}>{formatDateShort(e.event_date)}</b>
              {e.is_live && <span className="badge">開催中</span>}
              {e.is_demo && <span className="badge dark">デモ</span>}
            </div>
            <div className="hint">{e.place || '場所未定'}{e.course_name ? `　${e.course_name}` : ''}</div>
            {!e.is_live && (
              <button type="button" className="btn line sm" style={{ alignSelf: 'flex-start' }}
                disabled={busyId === e.id} onClick={() => onSetLive(e)}>
                この開催を「開催中」にする
              </button>
            )}
          </div>
          {showEdit && <Link className="btn line sm" to={`/events/${e.id}/edit`}>変更</Link>}
        </div>
      ))}
    </div>
  );
}

export default function Organizer() {
  const { me, events, liveEvent, api, loading } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [unlocked, setUnlocked] = useState(() => hasAdminSession());
  const [pinError, setPinError] = useState('');
  const [panel, setPanel] = useState(null); // live | events | demo
  const [wifiId, setWifiId] = useState(() => localStorage.getItem('m4wd-wifi-id') || '');
  const [wifiPw, setWifiPw] = useState(() => localStorage.getItem('m4wd-wifi-pw') || '');
  const saveWifi = () => {
    localStorage.setItem('m4wd-wifi-id', wifiId.trim());
    localStorage.setItem('m4wd-wifi-pw', wifiPw);
    say('Wi-Fiを保存したよ');
  };
  const copyPw = async () => {
    try { await navigator.clipboard.writeText(wifiPw); say('パスワードをコピーしたよ'); }
    catch { say('コピーできなかったよ'); }
  };
  const [busyId, setBusyId] = useState('');
  const [toast, say] = useToast();

  const sorted = useMemo(
    () => [...events].sort((a, b) => (a.event_date < b.event_date ? 1 : -1)),
    [events],
  );
  const actualLive = events.find((e) => e.is_live) || null;
  const shownEvent = actualLive || liveEvent;
  const demoEvent = events.find((e) => e.is_demo) || null;
  const nextReal = useMemo(() => {
    const real = events.filter((e) => !e.is_demo).sort((a, b) => (a.event_date < b.event_date ? -1 : 1));
    return real.find((e) => e.event_date >= todayStr()) || real[real.length - 1] || null;
  }, [events]);

  const unlock = (pin) => {
    if (!unlockAdmin(pin)) {
      setPinError('ばんごうが ちがうよ');
      return;
    }
    setPinError('');
    setUnlocked(true);
    const from = loc.state?.from;
    if (from && from !== '/organizer') nav(from, { replace: true });
  };

  const setLive = async (ev) => {
    if (!ev || busyId) return;
    setBusyId(ev.id);
    try {
      await api.act((b) => b.setLive(ev.id));
      say(`${formatDateShort(ev.event_date)}を「開催中」にしました`);
      setPanel(null);
    } catch (e) {
      say(e.message || '切り替えできませんでした');
    } finally {
      setBusyId('');
    }
  };

  const createDemo = async () => {
    if (busyId) return;
    setBusyId('create-demo');
    try {
      const created = await api.act((b) => b.saveEvent({
        event_date: todayStr(),
        time_text: '9:00〜11:30',
        place: 'デモ',
        course_name: 'デモコース',
        course_url: null,
        course_image_url: null,
        is_demo: true,
      }));
      await api.act((b) => b.setLive(created.id));
      say('デモレースを作って「開催中」にしました');
      setPanel(null);
    } catch (e) {
      say(e.message || 'デモレースを作れませんでした');
    } finally {
      setBusyId('');
    }
  };

  const deleteDemo = async () => {
    if (!demoEvent || busyId) return;
    if (!window.confirm('デモレースと、その記録を消します。いいですか？')) return;
    setBusyId(demoEvent.id);
    try {
      if (demoEvent.is_live && nextReal) await api.act((b) => b.setLive(nextReal.id));
      await api.act((b) => b.deleteEvent(demoEvent.id));
      say('デモレースを消しました');
      setPanel(null);
    } catch (e) {
      say(e.message || 'デモレースを消せませんでした');
    } finally {
      setBusyId('');
    }
  };

  const closeOrganizer = () => {
    lockAdmin();
    nav(me ? '/' : '/login', { replace: true });
  };

  if (!unlocked) {
    return (
      <div className="organizer-page">
        <div className="organizer-checker" aria-hidden="true" />
        <PageHead title="主催者ページ" back={me ? '/' : '/login'} />
        <div className="card" style={{ alignItems: 'stretch' }}>
          <div className="label" style={{ textAlign: 'center' }}>管理者の ばんごう</div>
          <p className="hint" style={{ textAlign: 'center' }}>設定する人が使うページだよ。</p>
          <PinPad onComplete={unlock} error={pinError} />
        </div>
      </div>
    );
  }

  const operationTile = (to, icon, label) => (
    <Link className="tile organizer-tile" to={me ? to : '/login'} state={me ? undefined : { from: to }}>
      <Icon k={icon} size={58} />
      <small>{label}</small>
      {!me && <span className="organizer-tile-note">ログインが必要</span>}
    </Link>
  );

  return (
    <div className="organizer-page">
      <div className="organizer-checker" aria-hidden="true" />
      <PageHead
        title="主催者ページ"
        back={me ? '/' : '/login'}
        right={(
          <button type="button" className="gear-btn" aria-label="主催者ページを閉じる" onClick={closeOrganizer}>
            <Icon k="gear" size={26} />
          </button>
        )}
      />

      <section className="organizer-live" aria-label="開催中の走行会">
        <span className="organizer-live-badge">● {actualLive ? '開催中' : '次の開催'}</span>
        <div className="organizer-live-main">
          {loading ? 'よみこみちゅう…' : shownEvent
            ? `${formatDateShort(shownEvent.event_date)}　${shownEvent.place || '場所未定'}`
            : '開催がまだありません'}
        </div>
        {shownEvent?.course_name && <div className="organizer-live-sub">{shownEvent.course_name}{shownEvent.is_demo ? '（デモ）' : ''}</div>}
        <button type="button" className="btn line sm" style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={() => setPanel('live')}>開催中を切り替える</button>
      </section>

      <h2 className="organizer-heading">当日の運営</h2>
      <div className="grid2 organizer-tiles">
        <Link className="tile organizer-tile" to={me ? '/camera' : '/login'} state={me ? undefined : { from: '/camera' }}>
          <span style={{ background: '#0f1b3d', borderRadius: 10, height: 52, width: '100%', position: 'relative', display: 'block' }}>
            <span style={{ position: 'absolute', left: 10, right: 10, top: 16, borderTop: '3px solid #ffd400' }} />
            <span style={{ position: 'absolute', left: 10, right: 10, bottom: 16, borderTop: '3px solid #ffd400' }} />
          </span>
          <small>自動計測</small>
          {!me && <span className="organizer-tile-note">ログインが必要</span>}
        </Link>
        <Link className="tile organizer-tile" to={me ? '/start' : '/login'} state={me ? undefined : { from: '/start' }}>
          <span style={{ background: '#000', borderRadius: 10, height: 52, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
            <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
            <span style={{ width: 26, height: 26, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
          </span>
          <small>スタートシグナル</small>
          {!me && <span className="organizer-tile-note">ログインが必要</span>}
        </Link>
      </div>

      <h2 className="organizer-heading">Wi-Fi</h2>
      <div className="card" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <span className="label" style={{ width: 28, flex: 'none' }}>ID</span>
          <input className="field" value={wifiId} onChange={(e) => setWifiId(e.target.value)} placeholder="IDを入力" aria-label="Wi-FiのID" />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="label" style={{ width: 28, flex: 'none' }}>PW</span>
          <input className="field" value={wifiPw} onChange={(e) => setWifiPw(e.target.value)} placeholder="パスワードを入力" aria-label="Wi-Fiのパスワード" />
          <button type="button" className="btn blue sm" style={{ flex: 'none' }} disabled={!wifiPw} onClick={copyPw}>コピー</button>
        </div>
        <button type="button" className="btn line sm" onClick={saveWifi}>保存する</button>
      </div>

      <h2 className="organizer-heading">設定</h2>
      <div className="col" style={{ gap: 8 }}>
        <button type="button" className="organizer-row" onClick={() => setPanel('events')}>
          <span className="organizer-row-icon"><Icon k="cal" size={28} /></span>
          <span className="grow">開催とコース</span><Chevron />
        </button>
        <Link className="organizer-row" to="/admin">
          <span className="organizer-row-icon"><Icon k="users" size={28} /></span>
          <span className="grow">名前と記録</span><Chevron />
        </Link>
      </div>

      {panel === 'live' && (
        <Dialog onClose={() => setPanel(null)} label="開催中を切り替える">
          <h2 className="label" style={{ fontSize: 22 }}>開催中を切り替える</h2>
          <p className="hint">タイム入力・カメラ計測・モニターで使う開催を選ぶよ。</p>
          <EventRows events={sorted} onSetLive={setLive} busyId={busyId} />
          <button type="button" className="btn gray" onClick={() => setPanel(null)}>とじる</button>
        </Dialog>
      )}

      {panel === 'events' && (
        <Dialog onClose={() => setPanel(null)} label="開催とコース">
          <h2 className="label" style={{ fontSize: 22 }}>開催とコース</h2>
          <Link className="btn blue big" to="/events/new">＋ 開催日を追加</Link>
          <div className="label" style={{ fontSize: 15 }}>開催の一覧（コースも「変更」から）</div>
          <EventRows events={sorted} onSetLive={setLive} busyId={busyId} showEdit />
          <button type="button" className="btn gray" onClick={() => setPanel(null)}>とじる</button>
        </Dialog>
      )}

      {panel === 'demo' && (
        <Dialog onClose={() => setPanel(null)} label="デモレース">
          <h2 className="label" style={{ fontSize: 22 }}>デモレース</h2>
          <p className="hint">年間ランキングとは切り離した、お試し用のレースだよ。デモで追加した名前は本番の名前選択に出ないよ。</p>
          {demoEvent ? (
            <>
              <div className="card">
                <div className="row wrap">
                  <b>{formatDateShort(demoEvent.event_date)}　{demoEvent.place || 'デモ'}</b>
                  {demoEvent.is_live ? <span className="badge">開催中</span> : <span className="hint">開催中ではない</span>}
                </div>
                <div className="hint">{demoEvent.course_name || 'デモコース'}</div>
              </div>
              {!demoEvent.is_live && (
                <button type="button" className="btn blue big" disabled={!!busyId} onClick={() => setLive(demoEvent)}>
                  デモを「開催中」にする
                </button>
              )}
              {demoEvent.is_live && nextReal && (
                <button type="button" className="btn blue big" disabled={!!busyId} onClick={() => setLive(nextReal)}>
                  次の本番を「開催中」にする
                </button>
              )}
              <button type="button" className="btn out" disabled={!!busyId} onClick={deleteDemo}>デモレースを削除</button>
            </>
          ) : (
            <button type="button" className="btn blue big" disabled={!!busyId} onClick={createDemo}>
              デモレースを作る
            </button>
          )}
          <button type="button" className="btn gray" onClick={() => setPanel(null)}>とじる</button>
        </Dialog>
      )}
      {toast}
    </div>
  );
}
