import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useApp } from '../store.jsx';
import { ThemeToggle } from '../components/ui.jsx';
import { QrImage } from './EventDetail.jsx';
import { COURSE_LENGTH, COURSE_PAGE_NAME, COURSE_PAGE_URL } from '../lib/config.js';
import { COURSE_IMAGE } from '../lib/courseImage.js';
import { useTracks } from '../lib/useTracks.js';
import { F1_POINTS, diffRanking, rankEvent, seasonChampions, seasonStandings } from '../lib/scoring.js';
import { PODIUM_SE_OPTIONS, RANK_SE_OPTIONS, playFanfare, playPodiumChime, preloadFanfare, playUpdateChime, stopAllAudio, stopFanfare } from '../lib/fanfare.js';
import { formatDateShort, formatGap, formatTime } from '../lib/format.js';

const MEDAL = ['#ffc928', '#c9d1de', '#e0955a'];
const MEDAL_BG = [
  'linear-gradient(180deg, #ffe98a 0%, #ffc928 18%, #e8a90c 55%, #b97e04 100%)',
  'linear-gradient(180deg, #f4f7fb 0%, #c9d1de 18%, #9aa7ba 55%, #6f7d92 100%)',
  'linear-gradient(180deg, #f6c79b 0%, #e0955a 18%, #c06a2e 55%, #8a4a1c 100%)',
];
const MODES = [['list', '順位'], ['points', 'ポイント'], ['course', 'コース']];
const VIEWS = ['list', 'points', 'course'];
const spring = { type: 'spring', stiffness: 260, damping: 28 };
const PART_LABELS = [['chassis', 'シャーシ'], ['motor', 'モーター'], ['tire', 'タイヤ'], ['roller', 'ローラー']];
const machineDetail = (m) => m ? [...PART_LABELS.filter(([k]) => m.parts?.[k]).map(([k, l]) => `${l}: ${m.parts[k]}`), ...(m.comment ? [m.comment] : [])] : [];

