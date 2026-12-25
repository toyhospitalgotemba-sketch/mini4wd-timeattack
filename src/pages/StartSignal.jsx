import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { useToast } from '../components/ui.jsx';
import { formatDateShort } from '../lib/format.js';

// スタート付近のタブレット（iPad横長）用画面
// 名前を選んでスタートを押すと、シグナルが光り、カメラ画面が待ち受けに入る
// 音は動画から取り出したスタートシグナルの音をそのまま使う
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
  const audioRef = useRef(null);

  const visible = players.filter((p) => !p.hidden && (ev?.is_demo ? true : !p.is_demo));
  const session = raceSessions.find((s) => s.id === sessionId);
  const status = session?.status;

  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    audioRef.current?.pause();
  }, []);

  const start = async () => {
    if (!who || busy) return;
    setBusy(true);
    try {
      const s = await api.act((b) => b.createRaceSession({ eventId: ev?.id, playerId: who }));
      setSessionId(s.id);
      setLights(0);
      timers.current.forEach(clearTimeout);
      // 音のタイミングに合わせる（赤1:0.04秒 赤2:1.12秒 赤3:2.12秒 緑:3.12秒）
      const audio = new Audio('/sounds/start-signal.mp3');
      audioRef.current = audio;
      audio.play().catch(() => {});
      timers.current = [
        setTimeout(() => setLights(1), 40),
        setTimeout(() => setLights(2), 1120),
        setTimeout(() => setLights(3), 2120),
        setTimeout(() => setLights(4), 3120),
      ];
    } catch (e) { say(e.message); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    timers.current.forEach(clearTimeout);
    audioRef.current?.pause();
    setLights(0);
    if (sessionId) {
      try { await api.act((b) => b.updateRaceSession(sessionId, { status: 'cancelled' })); } catch { /* 無視 */ }
    }
    setSessionId(null);
  };

  const courseOut = async () => {
    if (!sessionId || busy) return;
    setBusy(true);
    try {
      await api.act((b) => b.updateRaceSession(sessionId, { status: 'course_out' }));
      await api.act((b) => b.addAttempt({ eventId: ev.id, playerId: who, machineId: null, timeMs: null, courseOut: true, enteredBy: me.id }));
      say('コースアウトを きろくしたよ');
    } catch (e) { say(e.message); }
    finally { setBusy(false); }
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
        width: '22vh', height: '22vh', maxWidth: 240, maxHeight: 240, borderRadius: '50%', flex: 'none',
        background: green ? '#4caf50' : on ? '#f44336' : '#222',
        transition: 'background 0.1s',
      }} />
    );
  };

  const running = sessionId && status !== 'done' && status !== 'cancelled' && status !== 'course_out';

  return (
    <div className="col" style={{ gap: 14 }}>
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

      <div style={{ background: '#000', borderRadius: 20, padding: '24px 20px' }}>
        <div className="row" style={{ alignItems: 'center', gap: '3vw' }}>
          <div style={{ color: '#fff', fontSize: '6vh', fontWeight: 800, writingMode: 'vertical-rl', letterSpacing: '0.1em', flex: 'none' }}>
            スタート
          </div>
          <div className="row" style={{ justifyContent: 'center', gap: '3vw', flex: 1 }}>
            {circle(1)}{circle(2)}{circle(3)}
          </div>
        </div>
        <div style={{ textAlign: 'center', color: '#fff', fontSize: 28, fontWeight: 800, marginTop: 16, minHeight: 40 }}>
          {lights === 4 && status !== 'done' && status !== 'course_out' && 'スタート！'}
          {status === 'running' && 'はかっているよ…'}
          {status === 'done' && session?.time_ms != null && `${byPlayer[session.player_id]?.name || ''} ${(session.time_ms / 1000).toFixed(2)} びょう！`}
          {status === 'course_out' && 'コースアウト'}
          {status === 'armed' && lights === 0 && 'じゅんび できたよ'}
        </div>
      </div>

      {!running ? (
        <button type="button" className="btn blue big" style={{ fontSize: 28, padding: 20 }}
          disabled={busy || !who || !ev} onClick={start}>
          {who ? `${byPlayer[who]?.name} スタート` : 'なまえを えらんでね'}
        </button>
      ) : (
        <div className="grid2">
          <button type="button" className="btn out big" style={{ fontSize: 24, padding: 18 }} disabled={busy} onClick={courseOut}>⚠ コースアウト</button>
          <button type="button" className="btn line big" style={{ fontSize: 22, padding: 18 }} onClick={cancel}>やめる</button>
        </div>
      )}
      {toast}
    </div>
  );
}
