// デモモード: Supabaseなしで、このブラウザの中だけに保存して動かす。
// 同じブラウザの別タブ（大型モニター画面など）には BroadcastChannel で反映される。
const KEY = 'm4wd-demo-db-v1';
const SESSION = 'm4wd-demo-session';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(16).slice(2) + Date.now());

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function carSvg(color, accent = '#ffffff') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#dfe4f5"/>
<rect x="30" y="18" width="22" height="30" rx="5" fill="#222"/><rect x="108" y="18" width="22" height="30" rx="5" fill="#222"/>
<rect x="30" y="72" width="22" height="30" rx="5" fill="#222"/><rect x="108" y="72" width="22" height="30" rx="5" fill="#222"/>
<rect x="46" y="14" width="68" height="92" rx="22" fill="${color}"/><rect x="62" y="32" width="36" height="34" rx="12" fill="${accent}" opacity=".85"/>
<rect x="72" y="78" width="16" height="20" rx="4" fill="#0f1b3d" opacity=".6"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function seed() {
  const rnd = mulberry32(2026);
  const people = [
    ['たろう', 9, '#1e50d2'], ['ゆうま', 8, '#27ae60'], ['はなこ', 7, '#e84393'], ['けんと', 6, '#222222'], ['みく', 5, '#f39c12'],
    ['そうた', 4.5, '#8e44ad'], ['りお', 4, '#16a085'], ['だいち', 3, '#c0392b'], ['さくら', 2.5, '#ff7675'], ['かい', 1.5, '#576574'],
  ];
  const now = Date.now();
  const players = people.map(([name]) => ({ id: uid(), user_id: null, name, is_guest: false, created_by: null, created_at: new Date(now - 9e9).toISOString() }));
  const pins = Object.fromEntries(players.map((p) => [p.id, '1234']));
  const machineNames = { たろう: ['ブルースパーク', 'レッドファング', 'ゴールドスター'], ゆうま: ['ミドリソニック', 'シルバーアロー'], はなこ: ['ピンクラビット', 'ホワイトウイング'], けんと: ['ブラックホーク'], みく: ['オレンジフレア', 'パープルウルフ'] };
  const colors = ['#1e50d2', '#d63031', '#f1c40f', '#27ae60', '#bdc3c7', '#e84393', '#ecf0f1', '#222222', '#f39c12', '#8e44ad'];
  const machines = [];
  let ci = 0;
  players.forEach((p, i) => {
    const list = machineNames[p.name] || [people[i][0] + 'ごう'];
    list.forEach((name) => machines.push({
      id: uid(), owner_id: p.id, name, photo_url: carSvg(colors[ci++ % colors.length]),
      parts: { chassis: 'ARシャーシ', motor: 'ハイパーダッシュ3', tire: 'ローフリクション', roller: '13mm 5れん' },
      comment: 'ぜったい 1い に なる！', created_at: new Date(now - 8e9).toISOString(),
    }));
  });
  const courses = [
    ['タムラコース', 'https://noir-racinglab.com/course-layout-maker/'], ['ワンダーコース', null], ['ジャンプコース', null],
  ];
  const places = ['○○サーキット', '△△ホビーセンター'];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const events = []; const attempts = [];
  for (let i = 9; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - 28 * i);
    const [cn, cu] = courses[i % 3];
    const ev = { id: uid(), event_date: ymd(d), time_text: '13:00〜16:00', place: places[i % 2], course_name: cn, course_url: cu, course_image_url: null, is_live: i === 0, created_at: d.toISOString() };
    events.push(ev);
    const base = 7.6 + (i % 3) * 0.25;
    players.forEach((p, pi) => {
      if (i !== 0 && rnd() < 0.15) return;
      if (i === 0 && pi > 4) return; // 今日の開催は途中まで
      const ms = machines.filter((m) => m.owner_id === p.id);
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const out = rnd() < 0.12;
        const t = Math.round((base + (10 - people[pi][1]) * 0.12 + rnd() * 0.7) * 1000);
        attempts.push({
          id: uid(), event_id: ev.id, player_id: p.id, machine_id: ms[Math.floor(rnd() * ms.length)]?.id ?? null,
          time_ms: out ? null : t, course_out: out, entered_by: p.id, voided: false,
          created_at: new Date(d.getTime() + (13 * 3600 + pi * 300 + k * 90) * 1000).toISOString(),
        });
      }
    });
  }
  // 次回以降の予定
  for (const [add, place] of [[14, '○○サーキット'], [42, '△△ホビーセンター']]) {
    const d = new Date(today); d.setDate(d.getDate() + add);
    events.push({ id: uid(), event_date: ymd(d), time_text: '13:00〜16:00', place, course_name: '', course_url: null, course_image_url: null, is_live: false, created_at: new Date().toISOString() });
  }
  return { players, machines, events, attempts, rsvps: [], pins, adultPin: '1234' };
}

