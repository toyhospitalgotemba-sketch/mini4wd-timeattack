import { useCallback, useEffect, useState } from 'react';
import { backend } from '../data/index.js';

/** 音楽のリスト（まだ SQL を実行していなくても、アプリはこわれない） */
export function useTracks() {
  const [tracks, setTracks] = useState([]);
  const reload = useCallback(async () => {
    try { setTracks((await backend.listTracks?.()) || []); } catch { setTracks([]); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return [tracks, reload];
}
