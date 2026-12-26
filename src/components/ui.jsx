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
      <div className="dialog" role="dialog" aria-label={label}><button type="button" className="dialog-close" onClick={onClose} aria-label="とじる">×</button>{children}</div>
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
export function ModeToggle() { return null; }

/** ライト／ダーク切りかえ（全画面共通、選択を保持） */
export function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('m4wd-theme') || 'light');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('m4wd-theme', theme);
  }, [theme]);
  const dark = theme === 'dark';
  return (
    <button type="button" className={'theme-toggle ' + className} aria-label={dark ? 'ライトモードにする' : 'ダークモードにする'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}>{dark ? '☀' : '☾'}</button>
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

// 自作SVGアイコン（外部画像・商標ロゴは使わない）
const I = {
  home: <path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z" />,
  // ストップウォッチ
  time: <><path d="M9 2h6M12 2v3" /><circle cx="12" cy="14" r="8" /><path d="M12 10v4l3 2" /></>,
  // モニター（大型画面）
  monitor: <><rect x="2.5" y="4" width="19" height="13" rx="2" /><path d="M8 21h8M12 17v4M6 13l3-3 2.5 2L15 8" /></>,
  // ミニ四駆（上から見た形: ボディ＋4つのタイヤ＋ローラー）
  car: <><rect x="8" y="2.5" width="8" height="19" rx="3.5" /><path d="M10.5 8h3M10 16h4" /><rect x="2.5" y="5" width="3.5" height="5" rx="1" /><rect x="18" y="5" width="3.5" height="5" rx="1" /><rect x="2.5" y="14" width="3.5" height="5" rx="1" /><rect x="18" y="14" width="3.5" height="5" rx="1" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  // チェッカーフラッグ
  flag: <><path d="M5 21V3" /><path d="M5 4h13l-2.5 4L18 12H5" /><path d="M9.5 4v4M14 4v4M7.2 8h2.3M11.8 8H14M9.5 8v4M14 8v4" /></>,
  plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  // オーバルコース（上から見た形）
  course: <><rect x="2" y="6" width="20" height="12" rx="6" /><rect x="6.5" y="9.5" width="11" height="5" rx="2.5" /><path d="M9 6v3.5M9 14.5V18" /></>,
  // トロフィー（順位）
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v3M8.5 21h7M12 17l-2 4h4z" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.8-3.2 3-5 6-5s5.2 1.8 6 5M16 5.5a3.5 3.5 0 0 1 0 6M18 15.5c1.7.7 2.7 2.2 3 4.5" /></>,
  music: <><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></>,
  switch: <><rect x="3" y="7" width="18" height="10" rx="5" /><circle cx="16" cy="12" r="3" /></>,
  // 歯車（設定）
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
};
export const Icon = ({ k, size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[k]}</svg>
);

export function BottomNav() {
  const { tx } = useApp();
  const items = [
    ['/', 'home', tx('ホーム', 'ホーム')],
    ['/machines', 'car', tx('マシン', 'マシン')],
    ['/input', 'time', tx('タイム', 'タイム')],
    ['/schedule', 'cal', tx('予定', '予定')],
    ['/organizer', 'gear', tx('設定', '設定')],
  ];
  return (
    <nav className="nav" aria-label="メニュー">
      <div className="nav-in">
        {items.map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon k={ic} size={38} /><span className="nav-label">{label}</span>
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
