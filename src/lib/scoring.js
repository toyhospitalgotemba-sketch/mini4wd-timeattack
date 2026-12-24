// 順位・ポイント・マシン成績の計算（画面とは独立していてテストできる）
export const F1_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const BEST_N = 6; // 年間ポイントはベスト6戦

export const pointsForRank = (rank) => F1_POINTS[rank - 1] ?? 0;

const live = (attempts) => attempts.filter((a) => !a.voided);
const timed = (attempts) => live(attempts).filter((a) => !a.course_out && a.time_ms != null);

/**
 * 1つの開催の順位表。各自のベストタイムで並べる。
 * 同タイムは先に出した人が上。
 * 戻り値: [{ rank, playerId, timeMs, machineId, attemptId, at }]
 */
export function rankEvent(attempts, eventId) {
  const best = new Map();
  for (const a of timed(attempts)) {
    if (a.event_id !== eventId) continue;
    const cur = best.get(a.player_id);
    if (!cur || a.time_ms < cur.time_ms || (a.time_ms === cur.time_ms && a.created_at < cur.created_at)) {
      best.set(a.player_id, a);
    }
  }
  const rows = [...best.values()]
    .sort((x, y) => x.time_ms - y.time_ms || (x.created_at < y.created_at ? -1 : 1))
    .map((a, i) => ({
      rank: i + 1,
      playerId: a.player_id,
      timeMs: a.time_ms,
      machineId: a.machine_id,
      attemptId: a.id,
      at: a.created_at,
    }));
  return rows;
}

/** 開催に結果（タイム）があるか */
export const eventHasResults = (attempts, eventId) =>
  timed(attempts).some((a) => a.event_id === eventId);

const yearOf = (ev) => Number(String(ev.event_date).slice(0, 4));

/**
 * 年間ポイント。ベストN戦の合計。
 * 同点は F1 と同じく「1位の回数 → 2位の回数 → …」で決める。
 * 戻り値: { events:[...], rows:[{ playerId, rank, prevRank, change, total, perEvent:{[eventId]: points}, counted:Set }] }
 */
export function seasonStandings(events, attempts, year, bestN = BEST_N) {
  const evs = events
    .filter((e) => !e.is_demo && yearOf(e) === year && eventHasResults(attempts, e.id))
    .sort((a, b) => (a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : 0));
  const build = (list) => {
    const per = new Map(); // playerId -> {eventId: {points, rank}}
    for (const ev of list) {
      for (const r of rankEvent(attempts, ev.id)) {
        if (!per.has(r.playerId)) per.set(r.playerId, {});
        per.get(r.playerId)[ev.id] = { points: pointsForRank(r.rank), rank: r.rank };
      }
    }
    const rows = [...per.entries()].map(([playerId, map]) => {
      const entries = Object.entries(map);
      const sorted = [...entries].sort((a, b) => b[1].points - a[1].points);
      const counted = new Set(sorted.filter(([, v]) => v.points > 0).slice(0, bestN).map(([id]) => id));
      const total = sorted.slice(0, bestN).reduce((s, [, v]) => s + v.points, 0);
      const positions = Array.from({ length: 10 }, (_, i) => entries.filter(([, v]) => v.rank === i + 1).length);
      return {
        playerId,
        total,
        positions,
        counted,
        perEvent: Object.fromEntries(entries.map(([id, v]) => [id, v.points])),
      };
    });
    rows.sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      for (let i = 0; i < 10; i++) if (b.positions[i] !== a.positions[i]) return b.positions[i] - a.positions[i];
      return a.playerId < b.playerId ? -1 : 1;
    });
    rows.forEach((r, i) => (r.rank = i + 1));
    return rows;
  };
  const rows = build(evs);
  const prev = new Map(build(evs.slice(0, -1)).map((r) => [r.playerId, r.rank]));
  rows.forEach((r) => {
    r.prevRank = prev.get(r.playerId) ?? null;
    r.change = r.prevRank == null ? 0 : r.prevRank - r.rank; // +なら順位アップ
  });
  return { events: evs, rows };
}

/**
 * 歴代シリーズチャンピオン（年度ごと）。結果のある年だけ、新しい年から。
 * 戻り値: [{ year, playerId, total }]
 */
export function seasonChampions(events, attempts) {
  const years = [...new Set(events.filter((e) => !e.is_demo && eventHasResults(attempts, e.id)).map(yearOf))].sort((a, b) => b - a);
  return years.map((year) => {
    const top = seasonStandings(events, attempts, year).rows[0];
    return top ? { year, playerId: top.playerId, total: top.total } : null;
  }).filter(Boolean);
}

/**
 * マシンの成績。
 * runs: 走った回数（コースアウトも含む） / appearances: 出場回数（走行会の数）
 * bestRank: ベストリザルト（その人のベスト記録に使ったマシンとしての最高順位）
 */
export function machineStats(machineId, events, attempts) {
  const mine = live(attempts).filter((a) => a.machine_id === machineId);
  const evIds = [...new Set(mine.map((a) => a.event_id))];
  let bestRank = null;
  let bestCount = 0;
  const results = [];
  for (const id of evIds) {
    const ranking = rankEvent(attempts, id);
    const row = ranking.find((r) => r.machineId === machineId && mine.some((a) => a.id === r.attemptId));
    if (row) {
      results.push({ eventId: id, rank: row.rank });
      if (bestRank == null || row.rank < bestRank) { bestRank = row.rank; bestCount = 1; }
      else if (row.rank === bestRank) bestCount += 1;
    }
  }
  return { runs: mine.length, courseOuts: mine.filter((a) => a.course_out).length, appearances: evIds.length, bestRank, bestCount, results };
}

/** 今日(その開催)の走行回数 */
export function runsInEvent(attempts, eventId, playerId) {
  return live(attempts).filter((a) => a.event_id === eventId && a.player_id === playerId).length;
}

/** 順位表の前後を比べて、盛り上げ用のイベントを返す */
export function diffRanking(prev, next) {
  const out = [];
  const before = new Map(prev.map((r) => [r.playerId, r]));
  for (const r of next) {
    const p = before.get(r.playerId);
    if (!p) {
      out.push({ type: 'enter', playerId: r.playerId, rank: r.rank, timeMs: r.timeMs });
    } else if (r.rank < p.rank) {
      out.push({ type: 'up', playerId: r.playerId, from: p.rank, rank: r.rank, timeMs: r.timeMs });
    } else if (r.timeMs < p.timeMs) {
      out.push({ type: 'pb', playerId: r.playerId, rank: r.rank, timeMs: r.timeMs });
    }
  }
  return out;
}