export function createLocalBackend() {
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('m4wd-demo') : null;
  const listeners = new Set();
  let db;
  const load = () => {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
    if (!db) { db = seed(); save(false); }
    return db;
  };
  function save(notify = true) {
    localStorage.setItem(KEY, JSON.stringify(db));
    if (notify) { bc?.postMessage('changed'); listeners.forEach((cb) => cb()); }
  }
  bc && (bc.onmessage = () => { load(); listeners.forEach((cb) => cb()); });
  load();
  const find = (arr, id) => arr.find((x) => x.id === id);
  const now = () => new Date().toISOString();

  return {
    kind: 'local',
    async currentPlayerId() { const id = localStorage.getItem(SESSION); return id && find(load().players, id) ? id : null; },
    onAuthChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signUp(name, pin) {
      load();
      name = name.trim();
      const ex = db.players.find((p) => p.name === name);
      if (ex && db.pins[ex.id]) throw new Error('この なまえは もう つかわれています。ログインしてね');
      let p = ex;
      if (!p) { p = { id: uid(), user_id: 'demo', name, is_guest: false, created_by: null, created_at: now() }; db.players.push(p); }
      db.pins[p.id] = pin; p.is_guest = false; p.user_id = 'demo';
      save(); localStorage.setItem(SESSION, p.id); listeners.forEach((cb) => cb());
      return p;
    },
    async signIn(name, pin) {
      load();
      const p = db.players.find((x) => x.name === name.trim()) || db.players.find((x) => x.login_name === name.trim());
      if (!p || db.pins[p.id] !== pin) throw new Error('なまえか ばんごうが ちがうよ');
      localStorage.setItem(SESSION, p.id); listeners.forEach((cb) => cb());
      return p;
    },
    async signOut() { localStorage.removeItem(SESSION); listeners.forEach((cb) => cb()); },
    async loadAll() { load(); const { players, machines, events, attempts, rsvps, raceSessions = [] } = db; return JSON.parse(JSON.stringify({ players, machines, events, attempts, rsvps, raceSessions })); },
    subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); },

    async addAttempt({ eventId, playerId, machineId, timeMs, courseOut, enteredBy }) {
      load();
      const a = { id: uid(), event_id: eventId, player_id: playerId, machine_id: machineId || null, time_ms: courseOut ? null : timeMs, course_out: !!courseOut, entered_by: enteredBy || null, voided: false, created_at: now() };
      db.attempts.push(a); save(); return a;
    },
    async voidAttempt(id, voided) { load(); const a = find(db.attempts, id); if (a) a.voided = voided; save(); },
    async createRaceSession({ eventId, playerId }) {
      load(); db.raceSessions = db.raceSessions || [];
      const s = { id: uid(), event_id: eventId || null, player_id: playerId, status: 'armed', time_ms: null, created_at: now(), updated_at: now() };
      db.raceSessions.push(s); save(); return s;
    },
    async updateRaceSession(id, patch) {
      load(); db.raceSessions = db.raceSessions || [];
      const s = find(db.raceSessions, id);
      if (s) Object.assign(s, patch, { updated_at: now() });
      save(); return s;
    },
    // 名前変更: 過去の記録は player_id でつながっているので、そのまま新しい名前で表示される。
    // login_name に元の名前を残し、ログイン（名前から作るID）が変わらないようにする。
    async renamePlayer(id, name) {
      load(); name = name.trim();
      const p = find(db.players, id);
      if (!p) throw new Error('その人が みつからないよ');
      if (db.players.some((x) => x.id !== id && x.name === name)) throw new Error('この なまえは もう つかわれています');
      if (!p.login_name) p.login_name = p.name;
      p.name = name; save(); return p;
    },
    // 候補から消す（過去の記録の名前・タイムは残る）
    async setPlayerHidden(id, hidden) {
      load(); const p = find(db.players, id);
      if (!p) throw new Error('その人が みつからないよ');
      p.hidden = !!hidden; save(); return p;
    },
    async createGuest(name, isDemo = false) {
      load(); name = name.trim();
      if (db.players.some((p) => p.name === name)) throw new Error('この なまえは もう います');
      const p = { id: uid(), user_id: null, name, is_guest: true, is_demo: !!isDemo, created_by: 'demo', created_at: now() };
      db.players.push(p); save(); return p;
    },
    async createMachine(m) {
      load();
      const row = { id: uid(), owner_id: m.ownerId, name: m.name, photo_url: m.photoUrl || null, parts: m.parts || {}, comment: m.comment || '', created_at: now() };
      db.machines.push(row); save(); return row;
    },
    async updateMachine(id, patch) {
      load(); const m = find(db.machines, id);
      if ('name' in patch) m.name = patch.name;
      if ('photoUrl' in patch) m.photo_url = patch.photoUrl;
      if ('parts' in patch) m.parts = patch.parts;
      if ('comment' in patch) m.comment = patch.comment;
      save(); return m;
    },
    async deleteMachine(id) { load(); db.machines = db.machines.filter((m) => m.id !== id); save(); },
    async saveEvent(ev) {
      load();
      const row = { event_date: ev.event_date, time_text: ev.time_text || '', place: ev.place || '', course_name: ev.course_name || '', course_url: ev.course_url || null, course_image_url: ev.course_image_url || null, is_demo: !!ev.is_demo };
      if (ev.id) { Object.assign(find(db.events, ev.id), row); save(); return find(db.events, ev.id); }
      const e = { id: uid(), ...row, is_live: false, created_at: now() };
      db.events.push(e); save(); return e;
    },
    async deleteEvent(id) { load(); db.events = db.events.filter((e) => e.id !== id); db.attempts = db.attempts.filter((a) => a.event_id !== id); save(); },
    async setLive(id) { load(); db.events.forEach((e) => (e.is_live = e.id === id)); save(); },
    async toggleRsvp(eventId, playerId, on) {
      load();
      db.rsvps = db.rsvps.filter((r) => !(r.event_id === eventId && r.player_id === playerId));
      if (on) db.rsvps.push({ event_id: eventId, player_id: playerId });
      save();
    },
    async uploadImage(blob) {
      return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
    },
    async listTracks() {
      const names = ['スタートダッシュ','ストレートフルスロットル','ハイスピードコーナー','ターボチャージ','ジャンプセクション','ゴールラインへ','ナイトサーキット','ライバルバトル','サンデーレース','チャンピオンロード'];
      load(); if (!db.tracks) { db.tracks = names.map((t, i) => ({ id: 'tr' + (i + 1), title: t, url: `/music/track${String(i + 1).padStart(2, '0')}.mp3`, sort: i + 1 })); save(false); }
      return JSON.parse(JSON.stringify([...db.tracks].sort((a,b)=>(a.sort||0)-(b.sort||0))));
    },
    async addTrack(file, title) {
      await this.listTracks();
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const t = { id: 'tr' + Date.now(), title, url, sort: db.tracks.length + 1 };
      db.tracks.push(t);
      try { save(false); } catch { db.tracks.pop(); throw new Error('デモでは おおきい ファイルは ほぞんできません'); }
      return t;
    },
    async deleteTrack(id) { await this.listTracks(); db.tracks = db.tracks.filter((t) => t.id !== id); save(false); },
    async reorderTracks(ids) { await this.listTracks(); db.tracks.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)); db.tracks.forEach((t,i)=>t.sort=i+1); save(false); },
    async getAdultPin() { load(); return db.adultPin; },
    async verifyAdminPin(pin) { load(); return pin === db.adultPin; },
    async changeAdminPin(currentPin, newPin) {
      load();
      if (currentPin !== db.adultPin || !/^[0-9]{4}$/.test(newPin)) return false;
      db.adultPin = newPin; save(); return true;
    },
    async resetDemo() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); load(); save(); },
  };
}
