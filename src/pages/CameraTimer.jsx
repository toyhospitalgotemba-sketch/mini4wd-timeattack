import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { useToast } from '../components/ui.jsx';
import { formatDateShort } from '../lib/format.js';

// カメラでマシンの通過を検知してタイムを測る試作画面
// 画面中央の帯（検知エリア）の中で動きが大きくなったら「通過」とみなす
// 1回目の通過で開始、2回目の通過で停止する
export default function CameraTimer() {
  const { me, players, attempts, liveEvent: ev, api, byPlayer } = useApp();
  const [toast, say] = useToast();
  const [who, setWho] = useState(me.id);
  const [phase, setPhase] = useState('idle'); // idle | armed | running | done
  const [elapsed, setElapsed] = useState(0);
  const [sensitivity, setSensitivity] = useState(18);
  const [camError, setCamError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const prevRef = useRef(null);
  const startRef = useRef(0);
  const lastPassRef = useRef(0);
  const phaseRef = useRef('idle');
  const sensRef = useRef(18);
  phaseRef.current = phase;
  sensRef.current = sensitivity;

  useEffect(() => {
    let stream;
    let raf;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!video || video.readyState < 2) return;
      const W = 160, H = 120;
      canvas.width = W; canvas.height = H;
      ctx.drawImage(video, 0, 0, W, H);
      // 中央の帯だけを見る（横いっぱい、縦は中央の1/3）
      const y0 = Math.floor(H / 3), y1 = Math.floor((H * 2) / 3);
      const img = ctx.getImageData(0, y0, W, y1 - y0).data;
      const gray = new Float32Array(W * (y1 - y0));
      for (let i = 0; i < gray.length; i++) {
        gray[i] = (img[i * 4] + img[i * 4 + 1] + img[i * 4 + 2]) / 3;
      }
      if (prevRef.current && prevRef.current.length === gray.length) {
        let diff = 0;
        for (let i = 0; i < gray.length; i++) {
          if (Math.abs(gray[i] - prevRef.current[i]) > 30) diff++;
        }
        const ratio = (diff / gray.length) * 100;
        const now = performance.now();
        if (ratio > sensRef.current / 10 && now - lastPassRef.current > 1500) {
          if (phaseRef.current === 'armed') {
            lastPassRef.current = now;
            startRef.current = now;
            setPhase('running');
            setElapsed(0);
          } else if (phaseRef.current === 'running') {
            lastPassRef.current = now;
            setElapsed(now - startRef.current);
            setPhase('done');
            setSaved(false);
          }
        }
      }
      prevRef.current = gray;
      if (phaseRef.current === 'running') {
        setElapsed(performance.now() - startRef.current);
      }
    };

    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        stream = s;
        if (video) { video.srcObject = s; video.play().catch(() => {}); }
        raf = requestAnimationFrame(tick);
      })
      .catch((e) => setCamError('カメラが つかえないよ: ' + e.message));

    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const sec = (elapsed / 1000).toFixed(2);
  const visible = [me.id, ...players.filter((p) => p.id !== me.id && !p.hidden).map((p) => p.id)];

  const save = async () => {
    if (!ev || elapsed < 1000) return;
    setBusy(true);
    try {
      await api.act((b) => b.addAttempt({ eventId: ev.id, playerId: who, machineId: null, timeMs: Math.round(elapsed), courseOut: false, enteredBy: me.id }));
      setSaved(true);
      say(`${byPlayer[who].name} の タイムを きろくしたよ！`);
    } catch (e) { say('きろくできなかった: ' + e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title">カメラで はかる</h1>
          <div className="hint">{ev ? `${formatDateShort(ev.event_date)}　${ev.course_name || 'コース みてい'}` : 'かいさいが まだ ないよ'}</div>
        </div>
        <Link to="/input" className="btn line sm">タイムに もどる</Link>
      </div>

      <div className="col">
        <div className="label">だれの タイム？</div>
        <div className="row wrap">
          {visible.map((id) => (
            <button key={id} type="button" className={'chip' + (id === who ? ' sel' : '')} onClick={() => setWho(id)}>{byPlayer[id].name}{id === me.id ? ' ★' : ''}</button>
          ))}
        </div>
      </div>

      <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', aspectRatio: '4 / 3' }}>
        <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '33%', height: '34%', borderTop: '3px solid #ffd400', borderBottom: '3px solid #ffd400', background: 'rgba(255,212,0,0.08)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 8, textAlign: 'center', color: '#fff', fontWeight: 800, fontSize: 18, textShadow: '0 1px 4px #000' }}>
          {phase === 'idle' && 'コースの ゴールが 黄色い帯に 入るように 置いてね'}
          {phase === 'armed' && 'まちうけ中… マシンが 通ると スタート'}
          {phase === 'running' && 'はかっているよ…'}
          {phase === 'done' && 'ゴール！'}
        </div>
      </div>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      {camError && <p className="hint" style={{ color: '#c62828' }}>{camError}</p>}

      <div className="timebox">
        <div className="num" aria-live="polite">{sec}<small>びょう</small></div>
      </div>

      {phase === 'idle' || phase === 'done' ? (
        <button type="button" className="btn blue big" onClick={() => { setElapsed(0); setSaved(false); lastPassRef.current = performance.now(); setPhase('armed'); }}>
          {phase === 'done' ? 'もういちど はかる' : 'はかる じゅんび'}
        </button>
      ) : (
        <button type="button" className="btn line big" onClick={() => setPhase('idle')}>やめる</button>
      )}

      {phase === 'done' && !saved && (
        <button type="button" className="btn blue big" disabled={busy || !ev || elapsed < 1000} onClick={save}>
          {byPlayer[who]?.name} の タイムとして きろくする
        </button>
      )}
      {saved && <p className="hint" style={{ textAlign: 'center' }}>きろくしたよ。モニターにも 出るよ。</p>}

      <div className="col">
        <div className="label">かんど（うごきの 大きさ）: {sensitivity}</div>
        <input type="range" min="5" max="60" value={sensitivity} onChange={(e) => setSensitivity(Number(e.target.value))} style={{ width: '100%', height: 36 }} />
        <p className="hint">手や影で 反応してしまうときは 数を 大きく、マシンで 反応しないときは 小さくしてね。</p>
      </div>
      {toast}
    </div>
  );
}
