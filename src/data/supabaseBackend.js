import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabaseEnabled = Boolean(URL && KEY);

const TABLES = ['players', 'machines', 'events', 'attempts', 'event_rsvps', 'race_sessions'];

async function emailFor(name) {
  const bytes = new TextEncoder().encode(name.trim().normalize('NFKC'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
  return `u${hex}@mini4wd-app.example.com`;
}
// 4けたの番号は、Supabaseの最低文字数を満たすように文字をたして使う
const passwordFor = (pin) => `${pin}-m4wd-pin`;

export function createSupabaseBackend() {
  const sb = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } });

  async function fetchAll(table, order = 'created_at') {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from(table).select('*').range(from, from + 999);
      if (order) q = q.order(order, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    return rows;
  }
  const unwrap = ({ data, error }) => { if (error) throw error; return data; };

  async function myPlayer() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    const data = unwrap(await sb.from('players').select('*').eq('user_id', session.user.id).maybeSingle());
    return data;
  }

  return {
    kind: 'supabase',
    async currentPlayerId() { return (await myPlayer())?.id ?? null; },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async signUp(name, pin) {
      const email = await emailFor(name);
      const { data, error } = await sb.auth.signUp({ email, password: passwordFor(pin) });
      if (error) {
        if (/registered|exists/i.test(error.message)) throw new Error('この なまえは もう つかわれています。ログインしてね');
        throw error;
      }
      if (!data.session) throw new Error('Supabaseの設定で「Confirm email」をオフにしてください（READMEを見てね）');
      const { data: player, error: e2 } = await sb.rpc('claim_or_create_player', { p_name: name.trim() });
      if (e2) {
        if (/duplicate|unique/i.test(e2.message)) throw new Error('この なまえは もう つかわれています');
        throw e2;
      }
      return player;
    },
    async signIn(name, pin) {
      // 名前変更後もログインできるよう、元の名前（login_name）からIDを作る
      let loginName = name;
      try {
        const { data } = await sb.from('players').select('name, login_name').eq('name', name.trim()).maybeSingle();
        if (data?.login_name) loginName = data.login_name;
      } catch { /* login_name 列がまだ無い場合は名前そのまま */ }
      const email = await emailFor(loginName);
      const { error } = await sb.auth.signInWithPassword({ email, password: passwordFor(pin) });
      if (error) throw new Error('なまえか ばんごうが ちがうよ');
      return myPlayer();
    },
    async signOut() { await sb.auth.signOut(); },

    async loadAll() {
      const [players, machines, events, attempts, rsvps, raceSessions] = await Promise.all([
        fetchAll('players'), fetchAll('machines'), fetchAll('events', 'event_date'), fetchAll('attempts'), fetchAll('event_rsvps', null),
        fetchAll('race_sessions').catch(() => []),
      ]);
      return { players, machines, events, attempts, rsvps, raceSessions };
    },
    subscribe(cb) {
      let ch = sb.channel('m4wd-all');
      for (const t of TABLES) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => cb());
      ch.subscribe();
      return () => sb.removeChannel(ch);
    },

    async addAttempt({ eventId, playerId, machineId, timeMs, courseOut, enteredBy }) {
      return unwrap(await sb.from('attempts').insert({
        event_id: eventId, player_id: playerId, machine_id: machineId || null,
        time_ms: courseOut ? null : timeMs, course_out: !!courseOut, entered_by: enteredBy || null,
      }).select().single());
    },
    async voidAttempt(id, voided) {
      unwrap(await sb.from('attempts').update({ voided }).eq('id', id));
    },
    // スタート画面とカメラ画面の連携。supabase/add_race_sessions.sql の実行が必要。
    async createRaceSession({ eventId, playerId }) {
      const { data, error } = await sb.from('race_sessions')
        .insert({ event_id: eventId || null, player_id: playerId, status: 'armed' }).select().single();
      if (error) throw new Error('連携の準備ができていません。supabase/add_race_sessions.sql を実行してください');
      return data;
    },
    async updateRaceSession(id, patch) {
      const row = { ...patch, updated_at: new Date().toISOString() };
      const { data, error } = await sb.from('race_sessions').update(row).eq('id', id).select().single();
      if (error) throw new Error('連携の準備ができていません。supabase/add_race_sessions.sql を実行してください');
      return data;
    },
    // 名前変更・候補から消す。supabase/add_name_management.sql の実行が必要。
    async renamePlayer(id, name) {
      const { data: cur, error: e0 } = await sb.from('players').select('name, login_name').eq('id', id).maybeSingle();
      if (e0) throw new Error('名前変更の準備ができていません。supabase/add_name_management.sql を実行してください');
      const patch = { name: name.trim() };
      if (cur && !cur.login_name) patch.login_name = cur.name;
      const { data, error } = await sb.from('players').update(patch).eq('id', id).select().single();
      if (error) {
        if (/duplicate|unique/i.test(error.message)) throw new Error('この なまえは もう つかわれています');
        if (/login_name|hidden|column/i.test(error.message)) throw new Error('名前変更の準備ができていません。supabase/add_name_management.sql を実行してください');
        throw error;
      }
      return data;
    },
    async setPlayerHidden(id, hidden) {
      const { data, error } = await sb.from('players').update({ hidden: !!hidden }).eq('id', id).select().single();
      if (error) {
        if (/hidden|column/i.test(error.message)) throw new Error('名前を消す準備ができていません。supabase/add_name_management.sql を実行してください');
        throw error;
      }
      return data;
    },
    async createGuest(name, isDemo = false) {
      const { data: { user } } = await sb.auth.getUser();
      const row = { name: name.trim(), is_guest: true, created_by: user.id };
      if (isDemo) row.is_demo = true;
      const { data, error } = await sb.from('players').insert(row).select().single();
      if (error && isDemo && /is_demo|column/i.test(error.message)) {
        throw new Error('デモの準備ができていません。supabase/add_demo_race.sql を実行してください');
      }
      return unwrap({ data, error });
    },
    async createMachine(m) {
      return unwrap(await sb.from('machines').insert({
        owner_id: m.ownerId, name: m.name, photo_url: m.photoUrl || null, parts: m.parts || {}, comment: m.comment || '',
      }).select().single());
    },
    async updateMachine(id, patch) {
      const row = {};
      if ('name' in patch) row.name = patch.name;
      if ('photoUrl' in patch) row.photo_url = patch.photoUrl;
      if ('parts' in patch) row.parts = patch.parts;
      if ('comment' in patch) row.comment = patch.comment;
      return unwrap(await sb.from('machines').update(row).eq('id', id).select().single());
    },
    async deleteMachine(id) { unwrap(await sb.from('machines').delete().eq('id', id)); },
    async saveEvent(ev) {
      const row = {
        event_date: ev.event_date, time_text: ev.time_text || '', place: ev.place || '', course_name: ev.course_name || '',
        course_url: ev.course_url || null, course_image_url: ev.course_image_url || null,
      };
      if (ev.is_demo) row.is_demo = true;
      if (ev.id) return unwrap(await sb.from('events').update(row).eq('id', ev.id).select().single());
      return unwrap(await sb.from('events').insert(row).select().single());
    },
    async deleteEvent(id) { unwrap(await sb.from('events').delete().eq('id', id)); },
    async setLive(id) { unwrap(await sb.rpc('set_live_event', { p_id: id })); },
    async toggleRsvp(eventId, playerId, on) {
      if (on) unwrap(await sb.from('event_rsvps').upsert({ event_id: eventId, player_id: playerId }));
      else unwrap(await sb.from('event_rsvps').delete().eq('event_id', eventId).eq('player_id', playerId));
    },
    async uploadImage(blob, folder) {
      const path = `${folder}/${crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from('app-images').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      return sb.storage.from('app-images').getPublicUrl(path).data.publicUrl;
    },
    async listTracks() {
      const { data, error } = await sb.from('tracks').select('*').order('sort').order('created_at');
      if (error) return [];
      return data;
    },
    async addTrack(file, title) {
      const ext = (file.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
      const path = `music/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from('app-images').upload(path, file, { contentType: file.type || 'audio/mpeg', upsert: false });
      if (error) throw error;
      const url = sb.storage.from('app-images').getPublicUrl(path).data.publicUrl;
      const { data: last } = await sb.from('tracks').select('sort').order('sort', { ascending: false }).limit(1);
      return unwrap(await sb.from('tracks').insert({ title, url, sort: (last?.[0]?.sort || 0) + 1 }).select().single());
    },
    async deleteTrack(id) { unwrap(await sb.from('tracks').delete().eq('id', id)); },
    async reorderTracks(ids) { for (let i=0;i<ids.length;i++) unwrap(await sb.from('tracks').update({sort:i+1}).eq('id',ids[i])); },
    async getAdultPin() {
      const { data, error } = await sb.from('app_settings').select('value').eq('key', 'adult_pin').maybeSingle();
      if (error || !data) return null;
      return data.value;
    },
    async verifyAdminPin(pin) {
      const { data, error } = await sb.rpc('verify_admin_pin', { p_pin: pin });
      if (error) throw error;
      return !!data;
    },
    async changeAdminPin(currentPin, newPin) {
      const { data, error } = await sb.rpc('change_admin_pin', { p_current: currentPin, p_new: newPin });
      if (error) throw error;
      return !!data;
    },
  };
}
