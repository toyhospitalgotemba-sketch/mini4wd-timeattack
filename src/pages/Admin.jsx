import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store.jsx';
import { PageHead, useToast } from '../components/ui.jsx';
import { useTracks } from '../lib/useTracks.js';
import { formatDateShort, formatTime } from '../lib/format.js';

export default function Admin() {
  const { events, attempts, players, byPlayer, byMachine, liveEvent, api, isDemo } = useApp();
  const [toast, say] = useToast();
  const [evId, setEvId] = useState(liveEvent?.id || '');
  const [tracks, reloadTracks] = useTracks();
  const fileRef = useRef(null);
  const [upBusy, setUpBusy] = useState(false);
  const addMusic = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setUpBusy(true);
    try {
      for (const f of files) await api.act((b) => b.addTrack(f, f.name.replace(/\.[^.]+$/, '')));
      await reloadTracks(); say(`${files.length}きょく ついかしました`);
    } catch (err) { say('ついかできません: ' + (err.message || err)); } finally { setUpBusy(false); }
  };
  const delMusic = async (t) => {
    if (!window.confirm(`「${t.title}」を けしますか？`)) return;
    await api.act((b) => b.deleteTrack(t.id)); await reloadTracks(); say('けしました');
  };
  const sorted = [...events].sort((a, b) => (a.event_date < b.event_date ? 1 : -1));
  const list = attempts.filter((a) => a.event_id === evId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const ev = events.find((e) => e.id === evId);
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
      <PageHead title="管理" back="/" />
      <Link className="btn blue big" to="/events/new">＋ 開催日を追加</Link>
      <div className="col" style={{ gap: 8 }}>
        <div className="label" style={{ fontSize: 15 }}>開催の一覧（なおすときは「変更」）</div>
        {sorted.map((e) => (
          <div key={e.id} className="card row between" style={{ padding: 10, flexDirection: 'row' }}>
            <div className="col" style={{ gap: 2, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{formatDateShort(e.event_date)} {e.is_live && <span className="badge">開催中</span>}</div>
              <div className="hint">{e.place} {e.course_name}</div>
            </div>
            <Link className="btn line sm" to={`/events/${e.id}/edit`}>変更</Link>
          </div>
        ))}
        {!sorted.length && <p className="hint">まだ 開催が ありません</p>}
      </div>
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
      <div className="col" style={{ gap: 8 }}>
        <div className="label" style={{ fontSize: 15 }}>音楽（大型モニターで流れます）　{tracks.length}曲</div>
        <input ref={fileRef} type="file" accept="audio/*,.mp3" multiple hidden onChange={addMusic} />
        <button type="button" className="btn blue sm" disabled={upBusy} onClick={() => fileRef.current?.click()}>{upBusy ? 'アップロード中…' : '＋ mp3 を追加'}</button>
        {tracks.map((t) => (
          <div key={t.id} className="card row between" style={{ padding: 8, flexDirection: 'row', gap: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 15, minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>♪ {t.title}</div>
            <audio controls preload="none" src={t.url} style={{ height: 32, width: 150 }} />
            <button type="button" className="btn out sm" onClick={() => delMusic(t)}>けす</button>
          </div>
        ))}
        {!tracks.length && <p className="hint">曲がありません。supabase/add_music.sql を 1回 実行すると、はじめの10曲が入ります。</p>}
      </div>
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
          <Link className="btn line sm" to="/display?mode=points" target="_blank">シリーズ</Link>
        </div>
        <Link className="btn blue sm" to="/display?mode=auto" target="_blank">自動で切り替える</Link>
      </div>
      {isDemo && <button type="button" className="btn out sm" onClick={async () => { if (window.confirm('デモのデータを最初の状態に戻します')) { await api.resetDemo(); say('リセットしました'); } }}>デモデータをリセット</button>}
      {toast}
    </>
  );
}
