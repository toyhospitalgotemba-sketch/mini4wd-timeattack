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

/** ファンファーレを再生し、止める関数を返す */
export function playFanfare() {
  stopFanfare();
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { return () => {}; }
  const beat = 0.42; // 1拍の秒数
  const base = 261.63; // C4
  const t0 = ctx.currentTime + 0.05;
  let t = t0;
  for (const [semi, len] of MELODY) {
    const freq = base * Math.pow(2, semi / 12);
    for (const [mult, gain] of [[1, 0.16], [0.5, 0.07]]) { // 主旋律＋下のオクターブ
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = freq * mult;
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      const dur = len * beat;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.04);
      g.gain.setValueAtTime(gain, t + Math.max(0.05, dur - 0.08));
      g.gain.linearRampToValueAtTime(0, t + dur);
      osc.connect(filter).connect(g).connect(ctx.destination);
      osc.start(t); osc.stop(t + dur + 0.05);
      nodes.push(osc);
    }
    t += len * beat;
  }
  return stopFanfare;
}

export function stopFanfare() {
  for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
  nodes = [];
}

/** タイム更新の短い効果音（ピロリン） */
export function playUpdateChime() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { return; }
  const t0 = ctx.currentTime + 0.02;
  [880, 1174.66, 1567.98].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const t = t0 + i * 0.11;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.36);
  });
}
