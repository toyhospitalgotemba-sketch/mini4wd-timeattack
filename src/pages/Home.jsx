import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar, Dialog, Icon, useToast } from '../components/ui.jsx';
import { daysUntil, formatDateShort, parseDate, todayStr } from '../lib/format.js';

export default function Home() {
  const { me, tx, liveEvent, api, events, rsvps } = useApp();
  const nav = useNavigate();
  const [toast, say] = useToast();
  const [profile, setProfile] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const ev = liveEvent;
  const todayEv = events.find((e) => e.event_date === todayStr());
  const joinedToday = !!todayEv && !!me && rsvps.some((r) => r.event_id === todayEv.id && r.player_id === me.id);
  const td = todayEv ? parseDate(todayEv.event_date) : null;
  const d = ev ? daysUntil(ev.event_date) : null;
  const when = ev ? (d === 0 ? tx('きょう！', '本日開催') : d > 0 ? `あと${d}日` : '') : '';

  const rename = async () => {
    const name = newName.trim();
    if (!name || name === me.name) return;
    if (!window.confirm(`なまえを「${me.name}」から「${name}」に かえますか？\nまえの きろくの なまえも かわります。`)) return;
    setBusy(true);
    try { await api.act((b) => b.renamePlayer(me.id, name)); say('なまえを かえたよ'); setProfile(false); }
    catch (e) { say(e.message); } finally { setBusy(false); }
  };
  const hideMe = async () => {
    if (!window.confirm('なまえを こうほから けしますか？\nまえの きろくの なまえと タイムは のこります。')) return;
    setBusy(true);
    try {
      await api.act((b) => b.setPlayerHidden(me.id, true));
      await api.signOut();
      nav('/login', { replace: true });
    } catch (e) { say(e.message); setBusy(false); }
  };

  return (
    <div className="home-page">
      <div className="home-event">
        <div style={{ minWidth: 0, flex: 1 }}>
          {ev ? (<>
            <span className="badge" style={{ fontSize: 14 }}>{d === 0 ? tx('きょう！', '本日開催') : tx('つぎの かいさい', '次の開催')}</span>
            <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.3, marginTop: 6 }}>{formatDateShort(ev.event_date)}　{ev.time_text || '9:00〜11:30'}</div>
            <div className="hint" style={{ fontSize: 17 }}>{ev.place}{ev.course_name ? `　${ev.course_name}` : ''}{when && d > 0 ? `　${when}` : ''}</div>
          </>) : tx('まだ かいさいが ないよ', '開催が登録されていません')}
        </div>
        <button type="button" className="home-profile" onClick={() => { setNewName(me?.name || ''); setProfile(true); }} aria-label="じぶんの なまえ">
          <Avatar name={me?.name} size={52} />
          <span>{me?.name}</span>
        </button>
      </div>
      {joinedToday && (
        <div className="badge" style={{ alignSelf: 'flex-start', fontSize: 16, padding: '8px 16px' }}>
          {td.getMonth() + 1}月{td.getDate()}日の走行会に参加しました
        </div>
      )}
      <div className="grid2 home-tiles">
        <Link className="tile" to="/machines" aria-label="マシン"><Icon k="car" size={84} /><small>マシン</small></Link>
        <Link className="tile" to="/input" aria-label="タイム"><Icon k="time" size={84} /><small>タイム</small></Link>
        <Link className="tile" to="/schedule" aria-label="予定"><Icon k="cal" size={84} /><small>予定</small></Link>
        <Link className="tile" to="/ranking" aria-label="順位"><Icon k="trophy" size={84} /><small>順位</small></Link>
      </div>
      {profile && (
        <Dialog onClose={() => setProfile(false)} label="じぶんの なまえ">
          <h2 className="label" style={{ fontSize: 22 }}>{me?.name}</h2>
          <div className="col">
            <label className="label" htmlFor="rn">なまえを かえる</label>
            <input id="rn" className="field" value={newName} maxLength={12} onChange={(e) => setNewName(e.target.value)} />
            <p className="hint">まえの きろくの なまえも いっしょに かわるよ。</p>
            <button type="button" className="btn blue" disabled={busy || !newName.trim() || newName.trim() === me?.name} onClick={rename}>なまえを かえる</button>
          </div>
          <button type="button" className="btn out" disabled={busy} onClick={hideMe}>なまえを こうほから けす</button>
          <button type="button" className="btn line" disabled={busy} onClick={async () => { await api.signOut(); nav('/login', { replace: true }); }}>ログアウト</button>
          <button type="button" className="btn gray" onClick={() => setProfile(false)}>とじる</button>
        </Dialog>
      )}
      {toast}
    </div>
  );
}
