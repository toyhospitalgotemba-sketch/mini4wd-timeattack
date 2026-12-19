import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { ModeToggle, PageHead, useToast } from '../components/ui.jsx';
import { formatDateShort, formatTime } from '../lib/format.js';

export default function Admin() {
  const { mode, events, attempts, byPlayer, byMachine, liveEvent, api, isDemo } = useApp();
  const [toast, say] = useToast();
  const [evId, setEvId] = useState(liveEvent?.id || '');
  if (mode !== 'adult') return <><PageHead title="管理" back="/" /><p className="hint">おとなモードで使えます。</p><ModeToggle /></>;
  const sorted = [...events].sort((a, b) => (a.event_date < b.event_date ? 1 : -1));
  const list = attempts.filter((a) => a.event_id === evId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const ev = events.find((e) => e.id === evId);
  const toggle = async (a) => { await api.act((b) => b.voidAttempt(a.id, !a.voided)); say(a.voided ? '元に戻しました' : '取り消しました'); };
  return (
    <>
      <PageHead title="記録の修正・管理" back="/" />
      <div className="col">
        <label className="label" style={{ fontSize: 15 }} htmlFor="ev">開催を選ぶ</label>
        <select id="ev" className="field sm" value={evId} onChange={(e) => setEvId(e.target.value)}>
          <option value="">— 選んでください —</option>
          {sorted.map((e) => <option key={e.id} value={e.id}>{formatDateShort(e.event_date)} {e.place} {e.is_live ? '【開催中】' : ''}</option>)}
        </select>
        {ev && !ev.is_live && <button type="button" className="btn sm" onClick={async () => { await api.act((b) => b.setLive(ev.id)); say('この開催を「開催中」にしました'); }}>この開催を「開催中」にする</button>}
        {ev?.is_live && <span className="badge" style={{ alignSelf: 'flex-start' }}>開催中（入力画面と大型モニターが、この開催を使います）</span>}
      </div>
      <div className="col" style={{ gap: 8 }}>
        <div className="label" style={{ fontSize: 15 }}>記録（新しい順）　{list.length}件</div>
        {list.map((a) => (
          <div key={a.id} className="card row between" style={{ padding: 10, opacity: a.voided ? 0.5 : 1, flexDirection: 'row' }}>
            <div className="col" style={{ gap: 2, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 17, textDecoration: a.voided ? 'line-through' : 'none' }}>
                {byPlayer[a.player_id]?.name} <span style={{ marginLeft: 6 }}>{a.course_out ? 'コースアウト' : formatTime(a.time_ms)}</span>
              </div>
              <div className="hint">{byMachine[a.machine_id]?.name || 'マシンなし'}　入力: {byPlayer[a.entered_by]?.name || '—'}　{new Date(a.created_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
            <button type="button" className={'btn sm ' + (a.voided ? 'line' : 'out')} onClick={() => toggle(a)}>{a.voided ? '元に戻す' : '取り消し'}</button>
          </div>
        ))}
        {evId && !list.length && <p className="hint">まだ記録がありません</p>}
      </div>
      <div className="col">
        <div className="label" style={{ fontSize: 15 }}>大型モニターの画面</div>
        <div className="grid3">
          <Link className="btn line sm" to="/display?mode=podium" target="_blank">表彰台</Link>
          <Link className="btn line sm" to="/display?mode=list" target="_blank">全員</Link>
          <Link className="btn line sm" to="/display?mode=points" target="_blank">年間</Link>
        </div>
        <Link className="btn blue sm" to="/display?mode=auto" target="_blank">自動で切り替える</Link>
      </div>
      {isDemo && <button type="button" className="btn out sm" onClick={async () => { if (window.confirm('デモのデータを最初の状態に戻します')) { await api.resetDemo(); say('リセットしました'); } }}>デモデータをリセット</button>}
      {toast}
    </>
  );
}
