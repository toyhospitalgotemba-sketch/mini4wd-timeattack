import { useMemo, useState } from 'react';
import { useApp } from '../store.jsx';
import { Avatar, PageHead } from '../components/ui.jsx';
import { rankEvent, seasonStandings } from '../lib/scoring.js';
import { formatDateShort, formatGap, formatTime } from '../lib/format.js';

const MEDAL = ['#ffc928', '#c9d1de', '#e0955a'];

/** スマホで見やすい順位一覧（きょうの順位／シリーズ） */
export default function Ranking() {
  const { events, attempts, byPlayer, byMachine, liveEvent, me, tx } = useApp();
  const [tab, setTab] = useState('today');
  // 開催中でなければ、結果のある一番新しい開催を使う
  const ev = useMemo(() => {
    if (liveEvent) return liveEvent;
    const withResults = [...events]
      .sort((a, b) => (a.event_date < b.event_date ? 1 : -1))
      .find((e) => rankEvent(attempts, e.id).length);
    return withResults || [...events].sort((a, b) => (a.event_date < b.event_date ? 1 : -1))[0] || null;
  }, [events, attempts, liveEvent]);
  const ranking = useMemo(() => (ev ? rankEvent(attempts, ev.id) : []), [attempts, ev]);
  const year = ev ? Number(ev.event_date.slice(0, 4)) : new Date().getFullYear();
  const season = useMemo(() => seasonStandings(events, attempts, year), [events, attempts, year]);

  return (
    <>
      <PageHead title="順位" />
      <div className="seg">
        <button type="button" className={tab === 'today' ? 'sel' : ''} onClick={() => setTab('today')}>{tx('きょうの じゅんい', 'きょうの順位')}</button>
        <button type="button" className={tab === 'series' ? 'sel' : ''} onClick={() => setTab('series')}>{year}年シリーズ</button>
      </div>
      {tab === 'today' && (
        <>
          {ev && <div className="hint" style={{ fontSize: 16, fontWeight: 800 }}>{formatDateShort(ev.event_date)}　{ev.place}　{ev.course_name}{ev.is_live && <span className="badge" style={{ marginLeft: 8 }}>開催中</span>}</div>}
          <div className="col" style={{ gap: 8 }}>
            {ranking.map((r) => {
              const p = byPlayer[r.playerId];
              const m = byMachine[r.machineId];
              return (
                <div key={r.playerId} className={'rank-row' + (me && r.playerId === me.id ? ' me' : '')}>
                  <div className="rank-rk" style={r.rank <= 3 ? { color: MEDAL[r.rank - 1], WebkitTextStroke: '1px rgba(15,27,61,.35)' } : undefined}>{r.rank}</div>
                  {m?.photo_url
                    ? <div className="rank-ph"><img src={m.photo_url} alt="" /></div>
                    : <Avatar name={p?.name} size={46} />}
                  <div className="rank-nm">{p?.name}{m && <small>{m.name}</small>}</div>
                  <div className="rank-tm">
                    {formatTime(r.timeMs)}
                    <small>{r.rank === 1 ? 'トップ' : formatGap(r.timeMs - ranking[0].timeMs)}</small>
                  </div>
                </div>
              );
            })}
            {!ranking.length && <p className="hint">まだ きろくが ないよ。さいしょの タイムを いれよう！</p>}
          </div>
        </>
      )}
      {tab === 'series' && (
        <div className="col" style={{ gap: 8 }}>
          <div className="hint" style={{ fontSize: 16, fontWeight: 800 }}>ベスト6戦の ポイント ごうけい</div>
          {season.rows.map((r) => (
            <div key={r.playerId} className={'rank-row' + (me && r.playerId === me.id ? ' me' : '')}>
              <div className="rank-rk" style={r.rank <= 3 ? { color: MEDAL[r.rank - 1], WebkitTextStroke: '1px rgba(15,27,61,.35)' } : undefined}>{r.rank}</div>
              <Avatar name={byPlayer[r.playerId]?.name} size={46} />
              <div className="rank-nm">{byPlayer[r.playerId]?.name}</div>
              <div className="rank-tm">{r.total}<small>ポイント</small></div>
            </div>
          ))}
          {!season.rows.length && <p className="hint">この年の けっかは まだ ないよ</p>}
        </div>
      )}
    </>
  );
}
