import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { Photo, PageHead } from '../components/ui.jsx';
import { machineStats } from '../lib/scoring.js';

function MachineCard({ m, owner, stats, today }) {
  const { tx } = useApp();
  return (
    <Link to={`/machines/${m.id}`} className="card link" style={{ padding: 10, gap: 6, minWidth: 0 }}>
      <Photo src={m.photo_url} label="マシン写真" />
      {today && <span className="badge" style={{ alignSelf: 'flex-start' }}>{tx('きょうの マシン', '今日のマシン')}</span>}
      <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>{m.name}</div>
      {owner ? <div className="muted small">{tx('もちぬし', '持ち主')}： {owner}</div> : (
        <div className="muted small" style={{ lineHeight: 1.3 }}>
          {tx('ベストリザルト', 'ベストリザルト')} {stats.bestRank ? `${stats.bestRank}位` : '—'}<br />{stats.runs}{tx('かい はしった', '回走行')}
        </div>
      )}
    </Link>
  );
}

export default function Machines() {
  const { me, machines, events, attempts, byPlayer, tx } = useApp();
  const [tab, setTab] = useState('mine');
  const mine = machines.filter((m) => m.owner_id === me.id);
  const todayId = (() => { try { return JSON.parse(localStorage.getItem('m4wd-machine-' + me.id)); } catch { return null; } })();
  return (
    <div className="swipe-page">
      <div className="swipe-head" style={{ paddingRight: 52 }}>
        <PageHead title="マシン" right={<Link to="/rules" className="btn line sm rules-icon" aria-label="ルール" title="ルール"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19a2 2 0 0 1 2-2h13" /></svg></Link>} />
      </div>
      <div className="seg">
        <button type="button" className={tab === 'mine' ? 'sel' : ''} onClick={() => setTab('mine')}>{tx('じぶんの マシン', '自分のマシン')}</button>
        <button type="button" className={tab === 'all' ? 'sel' : ''} onClick={() => setTab('all')}>{tx('みんなの マシン', 'みんなのマシン')}</button>
      </div>
      {tab === 'mine' ? (
        <div className="grid2">
          {mine.map((m) => <MachineCard key={m.id} m={m} stats={machineStats(m.id, events, attempts)} today={m.id === todayId} />)}
          <Link to="/machines/new" className="card link" style={{ borderStyle: 'dashed', borderColor: '#1e50d2', alignItems: 'center', justifyContent: 'center', color: '#1e50d2', minHeight: 190, fontWeight: 800, fontSize: 18 }}>
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 6v24M6 18h24" stroke="#1e50d2" strokeWidth="4" strokeLinecap="round" /></svg>
            {tx('マシンを ふやす', 'マシンを追加')}
          </Link>
        </div>
      ) : (
        <div className="grid2">
          {machines.map((m) => <MachineCard key={m.id} m={m} owner={byPlayer[m.owner_id]?.name || '?'} />)}
        </div>
      )}
    </div>
  );
}
