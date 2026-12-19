import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar } from '../components/ui.jsx';
import { daysUntil, formatDateShort } from '../lib/format.js';

export default function Home() {
  const { me, tx, liveEvent, api } = useApp();
  const ev = liveEvent;
  const d = ev ? daysUntil(ev.event_date) : null;
  const when = ev ? (d === 0 ? tx('きょう！', '本日開催') : d > 0 ? `あと${d}日` : '') : '';
  return (
    <>
      <div className="row between">
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title" style={{ fontSize: 24 }}>ミニ四駆 タイムアタック</h1>
          {ev
            ? <div className="hint">{formatDateShort(ev.event_date)}　{ev.place}　{ev.course_name} {when && <span className="badge">{when}</span>}</div>
            : <div className="hint">{tx('まだ かいさいが ないよ', '開催が登録されていません')}</div>}
        </div>
        <div className="row" style={{ gap: 10, flex: 'none' }}>
          <Link to="/admin" aria-label="管理" style={{ width: 44, height: 44, borderRadius: 22, background: '#fff', border: '2px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--navy)' }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
          </Link>
          <button type="button" className="row" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => api.signOut()} aria-label="ログアウト">
            <Avatar name={me?.name} />
          </button>
        </div>
      </div>
      <div className="grid2">
        <Link className="tile y" to="/input"><b>タイムを<br />いれる</b><span>はしったら ここ</span></Link>
        <Link className="tile b" to="/display"><b>ランキング</b><span>じゅんいを みる</span></Link>
        <Link className="tile" to="/machines"><b>マシン</b><span>しょうかい・とうろく</span></Link>
        <Link className="tile" to="/schedule"><b>いつ やるの？</b><span>ひにち・ばしょ・コース</span></Link>
        <Link className="tile" to="/rules"><b>ルール</b><span>これだけは まもろう</span></Link>
        <Link className="tile" to="/machines/new"><b>マシンを<br />ふやす</b><span>しゃしんを とろう</span></Link>
      </div>
    </>
  );
}
