import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { resizeImage } from '../lib/images.js';

const COLORS = ['#ffc928', '#7fb2ff', '#ff9fb8', '#8fe0a8', '#d3a8ff', '#ffb27a', '#7fe0e0', '#f0e68c'];
export function Avatar({ name = '?', size = 40 }) {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return <span className="avatar" style={{ background: COLORS[h % COLORS.length], width: size, height: size, fontSize: size * 0.5 }}>{name.slice(0, 1)}</span>;
}

export function Photo({ src, label = '写真なし', wide, style }) {
  return <div className={'photo' + (wide ? ' wide' : '')} style={style}>{src ? <img src={src} alt="" /> : label}</div>;
}

export const Chevron = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M6 3l6 6-6 6" stroke="#4a5578" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export function BackLink({ to }) {
  const nav = useNavigate();
  const inner = <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M14 4l-7 7 7 7" stroke="#0f1b3d" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  return to
    ? <Link to={to} className="back" aria-label="もどる">{inner}</Link>
    : <button type="button" className="back" aria-label="もどる" onClick={() => nav(-1)}>{inner}</button>;
}

export function PageHead({ title, back, right }) {
  return (
    <div className="row between">
      <div className="row" style={{ minWidth: 0 }}>
        {back !== undefined && <BackLink to={back || undefined} />}
        <h1 className="title" style={{ fontSize: 26 }}>{title}</h1>
      </div>
      {right}
    </div>
  );
}

export function Dialog({ children, onClose, bottom, label }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className={'back-drop' + (bottom ? ' bottom' : '')} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="dialog" role="dialog" aria-label={label}>{children}</div>
    </div>
  );
}

/** 4けたの番号入力 */
export function PinPad({ onComplete, error, disabled }) {
  const [pin, setPin] = useState('');
  useEffect(() => { if (error) setPin(''); }, [error]);
  const press = (d) => {
    if (disabled) return;
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => onComplete(next), 120);
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="pin">{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      {error && <div className="err" style={{ textAlign: 'center' }}>{error}</div>}
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" className="key" onClick={() => press(d)}>{d}</button>)}
        <button type="button" className="key g" aria-label="ぜんぶけす" onClick={() => setPin('')}>C</button>
        <button type="button" className="key" onClick={() => press('0')}>0</button>
        <button type="button" className="key g" aria-label="ひとつけす" onClick={() => setPin(pin.slice(0, -1))}>⌫</button>
      </div>
    </div>
  );
}

/** こども／おとな の切りかえ。おとなに切りかえるときは4けたPIN */
export function ModeToggle() {
  const { mode, setMode, api, me } = useApp();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState('');
  const verify = async (pin) => {
    const real = await api.getAdultPin();
    if (real == null) { setErr('ログインしてから きりかえてね'); return; }
    if (pin === real) { setMode('adult'); setAsk(false); setErr(''); } else setErr('ばんごうが ちがうよ');
  };
  return (
    <>
      <div className="seg" role="group" aria-label="こども・おとな">
        <button type="button" className={mode === 'kid' ? 'sel' : ''} onClick={() => setMode('kid')}>こども</button>
        <button type="button" className={mode === 'adult' ? 'sel' : ''} onClick={() => (mode === 'adult' ? null : me ? setAsk(true) : setErr('ログインしてね') || setAsk(true))}>おとな</button>
      </div>
      {ask && (
        <Dialog onClose={() => { setAsk(false); setErr(''); }} label="おとなモード">
          <h2 className="label" style={{ fontSize: 22 }}>おとなの 4けたの ばんごう</h2>
          <PinPad onComplete={verify} error={err} />
          <button type="button" className="btn line sm" onClick={() => { setAsk(false); setErr(''); }}>やめる</button>
        </Dialog>
      )}
    </>
  );
}

/** 写真をえらぶ／とる（小さくして返す） */
export function PhotoPicker({ value, onChange, label = 'しゃしんを とる', wide }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try { onChange(await resizeImage(f)); } finally { setBusy(false); e.target.value = ''; }
  };
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (value instanceof Blob) { const u = URL.createObjectURL(value); setPreview(u); return () => URL.revokeObjectURL(u); }
    setPreview(typeof value === 'string' ? value : null);
  }, [value]);
  return (
    <div className="col">
      <Photo src={preview} wide={wide} label="ここに しゃしんが でるよ" />
      <input ref={ref} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <button type="button" className="btn line" disabled={busy} onClick={() => ref.current?.click()}>{busy ? 'ちょっと まってね…' : label}</button>
    </div>
  );
}

const I = {
  home: <path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z" />,
  time: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></>,
  rank: <path d="M3 21V11h5v10zM9.5 21V4h5v17zM16 21v-7h5v7z" />,
  car: <><rect x="7" y="3" width="10" height="18" rx="4" /><path d="M3 7h3M3 17h3M18 7h3M18 17h3" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
};
const Icon = ({ k }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[k]}</svg>;

export function BottomNav() {
  const { tx } = useApp();
  const items = [
    ['/', 'home', tx('ホーム', 'ホーム')],
    ['/input', 'time', tx('いれる', 'タイム入力')],
    ['/display', 'rank', tx('ランキング', '結果')],
    ['/machines', 'car', tx('マシン', 'マシン')],
    ['/schedule', 'cal', tx('いつ？', '開催')],
  ];
  return (
    <nav className="nav" aria-label="メニュー">
      <div className="nav-in">
        {items.map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon k={ic} />{label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 2600); return () => clearTimeout(t); }, [msg]);
  return [msg ? <div className="toast" role="status">{msg}</div> : null, setMsg];
}