function useStageScale() {
  const [v, setV] = useState({ scale: 1, isPhone: false });
  useEffect(() => {
    const f = () => {
      const isPhone = window.innerWidth <= 820;
      setV({ isPhone, scale: isPhone ? Math.min(window.innerWidth / 540, window.innerHeight / 960) : Math.min(window.innerWidth / 1920, window.innerHeight / 1080) });
    };
    f(); window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return v;
}

function Photo({ url, name, className }) {
  return <div className={className}>{url ? <img src={url} alt="" /> : <span style={{ fontSize: 28, fontWeight: 800 }}>{name?.slice(0, 1)}</span>}</div>;
}

function celebrate(rank) {
  const big = rank === 1;
  confetti({ particleCount: big ? 220 : 90, spread: big ? 110 : 70, startVelocity: 48, origin: { y: 0.55 }, disableForReducedMotion: true, colors: ['#ffd400', '#ffffff', '#1e50d2', '#ff6b6b', '#4cd964'] });
  if (big) {
    setTimeout(() => confetti({ particleCount: 120, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, disableForReducedMotion: true }), 250);
    setTimeout(() => confetti({ particleCount: 120, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, disableForReducedMotion: true }), 250);
  }
}

/**
 * モニター画面の歯車（⚙）の中身: 音楽・音量・効果音・大型モニター設定は全部ここ。
 * BGM の audio はパネルを閉じても鳴り続けるよう常時マウントする。
 * registerDuck(ms) で、効果音の間だけ BGM の音量を下げる。
 */
function MusicBar({ soundOn, setSoundOn, pausedForAward, onToggleSound, registerDuck, open, onClose,
  seVol, setSeVol, seRank, setSeRank, sePodium, setSePodium }) {
  const { api } = useApp();
  const [tracks, reloadTracks] = useTracks();
  const ref = useRef(null);
  const fileRef = useRef(null);
  const duckTimer = useRef(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ducked, setDucked] = useState(false);
  const [vol, setVol] = useState(() => Number(localStorage.getItem('m4wd-vol') ?? 0.6));
  const [msg, setMsg] = useState('');
  const [durations, setDurations] = useState({});
  const [current, setCurrent] = useState(0);
  const [repeat, setRepeat] = useState(() => localStorage.getItem('m4wd-repeat') || 'all');
  const [shuffle, setShuffle] = useState(() => localStorage.getItem('m4wd-shuffle') === 'on');
  const [upBusy, setUpBusy] = useState(false);
  const [selected, setSelected] = useState(0);
  const wheelRef = useRef({ angle: null, acc: 0 });
  useEffect(() => { setSelected(idx); }, [idx]);
  const t = tracks.length ? tracks[idx % tracks.length] : null;
  useEffect(() => { localStorage.setItem('m4wd-repeat', repeat); }, [repeat]);
  useEffect(() => { localStorage.setItem('m4wd-shuffle', shuffle ? 'on' : 'off'); }, [shuffle]);
  useEffect(() => { if (!open) return; tracks.forEach((tr) => { if (durations[tr.id]) return; const a = new Audio(); a.preload='metadata'; a.onloadedmetadata=()=>setDurations((d)=>({...d,[tr.id]:a.duration})); a.src=tr.url; }); }, [tracks, open]); // eslint-disable-line
  const fmtDur = (sec) => !sec || !isFinite(sec) ? '--:--' : `${Math.floor(sec/60)}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
  const totalDur = tracks.reduce((sum,tr)=>sum+(durations[tr.id]||0),0);
  useEffect(() => {
    if (ref.current) ref.current.volume = vol * (ducked ? 0.15 : 1);
    localStorage.setItem('m4wd-vol', String(vol));
  }, [vol, ducked]);
  useEffect(() => {
    const a = ref.current; if (!a || !t) return;
    if (playing && soundOn && !pausedForAward) {
      if (!a.src && a.dataset.src) a.src = a.dataset.src;
      a.muted = false;
      a.play().catch(() => setPlaying(false));
    } else a.pause();
  }, [playing, soundOn, pausedForAward, t?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // アプリを閉じる／画面から離れる／モニターを離れるときは、音楽を止める。
  useEffect(() => {
    const stop = () => { setPlaying(false); stopAllAudio(); };
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('freeze', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    window.addEventListener('beforeunload', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('freeze', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('beforeunload', stop);
      stopAllAudio();
    };
  }, []);
  const randomIdx = () => tracks.length < 2 ? 0 : (() => { let n; do { n=Math.floor(Math.random()*tracks.length); } while(n===idx%tracks.length); return n; })();
  const next = () => { if (!tracks.length) return; setIdx(shuffle ? randomIdx() : (idx+1)%tracks.length); setCurrent(0); };
  const prev = () => { if (!tracks.length) return; if (ref.current && ref.current.currentTime>3) { ref.current.currentTime=0; return; } setIdx(shuffle ? randomIdx() : (idx-1+tracks.length)%tracks.length); setCurrent(0); };
  const playTrack = (i) => { setIdx(i); setCurrent(0); setPlaying(true); setSoundOn(true); };
  const onEnded = () => { if (repeat==='one') { if(ref.current){ref.current.currentTime=0; ref.current.play().catch(()=>{});} return; } if (repeat==='off' && !shuffle && idx%tracks.length===tracks.length-1) { setPlaying(false); return; } next(); };
  const moveTrack = async (i, dir) => { const j=i+dir; if(j<0||j>=tracks.length) return; const ids=tracks.map((tr)=>tr.id); [ids[i],ids[j]]=[ids[j],ids[i]]; const curId=t?.id; await api.act((b)=>b.reorderTracks(ids)); await reloadTracks(); const ni=ids.indexOf(curId); if(ni>=0) setIdx(ni); };
  useEffect(() => {
    registerDuck?.((ms) => {
      setDucked(true);
      clearTimeout(duckTimer.current);
      duckTimer.current = setTimeout(() => setDucked(false), ms);
    });
  }, [registerDuck]);
  const preview = (kind) => {
    setSoundOn(true);
    const ms = kind === 'podium' ? playPodiumChime(sePodium, seVol) : playUpdateChime(seRank, seVol);
    setDucked(true);
    clearTimeout(duckTimer.current);
    duckTimer.current = setTimeout(() => setDucked(false), ms);
  };
  const addMusic = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setUpBusy(true);
    try {
      for (const f of files) await api.act((b) => b.addTrack(f, f.name.replace(/\.[^.]+$/, '')));
      await reloadTracks(); setMsg(`${files.length}きょく ついかしました`);
    } catch (err) { setMsg('ついかできません: ' + (err.message || err)); } finally { setUpBusy(false); }
  };
  const delMusic = async (tr) => {
    if (!window.confirm(`「${tr.title}」を けしますか？`)) return;
    await api.act((b) => b.deleteTrack(tr.id)); await reloadTracks(); setMsg('けしました');
  };
  return (
    <>
      {t && <audio ref={ref} src={t.url} data-src={t.url} preload="auto" onEnded={onEnded} onTimeUpdate={(e)=>{const v=e.currentTarget.currentTime; setCurrent(v);}} onLoadedMetadata={(e)=>{const v=e.currentTarget.duration; setDurations((d)=>({...d,[t.id]:v}));}} />}
      {open && (
        <div className="d-settings" role="dialog" aria-label="音楽">
          <div className="row between">
            <h2>♪ 音楽</h2>
            <button type="button" className="d-set-close" onClick={onClose} aria-label="とじる">×</button>
          </div>
          <div className="ipod-screen">
            <div className="ipod-status"><span>♪ 音楽</span><span className="ipod-icons"><span aria-label="Wi-Fi満タン">📶</span><span className="ipod-battery" aria-label="電池満タン"><i /></span></span></div>
            <div className="ipod-list">
              {tracks.length ? tracks.map((tr, i) => (
                <button key={tr.id} type="button" className={'ipod-track' + (i === selected ? ' selected' : '')} onClick={() => { setSelected(i); playTrack(i); }}>
                  <span>{i + 1}. {tr.title}</span><span>{i === idx && playing ? '▶' : fmtDur(durations[tr.id])}</span>
                </button>
              )) : <div className="ipod-empty">曲がありません</div>}
            </div>
            <div className="ipod-now">{t ? `${fmtDur(current)} / ${fmtDur(durations[t.id])}` : ''}</div>
          </div>
          <div className="ipod-wheel" role="slider" aria-label="ホイールを回して選曲" aria-valuemin="1" aria-valuemax={Math.max(1, tracks.length)} aria-valuenow={selected + 1}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); wheelRef.current.angle = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); wheelRef.current.acc = 0; }}
            onPointerMove={(e) => { if (wheelRef.current.angle === null || !tracks.length) return; const r = e.currentTarget.getBoundingClientRect(); const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); let d = a - wheelRef.current.angle; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; wheelRef.current.angle = a; wheelRef.current.acc += d; const step = Math.PI / 7; while (wheelRef.current.acc > step) { wheelRef.current.acc -= step; setSelected((v) => Math.min(tracks.length - 1, v + 1)); } while (wheelRef.current.acc < -step) { wheelRef.current.acc += step; setSelected((v) => Math.max(0, v - 1)); } }}
            onPointerUp={() => { wheelRef.current.angle = null; }} onPointerCancel={() => { wheelRef.current.angle = null; }}>
            <button type="button" className="ipod-menu" onClick={onClose}>MENU</button>
            <button type="button" className="ipod-prev" onClick={prev} aria-label="前の曲">⏮</button>
            <button type="button" className="ipod-next" onClick={next} aria-label="次の曲">⏭</button>
            <button type="button" className="ipod-play" onClick={() => { setPlaying((v) => !v); if (!soundOn) setSoundOn(true); }} aria-label="再生と一時停止">▶❚❚</button>
            <button type="button" className="ipod-center" onClick={() => tracks[selected] && playTrack(selected)}>決定</button>
          </div>
          <div className="ipod-hint">ホイールをくるくる回して選曲、真ん中を押して再生</div>
          <div className="d-set-sec">
            <div className="d-set-label">音</div>
            <button type="button" className={'d-set-btn' + (soundOn ? ' on' : '')}
              onClick={() => onToggleSound(!soundOn)}>
              {soundOn ? '🔊 音オン' : '🔇 音オフ'}
            </button>
          </div>
          <div className="d-set-sec">
            <div className="d-set-label">音楽（BGM）{tracks.length ? `　${tracks.length}曲` : ''}</div>
            {tracks.length > 0 ? (
              <>
                {t && <div className="d-set-note" style={{fontSize:18,fontWeight:800}}>♪ {t.title}　{fmtDur(current)} / {fmtDur(durations[t.id])}</div>}
                <input type="range" min="0" max={durations[t?.id]||0} step="0.1" value={Math.min(current,durations[t?.id]||0)} onChange={(e)=>{const v=Number(e.target.value); setCurrent(v); if(ref.current) ref.current.currentTime=v;}} aria-label="再生位置" style={{width:'100%'}} />
                <div className="row wrap">
                  <button type="button" className="d-set-btn" onClick={prev}>⏮ 前の曲</button>
                  <button type="button" className={'d-set-btn' + (playing && soundOn ? ' on' : '')}
                    onClick={() => { setPlaying((v) => !v); if (!soundOn) setSoundOn(true); }}>
                    {playing && soundOn ? '⏸ 一時停止' : '▶ 再生'}
                  </button>
                  <button type="button" className="d-set-btn" onClick={next}>⏭ 次の曲</button>
                </div>
                <div className="row wrap">
                  <button type="button" className={'d-set-btn' + (shuffle ? ' on' : '')} onClick={()=>setShuffle((v)=>!v)}>🔀 ランダム{shuffle?' オン':' オフ'}</button>
                  <button type="button" className={'d-set-btn' + (repeat!=='off' ? ' on' : '')} onClick={()=>setRepeat(repeat==='off'?'all':repeat==='all'?'one':'off')}>🔁 繰り返し {repeat==='off'?'オフ':repeat==='all'?'全曲':'1曲'}</button>
                </div>
                <div className="d-set-note">合計 {tracks.length}曲　{fmtDur(totalDur)}</div>
              </>
            ) : <div className="d-set-note">曲がありません。supabase/add_music.sql を 1回 実行すると、はじめの10曲が入ります。</div>}
            <label className="d-set-row">音楽の音量
              <input type="range" min="0" max="1" step="0.05" value={vol} onChange={(e) => setVol(Number(e.target.value))} aria-label="音楽の音量" />
            </label>
            <input ref={fileRef} type="file" accept="audio/*,.mp3" multiple hidden onChange={addMusic} />
            <button type="button" className="d-set-btn" disabled={upBusy} onClick={() => fileRef.current?.click()}>
              {upBusy ? 'アップロード中…' : '＋ mp3 を追加'}
            </button>
            {tracks.map((tr, i) => (
              <div key={tr.id} className="d-set-track" style={t?.id===tr.id?{outline:'2px solid var(--blue)'}:undefined}>
                <button type="button" className="d-set-btn sm" onClick={()=>playTrack(i)} aria-label={`${tr.title}を再生`}>{t?.id===tr.id && playing ? '⏸' : '▶'}</button>
                <span onClick={()=>playTrack(i)} style={{cursor:'pointer'}}>{i+1}. {tr.title}　{fmtDur(durations[tr.id])}</span>
                <button type="button" className="d-set-btn sm" disabled={i===0} onClick={()=>moveTrack(i,-1)} aria-label="上へ">↑</button>
                <button type="button" className="d-set-btn sm" disabled={i===tracks.length-1} onClick={()=>moveTrack(i,1)} aria-label="下へ">↓</button>
                <button type="button" className="d-set-del" onClick={() => delMusic(tr)}>けす</button>
              </div>
            ))}
          </div>
          <div className="d-set-sec">
            <div className="d-set-label">効果音</div>
            <label className="d-set-row">効果音の音量
              <input type="range" min="0" max="1" step="0.05" value={seVol} onChange={(e) => setSeVol(Number(e.target.value))} aria-label="効果音の音量" />
            </label>
            <label className="d-set-row">順位更新の音
              <select value={seRank} onChange={(e) => setSeRank(e.target.value)} aria-label="順位更新の音">
                {RANK_SE_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <button type="button" className="d-set-btn sm" onClick={() => preview('rank')}>▶ 試し聞き</button>
            </label>
            <label className="d-set-row">表彰台入れ替えの音
              <select value={sePodium} onChange={(e) => setSePodium(e.target.value)} aria-label="表彰台入れ替えの音">
                {PODIUM_SE_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <button type="button" className="d-set-btn sm" onClick={() => preview('podium')}>▶ 試し聞き</button>
            </label>
            <div className="d-set-note">効果音が鳴っている間、音楽の音量は自動で下がります。</div>
          </div>
          {msg && <div className="d-set-note">{msg}</div>}
        </div>
      )}
    </>
  );
}

export default function Display() {
  const { events, attempts, machines, raceSessions, byPlayer, byMachine, liveEvent, loading } = useApp();
  const [sp, setSp] = useSearchParams();
  const { scale, isPhone } = useStageScale();
  const [mode, setMode] = useState(sp.get('mode') || 'list');
  const [autoIdx, setAutoIdx] = useState(0);
  const [banner, setBanner] = useState(null);
  const [holdPodium, setHoldPodium] = useState(false);
  const prev = useRef(null);
  const prevAttempts = useRef(null);
  const musicDuckRef = useRef(null);
  const [settingsOpen, setSettingsOpen] = useState(() => sp.get('settings') === '1');
  const [podiumFlash, setPodiumFlash] = useState(null);
  const [seVol, setSeVol] = useState(() => Number(localStorage.getItem('m4wd-se-vol') ?? 0.9));
  const [seRank, setSeRank] = useState(() => localStorage.getItem('m4wd-se-rank') || 'pirorin');
  const [sePodium, setSePodium] = useState(() => localStorage.getItem('m4wd-se-podium') || 'fanfare');
  useEffect(() => { localStorage.setItem('m4wd-se-vol', String(seVol)); }, [seVol]);
  useEffect(() => { localStorage.setItem('m4wd-se-rank', seRank); }, [seRank]);
  useEffect(() => { localStorage.setItem('m4wd-se-podium', sePodium); }, [sePodium]);
  const goRef = useRef(() => {});
  const touch = useRef(null);
  const [active, setActive] = useState(true);
  const [award, setAward] = useState(null);
  const [confirmFinish, setConfirmFinish] = useState(false); // null | 3 | 2 | 1 | 'done'
  const [awardMusicPaused, setAwardMusicPaused] = useState(false);
  const [awardMusicError, setAwardMusicError] = useState('');
  const awardMusicAttempt = useRef(0);
  const [isFull, setIsFull] = useState(false);
  const [pseudoFull, setPseudoFull] = useState(false);
  const full = isFull || pseudoFull;
  const toggleFull = async () => { if (pseudoFull) { setPseudoFull(false); return; } if (document.fullscreenElement) { await document.exitFullscreen?.(); return; } try { if (!document.documentElement.requestFullscreen) throw new Error('unsupported'); await document.documentElement.requestFullscreen(); } catch { setPseudoFull(true); } };
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('m4wd-sound') !== 'off');
  useEffect(() => { localStorage.setItem('m4wd-sound', soundOn ? 'on' : 'off'); }, [soundOn]);
  const [pointsYear, setPointsYear] = useState(null);
  useEffect(() => { const t=()=>toggleFull(); document.addEventListener('m4wd-toggle-full',t); return ()=>document.removeEventListener('m4wd-toggle-full',t); });
  useEffect(() => { const h = () => setIsFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);
  const idle = useRef(null);
  const wake = () => { setActive(true); clearTimeout(idle.current); idle.current = setTimeout(() => setActive(false), 4000); };
  useEffect(() => { wake(); return () => clearTimeout(idle.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ev = (sp.get('event') && events.find((e) => e.id === sp.get('event'))) || liveEvent;

  const ranking = useMemo(() => (ev ? rankEvent(attempts, ev.id) : []), [attempts, ev]);

  // いま走っている人・直近の結果を大きく出す
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 100); return () => clearInterval(t); }, []);
  const race = useMemo(() => {
    if (!ev) return null;
    const list = raceSessions.filter((s) => s.event_id === ev.id);
    if (!list.length) return null;
    const s = [...list].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[list.length - 1];
    const age = nowMs - new Date(s.updated_at || s.created_at).getTime();
    if (s.status === 'armed' || s.status === 'running') return { s, kind: s.status };
    if ((s.status === 'done' || s.status === 'course_out') && age < 20000) return { s, kind: s.status };
    return null;
  }, [raceSessions, ev, nowMs]);
  const raceBest = race ? ranking.find((r) => r.playerId === race.s.player_id) : null;
  const raceUpdated = race?.kind === 'done' && raceBest && raceBest.timeMs === race.s.time_ms;
  const year = pointsYear ?? (ev ? Number(ev.event_date.slice(0, 4)) : new Date().getFullYear());
  const season = useMemo(() => seasonStandings(events, attempts, year), [events, attempts, year]);
  const champions = useMemo(() => seasonChampions(events, attempts), [events, attempts]);

  // 画面を点けたままにする
  useEffect(() => {
    let lock;
    (async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* ignore */ } })();
    return () => { lock?.release?.(); };
  }, []);

  // 順位の入れ替わり・タイム更新を見つけて盛り上げる。
  // 表彰台（1〜3位）が入れ替わったら派手な音＋アクション多め、
  // それ以外の順位更新・タイム更新は長めの効果音。どちらも鳴る間 BGM を下げる。
  const seRef = useRef({});
  seRef.current = { soundOn, seVol, seRank, sePodium };
  useEffect(() => {
    if (loading || !ev) return;
    const ids = new Set(attempts.filter((a) => a.event_id === ev.id && !a.voided && !a.course_out && a.time_ms != null).map((a) => a.id));
    if (!prev.current || prev.current.key !== ev.id) {
      prev.current = { key: ev.id, ranking };
      prevAttempts.current = { key: ev.id, ids };
      return;
    }
    const changes = diffRanking(prev.current.ranking, ranking);
    const prevTop = prev.current.ranking.slice(0, 3).map((r) => r.playerId).join(',');
    const newTop = ranking.slice(0, 3).map((r) => r.playerId).join(',');
    const podiumChanged = prevTop !== newTop && ranking.length > 0;
    const added = [...ids].some((id) => !prevAttempts.current.ids.has(id));
    prev.current = { key: ev.id, ranking };
    prevAttempts.current = { key: ev.id, ids };
    if (!changes.length && !added) return;
    const timers = [];
    if (changes.length) {
      const top = changes.find((c) => c.rank === 1 && c.type !== 'pb') || changes.find((c) => c.rank <= 3 && c.type !== 'pb') || changes[0];
      const name = byPlayer[top.playerId]?.name || '';
      const text = top.type === 'up' ? `${name} が ${formatTime(top.timeMs)} で ${top.rank}位 に ぬいた！`
        : top.type === 'enter' ? `${name} が ${formatTime(top.timeMs)} で ${top.rank}位 に とうじょう！`
        : `${name} が じこベスト ${formatTime(top.timeMs)}！`;
      setBanner({ text, id: Date.now(), big: podiumChanged });
      timers.push(setTimeout(() => setBanner(null), podiumChanged ? 9000 : 7000));
      if (podiumChanged) {
        // 表彰台の入れ替わり: 紙吹雪多め＋入った人の列を光らせて跳ねさせる
        celebrate(top.rank);
        timers.push(setTimeout(() => celebrate(top.rank), 450));
        timers.push(setTimeout(() => celebrate(1), 900));
        setPodiumFlash({ playerId: top.playerId, rank: top.rank, id: Date.now() });
        timers.push(setTimeout(() => setPodiumFlash(null), 5000));
      }
    }
    const se = seRef.current;
    if (se.soundOn) {
      const ms = podiumChanged ? playPodiumChime(se.sePodium, se.seVol) : playUpdateChime(se.seRank, se.seVol);
      musicDuckRef.current?.(ms); // 効果音の間、BGM の音量を下げる
    }
    if (added || podiumChanged) {
      setHoldPodium(true);
      timers.push(setTimeout(() => setHoldPodium(false), 15000));
    }
    return () => timers.forEach(clearTimeout);
  }, [ranking, attempts, ev, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // 自動切り替え
  useEffect(() => {
    if (mode !== 'auto') return;
    const t = setInterval(() => setAutoIdx((i) => (i + 1) % VIEWS.length), 14000);
    return () => clearInterval(t);
  }, [mode]);

  useEffect(() => {
    const h = (e) => {
      if (e.key === '1') setMode('podium'); if (e.key === '2') setMode('list'); if (e.key === '3') setMode('points'); if (e.key === '4') setMode('course'); if (e.key === '5') setMode('auto');
      if (e.key === 'f' || e.key === 'F') toggleFull();
      if (e.key === 'ArrowLeft') goRef.current(-1); if (e.key === 'ArrowRight') goRef.current(1);
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  // 表彰式の音楽も、アプリを閉じる／画面から離れるときに止める。
  useEffect(() => {
    const stop = () => {
      awardMusicAttempt.current += 1;
      stopAllAudio();
      setAwardMusicPaused(false);
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('freeze', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    window.addEventListener('beforeunload', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('freeze', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('beforeunload', stop);
      stopAllAudio();
    };
  }, []);

  // 表彰式の音楽は、画面が落ち着いてから裏側で読み込んでおく。
  useEffect(() => {
    if (!soundOn) return undefined;
    const t = setTimeout(preloadFanfare, 2500);
    return () => clearTimeout(t);
  }, [soundOn]);

  const startAwardMusic = () => {
    if (!soundOn) return;
    if (seRef.current.seVol <= 0) {
      setAwardMusicPaused(false);
      setAwardMusicError('表彰式の音楽は、効果音の音量が0になっているよ。');
      return;
    }
    setAwardMusicError('');
    setAwardMusicPaused(true); // 表彰式の音楽の間だけ、元の音楽を止める
    const attempt = ++awardMusicAttempt.current;
    playFanfare(seRef.current.seVol, () => {
      if (awardMusicAttempt.current === attempt) setAwardMusicPaused(false);
    }).catch(() => {
      if (awardMusicAttempt.current !== attempt) return;
      setAwardMusicPaused(false); // 失敗したら元の音楽へ戻す
      setAwardMusicError('表彰式の音楽を再生できなかったよ。');
    });
  };
  const toggleAward = () => {
    wake();
    if (award !== null) {
      awardMusicAttempt.current += 1;
      stopAllAudio();
      setAwardMusicPaused(false);
      setAwardMusicError('');
      setAward(null);
      return;
    }
    setAward(3);
    startAwardMusic(); // ボタンを押した瞬間に再生を始める
  };
  const toggleSound = (next) => {
    setSoundOn(next);
    if (!next) {
      awardMusicAttempt.current += 1;
      stopAllAudio();
      setAwardMusicPaused(false);
    } else if (award !== null) {
      // 音を戻したときは、表彰式の音楽もその場で始める
      setAwardMusicError('');
      setAwardMusicPaused(true);
      const attempt = ++awardMusicAttempt.current;
      playFanfare(seRef.current.seVol, () => {
        if (awardMusicAttempt.current === attempt) setAwardMusicPaused(false);
      }).catch(() => {
        if (awardMusicAttempt.current !== attempt) return;
        setAwardMusicPaused(false);
        setAwardMusicError('表彰式の音楽を再生できなかったよ。');
      });
    }
  };
  useEffect(() => {
    if (award === null || award === 'done') return;
    celebrate(award);
    const t = setTimeout(() => setAward(award === 3 ? 2 : award === 2 ? 1 : 'done'), 4500);
    return () => clearTimeout(t);
  }, [award]);
  useEffect(() => { if (award === 'done') celebrate(1); }, [award]);
  const shown = holdPodium && award === null ? 'podium' : mode === 'auto' ? VIEWS[autoIdx % VIEWS.length] : mode;
  const go = (dir) => { const i = VIEWS.indexOf(shown); setMode(VIEWS[(i + dir + VIEWS.length) % VIEWS.length]); setHoldPodium(false); wake(); };
  goRef.current = go;
  const onDown = (e) => { if (e.target.closest('button, input, a')) { touch.current = null; return; } touch.current = { x: e.clientX, y: e.clientY }; };
  const nav = useNavigate();
  const loc = useLocation();
  const onUp = (e) => {
    const t0 = touch.current; touch.current = null; if (!t0) return;
    const dx = e.clientX - t0.x, dy = e.clientY - t0.y;
    if (loc.pathname === '/ranking' && Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      nav(dy < 0 ? '/' : '/schedule');
      return;
    }
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? -1 : 1);
  };
  const photoOf = (r) => byMachine[r.machineId]?.photo_url || null;

  const Header = (
    <header className="d-head">
      <div className="row" style={{ gap: 20 }}>
        {!full && (
          <Link to="/" aria-label="ホーム" style={{ width: 88, height: 88, borderRadius: 18, overflow: 'hidden', display: 'block', flex: 'none' }}>
            <img src="/icons/icon-192.png" alt="ホーム" style={{ width: '100%', height: '100%', display: 'block' }} />
          </Link>
        )}
        {ev?.is_live && <span className="d-live">LIVE</span>}
      </div>
      <div className="d-sub">{ev ? `${formatDateShort(ev.event_date)}　${ev.place || ''}` : ''}{shown === 'points' ? `　ベスト6戦の ごうけい` : ''}</div>
    </header>
  );

  let body;
  if (award !== null) body = <AwardView ranking={ranking} byPlayer={byPlayer} byMachine={byMachine} photoOf={photoOf} step={award} phone={isPhone} />;
  else if (loading) body = <div className="empty">よみこみちゅう…</div>;
  else if (!ev) body = <div className="empty">かいさいが まだ ないよ</div>;
  else if (shown === 'course') body = <CourseView ev={ev} phone={isPhone} />;
  else if (shown === 'points') body = isPhone
    ? <PhonePointsView season={season} year={year} champions={champions} onYear={(y) => setPointsYear(y)} byPlayer={byPlayer} />
    : <PointsView season={season} year={year} champions={champions} onYear={(y) => setPointsYear(y)} byPlayer={byPlayer} byMachine={byMachine} machines={machines} attempts={attempts} />;
  else if (!ranking.length) body = <div className="empty">まだ きろくが ないよ。さいしょの タイムを いれよう！</div>;
  else if (shown === 'list') body = isPhone
    ? <PhoneListView ranking={ranking} byPlayer={byPlayer} byMachine={byMachine} photoOf={photoOf} title="ぜんいんの ベストタイム" />
    : <ListView ranking={ranking} byPlayer={byPlayer} photoOf={photoOf} />;
  else body = isPhone
    ? <PhonePodiumView ranking={ranking} byPlayer={byPlayer} byMachine={byMachine} photoOf={photoOf} banner={banner} flash={podiumFlash} />
    : <PodiumView ranking={ranking} byPlayer={byPlayer} byMachine={byMachine} photoOf={photoOf} banner={banner} ev={ev} flash={podiumFlash} />;

  return (
    <div className={'display-root' + (active ? ' active' : '') + (isPhone ? ' phone' : '') + (pseudoFull ? ' pseudo-full' : '')} onPointerMove={wake} onPointerDown={(e) => { wake(); onDown(e); }} onPointerUp={onUp}>
      <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})`, ...(isPhone ? { width: 540, height: 960 } : {}) }}>
        {Header}
        <div className="d-switch">
          <div className="d-switch-modes">
            {MODES.map(([k, l]) => <button key={k} type="button" className={shown === k ? 'on' : ''} onClick={() => { setMode(k); setHoldPodium(false); wake(); }}>{l}</button>)}
            <button type="button" className={mode === 'auto' ? 'on' : ''} aria-label="自動再生" title="自動再生" onClick={() => { setMode('auto'); setHoldPodium(false); wake(); }}>▶</button>
            <button type="button" className={mode !== 'auto' ? 'on' : ''} aria-label="自動再生を停止" title="停止" onClick={() => { setMode(shown); setHoldPodium(false); wake(); }}>■</button>
          </div>
          <button type="button" className={'d-gear' + (settingsOpen ? ' on' : '')} aria-label="音楽"
            onClick={() => { setSettingsOpen((v) => !v); wake(); }}>♪ 音楽</button>
        </div>
        {awardMusicError && (
          <div className="award-music-error" role="alert">
            <span>{awardMusicError}</span>
            <button type="button" onClick={startAwardMusic}>もう一度再生</button>
          </div>
        )}
        {body}
        {shown === 'list' && award === null && (
          <button type="button" className="race-finish" onClick={() => setConfirmFinish(true)}>レース終了</button>
        )}
        {award !== null && (
          <button type="button" className="race-finish" onClick={toggleAward}>表彰式終了</button>
        )}
        {confirmFinish && (
          <div className="finish-confirm" role="dialog" aria-label="順位の確定">
            <div className="finish-confirm-card">
              <div className="finish-confirm-title">順位を確定しますか？</div>
              <div className="finish-confirm-actions">
                <button type="button" className="finish-yes" onClick={() => { setConfirmFinish(false); if (award === null) toggleAward(); }}>はい</button>
                <button type="button" className="finish-no" onClick={() => setConfirmFinish(false)}>いいえ</button>
              </div>
            </div>
          </div>
        )}
        <div style={{ position: 'absolute', right: 18, bottom: 18, zIndex: 6, background: '#fff', borderRadius: 14, padding: 10, textAlign: 'center' }}>
          <QrImage text="https://mini4wd-timeattack.toyhospital-gotemba.workers.dev/" size={isPhone ? 110 : 150} />
          <div style={{ fontSize: isPhone ? 15 : 19, fontWeight: 800, color: '#0b2a5b', marginTop: 4 }}>アプリはこちら</div>
        </div>
        {race && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, background: 'rgba(5,10,30,0.88)', zIndex: 5, textAlign: 'center', padding: 40 }}>
            <div style={{ fontSize: isPhone ? 40 : 72, fontWeight: 800, color: '#fff' }}>
              {byPlayer[race.s.player_id]?.name || ''}
            </div>
            {race.kind === 'armed' && <div style={{ fontSize: isPhone ? 36 : 64, fontWeight: 800, color: '#ffd400' }}>まちうけ中…</div>}
            {race.kind === 'running' && (
              <>
                <div style={{ fontSize: isPhone ? 36 : 64, fontWeight: 800, color: '#4cd964' }}>はしっているよ！</div>
                <div style={{ fontSize: isPhone ? 64 : 150, fontWeight: 800, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>
                  {Math.max(0, (nowMs - new Date(race.s.updated_at).getTime()) / 1000).toFixed(2)}<small style={{ fontSize: isPhone ? 28 : 56 }}> びょう</small>
                </div>
              </>
            )}
            {race.kind === 'done' && (
              <>
                <div style={{ fontSize: isPhone ? 64 : 150, fontWeight: 800, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>
                  {formatTime(race.s.time_ms)}
                </div>
                <div style={{ fontSize: isPhone ? 32 : 56, fontWeight: 800, color: raceUpdated ? '#ffd400' : '#c4cff0' }}>
                  {raceUpdated
                    ? `じこベスト こうしん！ ${raceBest.rank}い`
                    : `ベストは こうしん ならず（ベスト ${raceBest ? formatTime(raceBest.timeMs) : '—'}）`}
                </div>
              </>
            )}
            {race.kind === 'course_out' && (
              <div style={{ fontSize: isPhone ? 48 : 96, fontWeight: 800, color: '#ff6b6b' }}>⚠ コースアウト</div>
            )}
          </div>
        )}
        {banner && shown !== 'podium' && <div style={{ position: 'absolute', left: 48, right: 48, bottom: 28 }}><div className={'d-banner' + (banner.big ? ' big' : '')}>{banner.text}</div></div>}
      </div>
      {!full && <ThemeToggle className="theme-display" />}
      <button type="button" className="d-arrow l" onClick={() => go(-1)} aria-label="まえの画面">‹</button>
      <button type="button" className="d-arrow r" onClick={() => go(1)} aria-label="つぎの画面">›</button>
      <MusicBar soundOn={soundOn} setSoundOn={setSoundOn}
        pausedForAward={awardMusicPaused} onToggleSound={toggleSound}
        registerDuck={(fn) => { musicDuckRef.current = fn; }}
        open={settingsOpen} onClose={() => { setSettingsOpen(false); if (sp.get('settings')) { const next = new URLSearchParams(sp); next.delete('settings'); setSp(next, { replace: true }); } }}
        seVol={seVol} setSeVol={setSeVol} seRank={seRank} setSeRank={setSeRank}
        sePodium={sePodium} setSePodium={setSePodium} />
    </div>
  );
}

