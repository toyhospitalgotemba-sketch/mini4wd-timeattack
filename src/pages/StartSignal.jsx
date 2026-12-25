import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { useToast } from '../components/ui.jsx';
import { formatDateShort } from '../lib/format.js';

// スタート付近のタブレット用画面
// 名前を選んでスタートを押すと、シグナルが光り、カメラ画面が待ち受けに入る
export default function StartSignal() {
  const { me, players, raceSessions, liveEvent: ev, api, byPlayer } = useApp();
  const [toast, say] = useToast();
  const [who, setWho] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [lights, setLights] = useState(0); // 0=消灯 1,2,3=赤 4=緑スタート
  const [sessionId, setSessionId] = useState(null);
  const [busy, setBusy] = useState(false);
  const timers = useRef([]);

  const visible = players.filter((p) => !p.hidden && (ev?.is_demo ? true : !p.is_demo));
  const session = raceSessions.find((s) => s.id === sessionId);
  const status = session?.status;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const beep = (freq, ms) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      o.connect(g); g.connect(ctx.destination);
      g.gain.value = 0.15;
      o.start();
      setTimeout(() => { o.stop(); ctx.close(); }, ms);
    } catch { /* 音が出なくても続ける */ }
  };

  const start = async () => {
    if (!who || busy) return;
    setBusy(true);
    try {
      const s = await api.act((b) => b.createRaceSession({ eventId: ev?.id, playerId: who }));
      setSessionId(s.id);
      setLights(0);
      timers.current.forEach(clearTimeout);
      timers.current = [
        setTimeout(() => { setLights(1); beep(440, 200); }, 400),
        setTimeout(() => { setLights(2); beep(440, 200); }, 1100),
        setTimeout(() => { setLights(3); beep(440, 200); }, 1800),
        setTimeout(() => { setLights(4); beep(880, 600); }, 2500),
      ];
    } catch (e) { say(e.message); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    timers.current.forEach(clearTimeout);
    setLights(0);
    if (sessionId) {
      try { await api.act((b) => b.updateRaceSession(sessionId, { status: 'cancelled' })); } catch { /* 無視 */ }
    }
    setSessionId(null);
  };

  const addGuest = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const p = await api.act((b) => b.createGuest(name, !!ev?.is_demo));
      setNewName(''); setAdding(false); setWho(p.id);
    } catch (e) { say(e.message); }
  };

  const circle = (n) => {
    const on = lights >= n && lights < 4;
    const green = lights === 4;
    return (
      <div key={n} style={{
        width: '28vw', height: '28vw', maxWidth: 220, maxHeight: 220, borderRadius: '50%',
        background: green ? '#8bc34a' : on ? '#f44336' : '#222',
        transition: 'background 0.15s',
      }} />
    );
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title">スタート</h1>
          <div className="hint">{ev ? `${formatDateShort(ev.event_date)}　${ev.course_name || 'コース みてい'}` : 'かいさいが まだ ないよ'}</div>
        </div>
        <Link to="/organizer" className="btn line sm">主催者ページ</Link>
      </div>

      <div className="col">
        <div className="label" style={{ fontSize: 20 }}>だれが はしる？</div>
        <div className="row wrap">
          {visible.map((p) => (
            <button key={p.id} type="button" className={'chip' + (p.id === who ? ' sel' : '')}
              style={{ fontSize: 22, padding: '14px 22px' }} onClick={() => setWho(p.id)}>
              {p.name}{p.id === me.id ? ' ★' : ''}
            </button>
          ))}
          {!adding ? (
            <button type="button" className="chip dash" style={{ fontSize: 22, padding: '14px 22px' }} onClick={() => setAdding(true)}>＋ あたらしい なまえ</button>
          ) : (
            <span className="row">
              <input className="field" autoFocus aria-label="あたらしい なまえ" value={newName} maxLength={12}
                style={{ fontSize: 22 }} onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addGuest()} />
              <button type="button" className="btn blue" style={{ fontSize: 20 }} onClick={addGuest}>とうろく</button>
            </span>
          )}
        </div>
      </div>

      <div style={{ background: '#000', borderRadius: 20, padding: '28px 12px 20px' }}>
        <div className="row" style={{ justifyContent: 'center', gap: '4vw' }}>
          {circle(1)}{circle(2)}{circle(3)}
        </div>
        <div style={{ textAlign: 'center', color: '#fff', fontSize: 26, fontWeight: 800, marginTop: 18, minHeight: 36 }}>
          {lights === 4 && status !== 'done' && 'スタート！'}
          {status === 'running' && 'はかっているよ…'}
          {status === 'done' && session?.time_ms != null && `${byPlayer[session.player_id]?.name || ''} ${(session.time_ms / 1000).toFixed(2)} びょう！`}
          {status === 'armed' && lights === 0 && 'じゅんび できたよ'}
        </div>
      </div>

      {!sessionId || status === 'done' || status === 'cancelled' ? (
        <button type="button" className="btn blue big" style={{ fontSize: 28, padding: 20 }}
          disabled={busy || !who || !ev} onClick={start}>
          {who ? `${byPlayer[who]?.name} スタート` : 'なまえを えらんでね'}
        </button>
      ) : (
        <button type="button" className="btn line big" style={{ fontSize: 22, padding: 16 }} onClick={cancel}>やめる</button>
      )}
      {toast}
    </div>
  );
}
