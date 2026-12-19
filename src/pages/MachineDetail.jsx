import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { PageHead, Photo, useToast } from '../components/ui.jsx';
import { machineStats } from '../lib/scoring.js';

export const PART_LABELS = [['chassis', 'シャーシ'], ['motor', 'モーター'], ['tire', 'タイヤ'], ['roller', 'ローラー']];
export const canEditMachine = (me, owner) => !!owner && (owner.id === me.id || (owner.created_by && owner.created_by === me.user_id));

export default function MachineDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { byMachine, byPlayer, events, attempts, me, tx } = useApp();
  const [toast, say] = useToast();
  const m = byMachine[id];
  if (!m) return <><PageHead title="マシン" back="/machines" /><p className="hint">みつかりません</p></>;
  const owner = byPlayer[m.owner_id];
  const s = machineStats(m.id, events, attempts);
  const parts = PART_LABELS.filter(([k]) => m.parts?.[k]);
  const setToday = () => {
    localStorage.setItem('m4wd-machine-' + m.owner_id, JSON.stringify(m.id));
    say(`${m.name} を きょうの マシンに したよ`);
    setTimeout(() => nav('/input'), 700);
  };
  return (
    <>
      <PageHead title={tx('マシン しょうかい', 'マシン紹介')} back="/machines" right={canEditMachine(me, owner) ? <Link className="btn sm line" to={`/machines/${id}/edit`}>{tx('へんしゅう', '編集')}</Link> : null} />
      <Photo src={m.photo_url} wide label="マシン写真" />
      <div className="row between">
        <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>{m.name}</div>
        <span className="badge dark" style={{ fontSize: 16, padding: '4px 14px' }}>{owner?.name}</span>
      </div>
      {canEditMachine(me, owner) && <button type="button" className="btn" onClick={setToday}>{tx('きょうの マシンに する', '今日のマシンにする')}</button>}
      <div className="grid3">
        <div className="stat"><small>ベストリザルト</small><b>{s.bestRank ? `${s.bestRank}位` : '—'}</b>{s.bestCount > 1 && <small>{s.bestCount}回</small>}</div>
        <div className="stat"><small>{tx('はしった 回数', '走行回数')}</small><b>{s.runs}{tx('かい', '回')}</b>{s.courseOuts > 0 && <small>コースアウト {s.courseOuts}</small>}</div>
        <div className="stat"><small>出場回数</small><b>{s.appearances}回</b></div>
      </div>
      {parts.length > 0 && (
        <div className="card"><div className="label" style={{ fontSize: 15 }}>{tx('パーツ', 'パーツ')}</div>
          {parts.map(([k, l]) => <div key={k} className="kv"><span>{l}</span><span>{m.parts[k]}</span></div>)}</div>
      )}
      {m.comment && <div className="card"><div className="label" style={{ fontSize: 15 }}>{tx('ひとこと', 'ひとこと')}</div><div style={{ fontSize: 17, lineHeight: 1.5 }}>{m.comment}</div></div>}
      {toast}
    </>
  );
}
