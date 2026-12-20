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


/** 参加ボタン＋人数。当日9時を過ぎたら「参加人数」、それまでは「参加予定人数」 */
export function RsvpRow({ ev }) {
  const { rsvps, me, tx, api } = useApp();
  const [busy, setBusy] = useState(false);
  const going = rsvps.filter((r) => r.event_id === ev.id);
  const iGo = !!me && going.some((r) => r.player_id === me.id);
  const started = ev.event_date < todayStr() || (ev.event_date === todayStr() && new Date().getHours() >= 9);
  const label = started ? tx('さんか にんずう', '参加人数') : tx('さんか よてい にんずう', '参加予定人数');
  const toggle = async () => {
    if (!me || busy) return;
    setBusy(true);
    try { await api.act((b) => b.toggleRsvp(ev.id, me.id, !iGo)); } finally { setBusy(false); }
  };
  return (
    <div className="row between" style={{ gap: 10, padding: '0 4px' }}>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{label}　{going.length}{tx('にん', '人')}</div>
      <button type="button" className={'btn sm ' + (iGo ? 'gray' : 'blue')} disabled={busy || !me} onClick={toggle}>
        {iGo ? tx('さんかを やめる', '参加を取り消す') : tx('さんか', '参加')}
      </button>
    </div>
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
          return (
            <div key={ev.id} className="col" style={{ gap: 6 }}>
              <EventCard ev={ev} extra={win && <div style={{ fontSize: 14, fontWeight: 800, color: '#0b6b3a' }}>1位 {byPlayer[win.playerId]?.name}</div>} />
              <RsvpRow ev={ev} />
            </div>
          );
        })}
        {!list.length && <p className="hint">{tab === 'up' ? tx('よていは まだ ないよ', '予定はまだありません') : tx('まだ ないよ', 'まだありません')}</p>}
      </div>
      <button type="button" className="btn dash" onClick={() => { if (window.confirm('主催者として追加しますか？')) nav('/events/new'); }}>＋ 開催日を追加</button>
    </>
  );
}