function toggleFull() { document.dispatchEvent(new Event('m4wd-toggle-full')); }

function PodiumView({ ranking, byPlayer, byMachine, photoOf, banner, ev, flash }) {
  const slot = (rank) => ranking.find((r) => r.rank === rank);
  const cfg = {
    1: { ph: [260, 195], nm: 42, tm: 52, h: 128, f: 112 },
    2: { ph: [215, 161], nm: 36, tm: 42, h: 108, f: 92 },
    3: { ph: [215, 161], nm: 36, tm: 42, h: 92, f: 80 },
  };
  const renderCol = (rank) => {
    const r = slot(rank);
    const c = cfg[rank];
    if (!r) return <div key={'empty' + rank} className="pcol" style={{ opacity: 0.25 }}><div className="blk" style={{ height: c.h, fontSize: c.f }}>{rank}</div></div>;
    const p = byPlayer[r.playerId];
    return (
      <motion.div key={r.playerId} className={'pcol' + (flash?.playerId === r.playerId ? ' podium-flash' : '')} layout layoutId={'pc-' + r.playerId} transition={spring}>
        {flash?.playerId === r.playerId && <div className="flash-crown" aria-hidden="true">👑</div>}
        <div style={{ width: c.ph[0], height: c.ph[1] }}><Photo className="ph" url={photoOf(r)} name={p?.name} /></div>
        <div className="nm" style={{ fontSize: c.nm }}>{p?.name}</div>
        {byMachine[r.machineId] && <div className="mn">{byMachine[r.machineId].name}</div>}
        {machineDetail(byMachine[r.machineId]).length > 0 && (
          <div className="mdetail">{machineDetail(byMachine[r.machineId]).map((s, i) => <div key={i}>{s}</div>)}</div>
        )}
        <div className="tm" style={{ fontSize: c.tm, color: MEDAL[rank - 1] }}>{formatTime(r.timeMs)}</div>
        <div className="blk" style={{ height: c.h, fontSize: c.f }}>{rank}</div>
      </motion.div>
    );
  };
  const side = ranking;
  return (
    <LayoutGroup>
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <section className="podium-wrap" style={{ flex: '0 0 1080px', minWidth: 0 }}>
          <div style={{ height: 64 }}>
            <AnimatePresence>
              {banner && <motion.div key={banner.id} className={'d-banner' + (banner.big ? ' big' : '')} initial={{ opacity: 0, y: -30, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: [0.96, 1.03, 1] }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.5 }}>{banner.text}</motion.div>}
            </AnimatePresence>
          </div>
          <div className="podium-row">
            {[2, 1, 3].map((rank) => renderCol(rank))}
          </div>
        </section>
        <aside className="side">
          <h2>ぜんいんの タイム</h2>
          <div className="side-list">
            <AnimatePresence initial={false}>
              {side.map((r) => (
                <motion.div key={r.playerId} className="d-row" layout transition={spring} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}>
                  <div className="rk" style={r.rank <= 3 ? { color: MEDAL[r.rank - 1] } : undefined}>{r.rank}</div>
                  <Photo className="ph" url={photoOf(r)} name={byPlayer[r.playerId]?.name} />
                  <div className="nm">{byPlayer[r.playerId]?.name}{byMachine[r.machineId] && <small>{byMachine[r.machineId].name}</small>}</div>
                  <div className="tm">{formatTime(r.timeMs)}</div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </aside>
      </div>
    </LayoutGroup>
  );
}

function AwardView({ ranking, byPlayer, byMachine, photoOf, step, phone }) {
  const order = [3, 2, 1];
  const revealed = step === 'done' ? order : order.slice(0, order.indexOf(step) + 1);
  const current = step === 'done' ? null : ranking.find((r) => r.rank === step);
  return (
    <section className="award-wrap">
      <h2 className="award-title">{step === 'done' ? '🏆 結果 🏆' : `結果　${step}い の はっぴょう！`}</h2>
      <div className="podium-row award-row">
        {[2, 1, 3].map((rank) => {
          const r = ranking.find((x) => x.rank === rank);
          const show = r && revealed.includes(rank);
          const h = phone ? (rank === 1 ? 100 : rank === 2 ? 84 : 72) : (rank === 1 ? 200 : rank === 2 ? 170 : 145);
          return (
            <div key={rank} className="pcol" style={{ width: phone ? 164 : 360 }}>
              <AnimatePresence>
                {show && (
                  <motion.div key={r.playerId} initial={{ opacity: 0, y: 120, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: phone ? 150 : 300, height: phone ? 112 : 225 }}><Photo className="ph" url={photoOf(r)} name={byPlayer[r.playerId]?.name} /></div>
                    <div className="nm" style={{ fontSize: phone ? 30 : rank === 1 ? 56 : 46 }}>{byPlayer[r.playerId]?.name}</div>
                    {byMachine[r.machineId] && <div className="mn" style={phone ? { fontSize: 17 } : undefined}>{byMachine[r.machineId].name}</div>}
                    {!phone && machineDetail(byMachine[r.machineId]).length > 0 && (
                      <div className="mdetail">{machineDetail(byMachine[r.machineId]).map((s, i) => <div key={i}>{s}</div>)}</div>
                    )}
                    <div className="tm" style={{ fontSize: phone ? 34 : rank === 1 ? 64 : 52, color: MEDAL[rank - 1] }}>{formatTime(r.timeMs)}</div>
                    <div className="award-points">+{F1_POINTS[rank - 1]} ポイント</div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="blk" style={{ height: h, fontSize: phone ? (rank === 1 ? 82 : rank === 2 ? 68 : 58) : (rank === 1 ? 168 : rank === 2 ? 140 : 122), opacity: show ? 1 : 0.25 }}>{rank}</div>
            </div>
          );
        })}
      </div>
      {current && <div className="d-banner award-banner">{current.rank}い　{byPlayer[current.playerId]?.name}　{formatTime(current.timeMs)}</div>}
      {step === 'done' && <div className="d-banner award-banner">おめでとう！</div>}
    </section>
  );
}

function CourseCard({ ev }) {
  return (
    <div className="course-card">
      <div className="cimg">{ev.course_image_url ? <img src={ev.course_image_url} alt="" /> : 'コース画像'}</div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <div style={{ fontSize: 22, color: '#c4cff0' }}>きょうの コース</div>
        <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15 }}>{ev.course_name || 'コース みてい'}</div>
      </div>
      <div style={{ background: '#fff', borderRadius: 8, padding: 4, flex: 'none', textAlign: 'center' }}>
        <QrImage text="https://mini4wd-timeattack.toyhospital-gotemba.workers.dev/" size={120} />
        <div style={{ fontSize: 15, fontWeight: 800, color: '#0f1b3d' }}>アプリはこちら</div>
      </div>
    </div>
  );
}

function CourseView({ ev, phone }) {
  const url = ev?.course_url || COURSE_PAGE_URL;
  const name = ev?.course_name || COURSE_PAGE_NAME;
  const img = ev?.course_image_url || (!ev?.course_url ? COURSE_IMAGE : null);
  const [showPage, setShowPage] = useState(false);
  if (!url && !img) return <div className="empty">コースのURL未設定</div>;
  return (
    <section className={"course-view" + (phone ? " phone" : "")}>
      <div className="course-top">
        <div className="course-name">{name}</div>
        {!ev?.course_url && <div className="course-length">{COURSE_LENGTH}</div>}
      </div>
      <div className="course-main">
      <div className="course-frame">
        {showPage && url
          ? <iframe title="コース" src={url} loading="lazy" referrerPolicy="no-referrer" />
          : img
            ? <img src={img} alt="コース全体図" />
            : <iframe title="コース" src={url} loading="lazy" referrerPolicy="no-referrer" />}
      </div>
      <aside className="course-side" style={{ paddingBottom: phone ? 170 : 230 }}>
        {url && (showPage
          ? <button type="button" className="course-open" onClick={() => setShowPage(false)}>コースへ</button>
          : <button type="button" className="course-open" onClick={() => setShowPage(true)}>サイトへ</button>)}
        {url && <a className="course-note" href={url} target="_blank" rel="noreferrer">新しいタブで開く ↗</a>}
      </aside>
      </div>
    </section>
  );
}

function ListView({ ranking, byPlayer, photoOf }) {
  const top = ranking.slice(0, 10);
  const max = 10000; // 棒グラフは 10秒 を右はし。短いほど はやい
  return (
    <LayoutGroup>
      <section className="list-wrap">
        <div className="list-title"><h2>ぜんいんの ベストタイム（はやい じゅん）</h2><div style={{ fontSize: 26, color: '#c4cff0' }}>バーが みじかいほど はやい！</div></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {top.map((r) => (
            <motion.div key={r.playerId} className="l-row" layout transition={spring}>
              <div className="rk" style={{ color: r.rank <= 3 ? MEDAL[r.rank - 1] : '#c4cff0' }}>{r.rank}</div>
              <Photo className="ph" url={photoOf(r)} name={byPlayer[r.playerId]?.name} />
              <div className="nm">{byPlayer[r.playerId]?.name}</div>
              <div className="bar"><motion.i initial={false} animate={{ width: Math.min(100, (r.timeMs / max) * 100) + '%' }} transition={spring} style={{ background: r.rank <= 3 ? MEDAL[r.rank - 1] : '#4f86ff' }} /></div>
              <div className="tm">{formatTime(r.timeMs)}</div>
              <div className="gap">{r.rank === 1 ? 'トップ' : formatGap(r.timeMs - top[0].timeMs)}</div>
            </motion.div>
          ))}
        </div>
      </section>
    </LayoutGroup>
  );
}

function PointsView({ season, year, champions, onYear, byPlayer, byMachine, machines, attempts }) {
  const COLS = 12;
  const all = season.events;
  const numbered = all.map((e, i) => ({ e, n: i + 1 }));
  const cols = numbered.slice(-COLS);
  const rows = season.rows.slice(0, 10);
  if (!rows.length) return <div className="empty">この年の けっかは まだ ないよ</div>;
  const mx = Math.max(1, ...rows.map((r) => r.total));
  const lastId = all.length ? all[all.length - 1].id : null;
  const photoFor = (pid) => {
    const ms = machines.filter((m) => m.owner_id === pid && m.photo_url);
    const last = [...attempts].reverse().find((a) => a.player_id === pid && a.machine_id && byMachine[a.machine_id]?.photo_url);
    return (last && byMachine[last.machine_id].photo_url) || ms[0]?.photo_url || null;
  };
  return (
    <LayoutGroup>
      <section className="list-wrap" style={{ padding: '28px 48px', gap: 10 }}>
        <div className="list-title" style={{ height: 44, gap: 24 }}>
          <div className="row" style={{ gap: 12 }}>
            <button type="button" className="year-btn" onClick={() => onYear(year - 1)} aria-label="まえの年">‹</button>
            <h2 style={{ whiteSpace: 'nowrap' }}>{year}年シリーズ</h2>
            <button type="button" className="year-btn" onClick={() => onYear(year + 1)} aria-label="つぎの年">›</button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {F1_POINTS.map((p, i) => <div key={i} className="row" style={{ gap: 6, alignItems: 'baseline', background: '#1b2b5e', borderRadius: 999, padding: '6px 14px' }}><span style={{ fontSize: 20, color: '#c4cff0' }}>{i + 1}い</span><span style={{ fontSize: 26, fontWeight: 800 }}>{p}</span></div>)}
          </div>
        </div>
        <div className="p-head">
          <div style={{ width: 56, textAlign: 'center', fontSize: 14, whiteSpace: 'nowrap' }}>じゅんい</div><div style={{ width: 70, textAlign: 'center', fontSize: 14, whiteSpace: 'nowrap' }}>ぜんかい</div><div style={{ width: 44 }} />
          <div style={{ width: 190, lineHeight: 1.2, fontSize: 17 }}>あおい ポイントが<br />ごうけいに はいるよ</div>
          {Array.from({ length: COLS }).map((_, i) => {
            const c = cols[i];
            const hi = c && c.e.id === lastId;
            return <div key={i} style={{ width: 64, textAlign: 'center', lineHeight: 1.15, fontSize: 17, flex: 'none', color: hi ? '#ffd400' : '#c4cff0', fontWeight: hi ? 800 : 500 }}>{c ? <>{c.n}戦<br />{c.e.event_date.slice(5).replace('-', '/').replace(/^0/, '')}</> : ''}</div>;
          })}
          <div style={{ flex: 1, textAlign: 'center', paddingLeft: 12 }}>ポイント</div>
          <div style={{ width: 120, textAlign: 'right', lineHeight: 1.15 }}>ベスト6戦<br />ごうけい</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((r) => {
            const name = byPlayer[r.playerId]?.name;
            const ch = r.change > 0 ? [`▲${r.change}`, '#5ee08a'] : r.change < 0 ? [`▼${-r.change}`, '#ff9a9a'] : ['－', '#c4cff0'];
            return (
              <motion.div key={r.playerId} className="p-row" layout transition={spring}>
                <div className="rk" style={{ color: r.rank <= 3 ? MEDAL[r.rank - 1] : '#c4cff0' }}>{r.rank}</div>
                <div className="ch" style={{ color: ch[1] }}>{ch[0]}</div>
                <Photo className="ph" url={photoFor(r.playerId)} name={name} />
                <div className="nm">{name}</div>
                {Array.from({ length: COLS }).map((_, i) => {
                  const c = cols[i];
                  const v = c ? r.perEvent[c.e.id] : undefined;
                  const on = c && r.counted.has(c.e.id);
                  return <div key={i} className={'cell' + (on ? ' on' : '')}>{c ? (v ? v : '－') : ''}</div>;
                })}
                <div className="bar"><motion.i initial={false} animate={{ width: (r.total / mx) * 100 + '%' }} transition={spring} style={{ background: r.rank <= 3 ? MEDAL[r.rank - 1] : '#4f86ff' }} /></div>
                <div className="tot">{r.total}</div>
              </motion.div>
            );
          })}
        </div>
        <div className="champions-bar">
          <span className="champions-label">🏆 歴代シリーズチャンピオン</span>
          {champions.length
            ? champions.map((c) => (
              <span key={c.year} className={'champion-chip' + (c.year === year ? ' now' : '')}>
                {c.year}年 {byPlayer[c.playerId]?.name}（{c.total}pt{c.year === year ? '・いまの首位' : ''}）
              </span>
            ))
            : <span>まだ いないよ</span>}
        </div>
      </section>
    </LayoutGroup>
  );
}

