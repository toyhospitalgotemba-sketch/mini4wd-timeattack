import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { backend, isDemo } from './data/index.js';
import { pickLiveEvent } from './lib/events.js';
import { todayStr } from './lib/format.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const EMPTY = { players: [], machines: [], events: [], attempts: [], rsvps: [], raceSessions: [] };

export function AppProvider({ children }) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [meId, setMeId] = useState(null);
  const [mode, _setModeState] = useState('kid');
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      setData(await backend.loadAll());
      setError(null);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);
  const loadSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(load, 150);
  }, [load]);
  const refreshMe = useCallback(async () => {
    try { setMeId(await backend.currentPlayerId()); } catch { setMeId(null); }
  }, []);

  useEffect(() => {
    load();
    refreshMe();
    const u1 = backend.subscribe(loadSoon);
    const u2 = backend.onAuthChange(() => { refreshMe(); loadSoon(); });
    return () => { u1(); u2(); };
  }, [load, loadSoon, refreshMe]);

  const me = useMemo(() => data.players.find((p) => p.id === meId) || null, [data.players, meId]);

  // ログインした日が走行会当日なら、その日の走行会に自動で参加扱いにする。
  // 同じ画面で参加を取り消した場合は、再読み込みまで自動で戻さない。
  const autoJoined = useRef(new Set());
  useEffect(() => {
    if (!me || loading) return;
    const today = todayStr();
    const ev = data.events.find((e) => e.event_date === today);
    if (!ev) return;
    const key = `${me.id}:${ev.id}`;
    if (autoJoined.current.has(key)) return;
    autoJoined.current.add(key);
    if (data.rsvps.some((r) => r.event_id === ev.id && r.player_id === me.id)) return;
    backend.toggleRsvp(ev.id, me.id, true).then(load).catch(() => {});
  }, [me, loading, data.events, data.rsvps, load]);
  const liveEvent = useMemo(() => pickLiveEvent(data.events), [data.events]);

  const setMode = useCallback(() => {}, []);
  const tx = useCallback((kid) => kid, []);

  const value = useMemo(() => ({
    ...data, loading, error, me, meId, liveEvent, mode, setMode, tx, isDemo, reload: load,
    byPlayer: Object.fromEntries(data.players.map((p) => [p.id, p])),
    byMachine: Object.fromEntries(data.machines.map((m) => [m.id, m])),
    byEvent: Object.fromEntries(data.events.map((e) => [e.id, e])),
    api: {
      signUp: async (n, p) => { const r = await backend.signUp(n, p); await refreshMe(); await load(); return r; },
      signIn: async (n, p) => { const r = await backend.signIn(n, p); await refreshMe(); return r; },
      signOut: async () => { await backend.signOut(); setMeId(null); },
      getAdultPin: () => backend.getAdultPin(),
      resetDemo: async () => { await backend.resetDemo?.(); await refreshMe(); await load(); },
      act: async (fn) => { const r = await fn(backend); await load(); return r; },
    },
  }), [data, loading, error, me, meId, liveEvent, mode, setMode, tx, load, refreshMe]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
