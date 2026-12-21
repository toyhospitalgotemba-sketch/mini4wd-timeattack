import { useState } from 'react';
import { useApp } from '../store.jsx';
import { PageHead, useToast } from '../components/ui.jsx';
import { formatDateShort, formatTime } from '../lib/format.js';

export default function Admin() {
  const { events, attempts, players, byPlayer, byMachine, liveEvent, api, isDemo } = useApp();
  const [toast, say] = useToast();
  const [evId, setEvId] = useState(liveEvent?.id || '');
  const sorted = [...events].sort((a, b) => (a.event_date < b.event_date ? 1 : -1));
  const list = attempts.filter((a) => a.event_id === evId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const renamePlayer = async (pl) => {
    const name = window.prompt(`「${pl.name}」の あたらしい なまえ（まえの きろくの なまえも かわります）`, pl.name);
    if (!name || !name.trim() || name.trim() === pl.name) return;
    try { await api.act((b) => b.renamePlayer(pl.id, name.trim())); say('なまえを かえました'); }
    catch (e) { say(e.message); }
  };
  const toggleHidden = async (pl) => {
    const msg = pl.hidden
      ? `「${pl.name}」を なまえの こうほに もどしますか？`
      : `「${pl.name}」を なまえの こうほから けしますか？\nまえの きろくの なまえと タイムは のこります。`;
    if (!window.confirm(msg)) return;
    try { await api.act((b) => b.setPlayerHidden(pl.id, !pl.hidden)); say(pl.hidden ? 'こうほに もどしました' : 'こうほから けしました'); }
    catch (e) { say(e.message); }
  };
  const toggle = async (a) => { await api.act((b) => b.voidAttempt(a.id, !a.voided)); say(a.voided ? '元に戻しました' : '取り消しました'); };
  return (
    <>
      <PageHead title="せってい" back={sessionStorage.getItem("m4wd-admin")==="1" ? "/login" : "/"} />
      <p className="hint">名前や記録を なおしたいときに つかうところだよ。開催の追加・変更は「よてい」の歯車、音楽やモニターの設定はモニター画面の歯車にあるよ。</p>
      <div className="col" style={{ gap: 8 }}>
        <div className="label" style={{ fontSize: 15 }}>名前（変更・候補から消す）</div>
        {players.map((pl) => (
          <div key={pl.id} className="card row between" style={{ padding: 10, flexDirection: 'row', opacity: pl.hidden ? 0.55 : 1 }}>
            <div style={{ fontWeight: 800, fontSize: 16, minWidth: 0 }}>
              {pl.name}{pl.is_guest && <span className="hint">（ゲスト）</span>}{pl.hidden && <span className="hint">（候補から消えている）</span>}
            </div>
            <div className="row" style={{ gap: 8, flex: 'none' }}>
              <button type="button" className="btn line sm" onClick={() => renamePlayer(pl)}>名前を変える</button>
              <button type="button" className={'btn sm ' + (pl.hidden ? 'blue' : 'out')} onClick={() => toggleHidden(pl)}>{pl.hidden ? '候補に戻す' : '候補から消す'}</button>
            </div>
          </div>
        ))}
        {!players.length && <p className="hint">まだ 名前が ありません</p>}
      </div>
      <div className="col">
        <label className="label" style={{ fontSize: 15 }} htmlFor="ev">開催を選ぶ</label>
        <select id="ev" className="field sm" value={evId} onChange={(e) => setEvId(e.target.value)}>
          <option value="">— 選んでください —</option>
          {sorted.map((e) => <option key={e.id} value={e.id}>{formatDateShort(e.event_date)} {e.place} {e.is_live ? '【開催中】' : ''}</option>)}
        </select>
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
      {isDemo && <button type="button" className="btn out sm" onClick={async () => { if (window.confirm('デモのデータを最初の状態に戻します')) { await api.resetDemo(); say('リセットしました'); } }}>デモデータをリセット</button>}
      {toast}
    </>
  );
}
