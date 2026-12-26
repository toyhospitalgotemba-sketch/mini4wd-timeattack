// 表彰式の音楽「見よ、勇者は帰る」（ヘンデル、パブリックドメイン）を
// 音源ファイルなしで Web Audio の音程・リズムだけで鳴らす。
// [音名の半音オフセット（C4=0）, 長さ（拍）]
const MELODY = [
  // See, the conqu'ring hero comes
  [-5, 1], [0, 1], [0, 0.5], [2, 0.5], [4, 1.5], [4, 0.5],
  [2, 1], [0, 1], [2, 1], [4, 2],
  [-5, 1], [0, 1], [0, 0.5], [2, 0.5], [4, 1.5], [4, 0.5],
  [5, 1], [4, 1], [2, 1], [0, 2],
  // Sound the trumpets, beat the drums
  [4, 1], [4, 0.5], [5, 0.5], [7, 1.5], [7, 0.5],
  [5, 1], [4, 1], [2, 1], [4, 2],
  [2, 1], [2, 0.5], [4, 0.5], [5, 1.5], [4, 0.5],
  [2, 1], [2, 1], [-1, 1], [0, 3],
];

let ctx = null;
let nodes = [];
let fanfareAudio = null;

function fanfareElement() {
  if (!fanfareAudio) {
    fanfareAudio = new Audio('/sounds/champions-fanfare.mp3');
    fanfareAudio.dataset.src = '/sounds/champions-fanfare.mp3';
    fanfareAudio.preload = 'auto';
  }
  return fanfareAudio;
}

/** 表彰式の音楽を裏側で読み込んでおく。画面操作は止めない。 */
export function preloadFanfare() {
  try {
    const audio = fanfareElement();
    if (audio.readyState < 3) audio.load();
  } catch { /* 読み込めなくても、表彰式ボタンで再試行する */ }
}

/** 表彰式の音楽「Champions Fanfare」を再生する。失敗したら Promise が失敗する。 */
export function playFanfare(volume = 1, onEnded) {
  const audio = fanfareElement();
  if (!audio.src && audio.dataset.src) audio.src = audio.dataset.src;
  audio.pause();
  audio.currentTime = 0;
  audio.volume = Math.max(0, Math.min(1, volume));
  audio.onended = onEnded || null;
  return audio.play();
}

export function stopFanfare() {
  if (fanfareAudio) {
    try { fanfareAudio.pause(); fanfareAudio.currentTime = 0; } catch { /* ignore */ }
    fanfareAudio.onended = null;
  }
  for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
  nodes = [];
}

/* ───── 効果音（順位更新／表彰台の入れ替わり） ─────
   どちらも音源ファイルなしで Web Audio で鳴らす。
   戻り値は鳴っている長さ（ミリ秒）。呼び出し側はその間 BGM を下げる（ダッキング）。 */
export const RANK_SE_OPTIONS = [
  ['pirorin', 'ピロリン（長め）'],
  ['chime', 'チャイム'],
  ['bell', 'ベル'],
  ['pop', 'ポップ'],
];
export const PODIUM_SE_OPTIONS = [
  ['fanfare', 'ファンファーレ'],
  ['drum', 'ドラムロール'],
  ['kirakira', 'きらきら'],
  ['trumpet', 'トランペット風'],
];

function audioCtx() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

const clampVol = (v) => Math.max(0, Math.min(1, Number(v) || 0));

/** 1音鳴らす。[周波数, 開始秒, 長さ秒, 波形, 音量] */
function tone(c, t0, [freq, start, dur, type = 'sine', gain = 0.18], vol) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = t0 + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain * vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
  return start + dur;
}

/** ノイズ（ドラム・シンバル用） */
function noise(c, t0, start, dur, vol, { type = 'highpass', freq = 6000, gain = 0.12 } = {}) {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = c.createGain();
  const t = t0 + start;
  g.gain.setValueAtTime(gain * vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t); src.stop(t + dur + 0.05);
  return start + dur;
}

