import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Avatar, Chevron, ModeToggle } from '../components/ui.jsx';
import { daysUntil, formatDateShort } from '../lib/format.js';

export default function Home() {
  const { me, mode, tx, liveEvent, api } = useApp();
  const ev = liveEvent;
  const d = ev ? daysUntil(ev.event_date) : null;
  const when = ev ? (d === 0 ? tx('きょう！', '本日開催') : d > 0 ? `あと${d}日` : '') : '';
  const Menu = ({ to, title, sub }) => (
    <Link className="menu" to={to}><div><b>{title}</b><small>{sub}</small></div><Chevron /></Link>
  );
  return (
    <>
      <div className="row between">
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title" style={{ fontSize: 24 }}>ミニ四駆 タイムアタック</h1>
          {ev
            ? <div className="hint">{formatDateShort(ev.event_date)}　{ev.place}　{ev.course_name} {when && <span className="badge">{when}</span>}</div>
            : <div className="hint">{tx('まだ かいさいが ないよ', '開催が登録されていません')}</div>}
        </div>
        <button type="button" className="row" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => api.signOut()} aria-label="ログアウト">
          <Avatar name={me?.name} />
        </button>
      </div>
      <ModeToggle />
      {mode === 'kid' ? (
        <div className="grid2">
          <Link className="tile y" to="/input"><b>タイムを<br />いれる</b><span>はしったら ここ</span></Link>
          <Link className="tile b" to="/display"><b>ランキング</b><span>じゅんいを みる</span></Link>
          <Link className="tile" to="/machines"><b>マシン</b><span>しょうかい・とうろく</span></Link>
          <Link className="tile" to="/schedule"><b>いつ やるの？</b><span>ひにち・ばしょ・コース</span></Link>
          <Link className="tile" to="/rules"><b>ルール</b><span>これだけは まもろう</span></Link>
          <Link className="tile" to="/machines/new"><b>マシンを<br />ふやす</b><span>しゃしんを とろう</span></Link>
        </div>
      ) : (
        <div className="col">
          <div className="sechead">走行会</div>
          <Menu to="/input" title="タイム入力" sub="記録・コースアウトの登録" />
          <Menu to="/display" title="ランキング（大型モニター）" sub="表彰台／全員／年間ポイント" />
          <Menu to="/schedule" title="開催スケジュール" sub="日時・場所・コース" />
          <Menu to="/machines" title="マシンライブラリ" sub="登録・紹介・ベストリザルト" />
          <Menu to="/rules" title="走行ルール" sub="タミヤ公認競技会規則の要約" />
          <div className="sechead">管理</div>
          <Menu to="/events/new" title="開催の追加" sub="日付・時間・場所・コース登録" />
          <Menu to="/admin" title="記録の修正・開催中の切り替え" sub="入力ミスの取り消し" />
        </div>
      )}
    </>
  );
}
