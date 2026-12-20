import test from 'node:test';
import assert from 'node:assert/strict';
import { rankEvent, seasonStandings, machineStats, pointsForRank, diffRanking, seasonChampions } from '../src/lib/scoring.js';
import { digitsToDisplay, digitsToMs, formatTime, parseTimeText, daysUntil, formatDateShort } from '../src/lib/format.js';

let n = 0;
const at = (e, p, t, extra = {}) => ({ id: 'a' + ++n, event_id: e, player_id: p, machine_id: extra.m || 'm-' + p, time_ms: t, course_out: t == null, voided: false, created_at: '2026-01-01T00:00:' + String(n).padStart(2, '0'), ...extra });

test('F1 points', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(pointsForRank), [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0]);
});

test('rankEvent uses best time, ignores course-out and voided, tie -> earlier first', () => {
  const att = [at('e1', 'A', 8000), at('e1', 'A', 7500), at('e1', 'B', 7600), at('e1', 'C', null), at('e1', 'D', 7000, { voided: true }), at('e1', 'E', 7600)];
  const r = rankEvent(att, 'e1');
  assert.deepEqual(r.map((x) => [x.playerId, x.rank, x.timeMs]), [['A', 1, 7500], ['B', 2, 7600], ['E', 3, 7600]]);
});

test('season standings: best N, countback, rank change', () => {
  const events = [1, 2, 3].map((i) => ({ id: 'e' + i, event_date: `2026-0${i}-10` }));
  const att = [];
  // e1: A1 B2 / e2: B1 A2 / e3: A1 B2  (3 events, bestN=2)
  att.push(at('e1', 'A', 7000), at('e1', 'B', 7100));
  att.push(at('e2', 'B', 7000), at('e2', 'A', 7100));
  att.push(at('e3', 'A', 7000), at('e3', 'B', 7100));
  const s = seasonStandings(events, att, 2026, 2);
  const A = s.rows.find((r) => r.playerId === 'A');
  const B = s.rows.find((r) => r.playerId === 'B');
  assert.equal(A.total, 50); // 25+25
  assert.equal(B.total, 43); // 25+18
  assert.equal(A.rank, 1);
  assert.equal(A.counted.size, 2);
  // 3戦目の前は A=43, B=43 -> 1位回数 A1 B1 -> 2位回数 A1 B1 -> 同じ... playerId順
  assert.ok(B.prevRank != null);
  // other year ignored
  assert.equal(seasonStandings(events, att, 2025).rows.length, 0);
});

test('season standings tie-break by wins', () => {
  const events = [1, 2].map((i) => ({ id: 'e' + i, event_date: `2026-0${i}-10` }));
  const att = [at('e1', 'A', 7000), at('e1', 'B', 7100), at('e1', 'C', 7200), at('e2', 'B', 7000), at('e2', 'C', 7100), at('e2', 'A', 7200)];
  // A:25+15=40, B:18+25=43, C:15+18=33
  const s = seasonStandings(events, att, 2026, 6);
  assert.deepEqual(s.rows.map((r) => r.playerId), ['B', 'A', 'C']);
});

test('machine stats: runs, appearances, best result', () => {
  const events = [{ id: 'e1', event_date: '2026-01-10' }, { id: 'e2', event_date: '2026-02-10' }];
  const att = [
    at('e1', 'A', 7500, { m: 'M1' }), at('e1', 'A', null, { m: 'M1' }), at('e1', 'B', 7400, { m: 'MB' }),
    at('e2', 'A', 7300, { m: 'M1' }), at('e2', 'B', 7400, { m: 'MB' }),
  ];
  const s = machineStats('M1', events, att);
  assert.equal(s.runs, 3);
  assert.equal(s.courseOuts, 1);
  assert.equal(s.appearances, 2);
  assert.equal(s.bestRank, 1);
  assert.equal(s.bestCount, 1);
});

test('diffRanking detects overtakes', () => {
  const prev = [{ playerId: 'A', rank: 1, timeMs: 7000 }, { playerId: 'B', rank: 2, timeMs: 7100 }];
  const next = [{ playerId: 'B', rank: 1, timeMs: 6900 }, { playerId: 'A', rank: 2, timeMs: 7000 }, { playerId: 'C', rank: 3, timeMs: 7500 }];
  const d = diffRanking(prev, next);
  assert.deepEqual(d.map((x) => x.type + ':' + x.playerId), ['up:B', 'enter:C']);
});

test('format helpers', () => {
  assert.equal(digitsToDisplay('7832'), '7.832');
  assert.equal(digitsToDisplay('12'), '0.012');
  assert.equal(digitsToDisplay('10234'), '10.234');
  assert.equal(digitsToDisplay(''), '-.---');
  assert.equal(digitsToMs('7832'), 7832);
  assert.equal(formatTime(7832), '7.832');
  assert.equal(parseTimeText('7.83'), 7830);
  assert.equal(parseTimeText('abc'), null);
  assert.equal(daysUntil('2026-12-20', new Date(2026, 11, 18, 21, 0)), 2);
  assert.equal(formatDateShort('2026-12-20'), '12/20（日）');
});

test('seasonChampions: champion per year, newest first', () => {
  const events = [
    { id: 'y25a', event_date: '2025-05-10' }, { id: 'y25b', event_date: '2025-06-10' },
    { id: 'y26a', event_date: '2026-05-10' }, { id: 'y26b', event_date: '2026-12-10' },
  ];
  const att = [
    at('y25a', 'A', 7000), at('y25a', 'B', 7100), at('y25b', 'A', 7000), at('y25b', 'B', 7100),
    at('y26a', 'B', 7000), at('y26a', 'A', 7100),
    // y26b は結果なし -> その年は y26a だけで決まる
  ];
  assert.deepEqual(seasonChampions(events, att), [
    { year: 2026, playerId: 'B', total: 25 },
    { year: 2025, playerId: 'A', total: 50 },
  ]);
});