/* ───── スマホ用モニター（縦長 540×960） ───── */
function PhonePodiumView({ ranking, byPlayer, byMachine, photoOf, banner, flash }) {
  const slot = (rank) => ranking.find((r) => r.rank === rank);
  const cfg = { 1: { ph: [150, 112], nm: 30, tm: 34, h: 72, f: 62 }, 2: { ph: [124, 93], nm: 26, tm: 29, h: 62, f: 52 }, 3: { ph: [124, 93], nm: 26, tm: 29, h: 54, f: 46 } };
  const col = (rank) => {
    const r = slot(rank); const c = cfg[rank];
    if (!r) return <div key={'e' + rank} className="pcol phone-pcol" style={{ opacity: 0.25 }}><div className="blk" style={{ height: c.h, fontSize: c.f }}>{rank}</div></div>;
    const m = byMachine[r.machineId];
    return (
      <motion.div key={r.playerId} className={'pcol phone-pcol' + (flash?.playerId === r.playerId ? ' podium-flash' : '')} layout transition={spring}>
        {flash?.playerId === r.playerId && <div className="flash-crown phone" aria-hidden="true">👑</div>}
        <div style={{ width: c.ph[0], height: c.ph[1] }}><Photo className="ph" url={photoOf(r)} name={byPlayer[r.playerId]?.name} /></div>
        <div className="nm" style={{ fontSize: c.nm }}>{byPlayer[r.playerId]?.name}</div>
        {m && <div className="mn" style={{ fontSize: 17 }}>{m.name}</div>}
        {machineDetail(m).length > 0 && <div className="mdetail phone">{machineDetail(m).map((s, i) => <div key={i}>{s}</div>)}</div>}
        <div className="tm" style={{ fontSize: c.tm, color: MEDAL[rank - 1] }}>{formatTime(r.timeMs)}</div>
        <div className="blk" style={{ height: c.h, fontSize: c.f }}>{rank}</div>
      </motion.div>
    );
  };
  return (
    <LayoutGroup>
      <section className="phone-podium">
        <div style={{ height: 46 }}>
          <AnimatePresence>
            {banner && <motion.div key={banner.id} className={'d-banner phone-banner' + (banner.big ? ' big' : '')} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{banner.text}</motion.div>}
          </AnimatePresence>
        </div>
        <div className="podium-row phone-podium-row">{[2, 1, 3].map(col)}</div>
        <PhoneListView ranking={ranking} byPlayer={byPlayer} byMachine={byMachine} photoOf={photoOf} title="ぜんいんの タイム" compact />
      </section>
    </LayoutGroup>
  );
}

