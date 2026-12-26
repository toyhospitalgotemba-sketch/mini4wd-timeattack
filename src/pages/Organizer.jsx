import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Chevron, Dialog, Icon, PageHead, PinPad, useToast } from '../components/ui.jsx';
import { formatDateShort, todayStr } from '../lib/format.js';
import { changeAdminPin, hasAdminSession, lockAdmin, unlockAdmin } from '../lib/adminSession.js';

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
  const { me, meId, events, liveEvent, api, loading } = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [unlocked, setUnlocked] = useState(() => hasAdminSession());
  const [pinError, setPinError] = useState('');
  const [panel, setPanel] = useState(null); // live | events | demo | pin
  const [pinStep, setPinStep] = useState('current');
  const [pinCurrent, setPinCurrent] = useState('');
  const [pinNew, setPinNew] = useState('');
  const [pinChangeError, setPinChangeError] = useState('');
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
    () => events
      .filter((e) => e.is_demo || e.event_date >= todayStr())
      .sort((a, b) => (a.event_date < b.event_date ? -1 : 1)),
    [events],
  );
  const actualLive = events.find((e) => e.is_live) || null;
  const shownEvent = actualLive || liveEvent;
  const demoEvent = events.find((e) => e.is_demo) || null;
  const nextReal = useMemo(() => {
    const real = events.filter((e) => !e.is_demo).sort((a, b) => (a.event_date < b.event_date ? -1 : 1));
    return real.find((e) => e.event_date >= todayStr()) || real[real.length - 1] || null;
  }, [events]);

  const unlock = async (pin) => {
    if (!(await unlockAdmin(pin))) {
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

  const backTo = me || meId ? '/' : '/login';
  const closeOrganizer = () => {
    lockAdmin();
    nav(backTo, { replace: true });
  };
  const openPinChange = () => {
    setPinStep('current'); setPinCurrent(''); setPinNew(''); setPinChangeError('');
    setPanel('pin');
  };
  const submitPinChange = async (pin) => {
    setPinChangeError('');
    if (pinStep === 'current') { setPinCurrent(pin); setPinStep('new'); return; }
    if (pinStep === 'new') { setPinNew(pin); setPinStep('confirm'); return; }
    if (pin !== pinNew) {
      setPinStep('new'); setPinNew(''); setPinChangeError('新しい番号が合わないよ。もう一度入れてね');
      return;
    }
    try {
      const ok = await changeAdminPin(pinCurrent, pinNew);
      if (!ok) {
        setPinStep('current'); setPinCurrent(''); setPinNew('');
        setPinChangeError('今の番号が違うよ');
        return;
      }
      setPanel(null); setPinCurrent(''); setPinNew('');
      say('主催者の番号を変えたよ');
    } catch {
      setPinChangeError('番号を変えられなかったよ。先にSQLを実行してね');
    }
  };

  if (!unlocked) {
    return (
      <div className="organizer-page">
        <div className="organizer-checker" aria-hidden="true" />
        <PageHead title="主催者ページ" back={backTo} />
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
        back={backTo}
        right={(
          <button type="button" className="gear-btn" aria-label="主催者ページを閉じる" onClick={closeOrganizer}>
            <Icon k="gear" size={26} />
          </button>
        )}
      />

      <section className="organizer-live" aria-label="開催中の走行会">
        <span className="organizer-live-badge">● {actualLive ? '開催中' : '次の開催'}</span>
        <div className="organizer-live-row">
          <div className="organizer-live-text">
            <div className="organizer-live-main">
              {loading ? 'よみこみちゅう…' : shownEvent
                ? `${formatDateShort(shownEvent.event_date)}　${shownEvent.place || '場所未定'}`
                : '開催がまだありません'}
            </div>
            {shownEvent?.course_name && <div className="organizer-live-sub">{shownEvent.course_name}{shownEvent.is_demo ? '（デモ）' : ''}</div>}
          </div>
          <button type="button" className="btn line sm" onClick={() => setPanel('live')}>変更</button>
        </div>
      </section>

      <h2 className="organizer-heading">当日の運営</h2>
      <div className="grid2 organizer-tiles">
        <Link className="tile organizer-tile" to={me ? '/camera' : '/login'} state={me ? undefined : { from: '/camera' }}>
          <span className="organizer-tile-art" style={{ background: '#0f1b3d', borderRadius: 10, height: 104, width: '100%', position: 'relative', display: 'block' }}>
            <span style={{ position: 'absolute', left: 10, right: 10, top: 32, borderTop: '4px solid #ffd400' }} />
            <span style={{ position: 'absolute', left: 10, right: 10, bottom: 32, borderTop: '4px solid #ffd400' }} />
          </span>
          <small>自動計測</small>
          {!me && <span className="organizer-tile-note">ログインが必要</span>}
        </Link>
        <Link className="tile organizer-tile" to={me ? '/start' : '/login'} state={me ? undefined : { from: '/start' }}>
          <span className="organizer-tile-art" style={{ background: '#000', borderRadius: 10, height: 104, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
            <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
            <span style={{ width: 44, height: 44, borderRadius: '50%', background: '#e5484d', display: 'block' }} />
          </span>
          <small>シグナル</small>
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
        <Link className="organizer-row" to="/admin">
          <span className="organizer-row-icon"><Icon k="users" size={28} /></span>
          <span className="grow">名前と記録</span><Chevron />
        </Link>
        <button type="button" className="organizer-row" onClick={openPinChange}>
          <span className="organizer-row-icon"><Icon k="gear" size={28} /></span>
          <span className="grow">主催者の番号を変える</span><Chevron />
        </button>
      </div>

      {panel === 'live' && (
        <Dialog onClose={() => setPanel(null)} label="変更">
          <h2 className="label" style={{ fontSize: 22 }}>変更</h2>
          <p className="hint">タイム入力・カメラ計測・モニターで使う開催を選ぶよ。コースも「変更」から直せるよ。</p>
          <Link className="btn blue big" to="/events/new">＋ 開催日を追加</Link>
          <EventRows events={sorted} onSetLive={setLive} busyId={busyId} showEdit />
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
        </Dialog>
      )}
      {panel === 'pin' && (
        <Dialog onClose={() => setPanel(null)} label="主催者の番号を変える">
          <h2 className="label" style={{ fontSize: 22 }}>主催者の番号を変える</h2>
          <p className="hint" style={{ textAlign: 'center' }}>
            {pinStep === 'current' ? '今の番号を入れてね' : pinStep === 'new' ? '新しい4桁の番号を入れてね' : '新しい番号をもう一度入れてね'}
          </p>
          <PinPad key={pinStep} onComplete={submitPinChange} error={pinChangeError} />
        </Dialog>
      )}
      {toast}
    </div>
  );
}