const RANK_SE = {
  // 上がっていく5音をゆっくりめに、最後は長く伸ばす（約1.6秒）
  pirorin: [[880, 0, .55], [1108.7, .16, .55], [1318.5, .32, .55], [1760, .48, .7], [2217.5, .68, .95]],
  // ピンポーンと長く響く（約1.7秒）
  chime: [[1318.5, 0, 1.0], [2637, 0, .5, 'sine', .06], [880, .5, 1.2], [1760, .5, .6, 'sine', .06]],
  // ベルを3回（約1.5秒）
  bell: [[1568, 0, .8, 'triangle', .22], [2093, .35, .8, 'triangle', .22], [2637, .7, .9, 'triangle', .22]],
  // ポップな上がり音（約1.3秒）
  pop: [[523.3, 0, .3, 'square', .07], [659.3, .18, .3, 'square', .07], [784, .36, .3, 'square', .07], [1046.5, .54, .75, 'square', .08]],
};

/** 順位更新の効果音（長め）。鳴っている長さ（ms）を返す */
export function playUpdateChime(type = 'pirorin', volume = 1) {
  const notes = RANK_SE[type] || RANK_SE.pirorin;
  const dur = Math.max(...notes.map((n) => n[1] + n[2]));
  const c = audioCtx();
  if (c) {
    const t0 = c.currentTime + 0.02;
    notes.forEach((n) => tone(c, t0, n, clampVol(volume)));
  }
  return Math.round(dur * 1000);
}

/** 表彰台の順位が入れ替わったときの派手な効果音。鳴っている長さ（ms）を返す */
export function playPodiumChime(type = 'fanfare', volume = 1) {
  const vol = clampVol(volume);
  const c = audioCtx();
  let dur = 2.4;
  if (!c) return Math.round(dur * 1000);
  const t0 = c.currentTime + 0.02;
  if (type === 'drum') {
    // だんだん速くなるドラムロール → シンバル＋和音
    let t = 0; let gap = 0.16;
    while (t < 1.5) { noise(c, t0, t, .07, vol, { type: 'bandpass', freq: 1800, gain: .16 }); t += gap; gap = Math.max(.045, gap * .88); }
    noise(c, t0, 1.55, 1.1, vol, { freq: 7000, gain: .14 });
    [523.3, 659.3, 784, 1046.5].forEach((f) => tone(c, t0, [f, 1.55, 1.1, 'triangle', .16], vol));
    dur = 2.7;
  } else if (type === 'kirakira') {
    // きらきら上がって下がって、最後に和音
    const seq = [1046.5, 1318.5, 1568, 2093, 2637, 2093, 1568, 2093];
    seq.forEach((f, i) => tone(c, t0, [f, i * .16, .6, 'sine', .16], vol));
    [1046.5, 1318.5, 1568, 2093].forEach((f) => tone(c, t0, [f, 1.35, 1.1, 'sine', .13], vol));
    dur = 2.5;
  } else if (type === 'trumpet') {
    // トランペット風の短いフレーズ
    const seq = [[523.3, 0, .28], [523.3, .3, .28], [523.3, .6, .28], [659.3, .92, .75], [784, 1.7, .35], [1046.5, 2.05, .85]];
    seq.forEach(([f, st, d]) => {
      tone(c, t0, [f, st, d, 'sawtooth', .11], vol);
      tone(c, t0, [f / 2, st, d, 'sawtooth', .05], vol);
    });
    dur = 2.95;
  } else {
    // ファンファーレ: 駆け上がって和音で決める
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(c, t0, [f, i * .17, .55, 'triangle', .2], vol));
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f) => tone(c, t0, [f, .75, 1.5, 'triangle', .15], vol));
    noise(c, t0, .75, .8, vol, { freq: 8000, gain: .05 });
    dur = 2.3;
  }
  return Math.round(dur * 1000);
}


/** アプリを離れたときに、画面内の音を全部止める。 */
export function stopAllAudio() {
  stopFanfare();
  try { ctx?.suspend(); } catch { /* ignore */ }
  try {
    document.querySelectorAll('audio').forEach((audio) => {
      try {
        if (audio.src) audio.dataset.src = audio.src;
        audio.pause();
        audio.muted = true;
        audio.removeAttribute('src');
        audio.load();
      } catch { /* ignore */ }
    });
  } catch { /* ignore */ }
  try {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  } catch { /* ignore */ }
}
