import { todayStr } from './format.js';

/** いま使う開催: 開催中に設定された → 今日 → 次の予定 → いちばん新しい過去 */
export function pickLiveEvent(events, now = new Date()) {
  if (!events.length) return null;
  const live = events.find((e) => e.is_live);
  if (live) return live;
  const today = todayStr(now);
  const sorted = [...events].sort((a, b) => (a.event_date < b.event_date ? -1 : 1));
  return (
    sorted.find((e) => e.event_date === today) ||
    sorted.find((e) => e.event_date > today) ||
    sorted[sorted.length - 1]
  );
}