function PhoneListView({ ranking, byPlayer, byMachine, photoOf, title, compact }) {
  return (
    <section className={'phone-list' + (compact ? ' compact' : '')}>
      <h2>{title}</h2>
      <div className="phone-list-rows">
        {ranking.map((r) => (
          <motion.div key={r.playerId} className="phone-row" layout transition={spring}>
            <div className="rk" style={r.rank <= 3 ? { color: MEDAL[r.rank - 1] } : undefined}>{r.rank}</div>
            <Photo className="ph" url={photoOf(r)} name={byPlayer[r.playerId]?.name} />
            <div className="nm">{byPlayer[r.playerId]?.name}{byMachine?.[r.machineId] && <small>{byMachine[r.machineId].name}</small>}</div>
            <div className="tm">{formatTime(r.timeMs)}</div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function PhonePointsView({ season, year, champions, onYear, byPlayer }) {
  return (
    <section className="phone-list">
      <div className="row" style={{ gap: 10, justifyContent: 'center' }}>
        <button type="button" className="year-btn" onClick={() => onYear(year - 1)} aria-label="まえの年">‹</button>
        <h2>{year}年シリーズ</h2>
        <button type="button" className="year-btn" onClick={() => onYear(year + 1)} aria-label="つぎの年">›</button>
      </div>
      <div className="phone-list-rows">
        {season.rows.map((r) => (
          <div key={r.playerId} className="phone-row">
            <div className="rk" style={r.rank <= 3 ? { color: MEDAL[r.rank - 1] } : undefined}>{r.rank}</div>
            <div className="nm">{byPlayer[r.playerId]?.name}</div>
            <div className="tm">{r.total}pt</div>
          </div>
        ))}
        {!season.rows.length && <div className="empty" style={{ fontSize: 24 }}>この年の けっかは まだ ないよ</div>}
      </div>
      <div className="champions-bar phone-champions">
        <span className="champions-label">🏆 歴代チャンピオン</span>
        {champions.map((c) => <span key={c.year} className="champion-chip">{c.year}年 {byPlayer[c.playerId]?.name}（{c.total}pt）</span>)}
      </div>
    </section>
  );
}
