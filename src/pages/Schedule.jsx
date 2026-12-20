import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Photo, PageHead } from '../components/ui.jsx';
import { daysUntil, formatDateShort, parseDate, todayStr } from '../lib/format.js';
import { rankEvent } from '../lib/scoring.js';

export function EventCard({ ev, extra }) {
  const { tx } = useApp();
  const d = parseDate(ev.event_date);
  const diff = daysUntil(ev.event_date);
  return (
    <Link to={`/events/${ev.id}`} className="card link hl" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <div className="sched"><div className="date"><small>{d.getMonth() + 1}月</small><b>{d.getDate()}</b><small>({'日月火水木金土'[d.getDay()]})</small></div></div>
      <div className="grow col" style={{ gap: 3 }}>
        {ev.is_live && <span className="badge" style={{ alignSelf: 'flex-start' }}>{tx('いま かいさいちゅう', '開催中')}</span>}
        {!ev.is_live && diff >= 0 && diff <= 14 && <span className="badge" style={{ alignSelf: 'flex-start' }}>{diff === 0 ? tx('きょう', '本日') : tx(`あと${diff}日`, `あと${diff}日`)}</span>}
        <div className="muted small">{ev.time_text}</div>
        <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{ev.place || tx('ばしょ みてい', '場所未定')}</div>
        <div style={{ fontSize: 15 }}>{ev.course_name || tx('コース みてい', 'コース未定')}</div>
        {extra}
      </div>
      <div className="sched"><div className="thumb"><Photo src={ev.course_image_url} label="コース" style={{ aspectRatio: '4 / 3' }} /></div></div>
    </Link>
  );
}

export default function Schedule() {
  const { events, attempts, byPlayer, tx } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState('up');
  const today = todayStr();
  const sorted = [...events].sort((a, b) => (a.event_date < b.event_date ? -1 : 1));
  const upcoming = sorted.filter((e) => e.event_date >= today || e.is_live);
  const past = sorted.filter((e) => e.event_date < today && !e.is_live).reverse();
  const list = tab === 'up' ? upcoming : past;
  return (
    <>
      <PageHead title="スケジュール" />
      <div className="seg">
        <button type="button" className={tab === 'up' ? 'sel' : ''} onClick={() => setTab('up')}>{tx('これから', '今後')}</button>
        <button type="button" className={tab === 'past' ? 'sel' : ''} onClick={() => setTab('past')}>{tx('これまで', '過去')}</button>
      </div>
      <div className="col" style={{ gap: 10 }}>
        {list.map((ev) => {
          const win = tab === 'past' ? rankEvent(attempts, ev.id)[0] : null;
          return <EventCard key={ev.id} ev={ev} extra={win && <div style={{ fontSize: 14, fontWeight: 800, color: '#0b6b3a' }}>1位 {byPlayer[win.playerId]?.name}</div>} />;
        })}
        {!list.length && <p className="hint">{tab === 'up' ? tx('よていは まだ ないよ', '予定はまだありません') : tx('まだ ないよ', 'まだありません')}</p>}
      </div>
      <button type="button" className="btn dash" onClick={() => { if (window.confirm('主催者として追加しますか？')) nav('/events/new'); }}>＋ 開催日を追加</button>
    </>
  );
}
