// 表示用のユーティリティ
export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** 7832 -> "7.832" */
export function formatTime(ms) {
  if (ms == null) return '-.---';
  const s = Math.floor(ms / 1000);
  const r = String(ms % 1000).padStart(3, '0');
  return `${s}.${r}`;
}

/** テンキーの入力(数字だけ)を ms にする。"7832" -> 7832 / "12" -> 12 (=0.012秒) */
export function digitsToMs(buf) {
  if (!buf) return null;
  return parseInt(buf, 10);
}

/** テンキーの入力を "7.832" 形式で表示する */
export function digitsToDisplay(buf) {
  if (!buf) return '-.---';
  const n = buf.padStart(4, '0');
  const sec = String(parseInt(n.slice(0, -3), 10));
  return `${sec}.${n.slice(-3)}`;
}

/** "2026-12-20" -> Date (ローカル日付として扱う) */
export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayStr(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "12/20（日）" */
export function formatDateShort(str) {
  const d = parseDate(str);
  return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`;
}

/** "2026年12月20日（日）" */
export function formatDateLong(str) {
  const d = parseDate(str);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`;
}

/** 今日から何日後か（今日=0） */
export function daysUntil(str, now = new Date()) {
  const a = parseDate(str);
  const b = parseDate(todayStr(now));
  return Math.round((a - b) / 86400000);
}

/** 差を "+0.083" で */
export function formatGap(ms) {
  if (!ms) return '';
  return `+${formatTime(ms)}`;
}

/** 小数や記号が入った時間入力 "7.832" を ms にする（管理画面の修正用） */
export function parseTimeText(text) {
  const m = String(text).trim().match(/^(\d+)(?:\.(\d{1,3}))?$/);
  if (!m) return null;
  const frac = (m[2] || '').padEnd(3, '0');
  return parseInt(m[1], 10) * 1000 + parseInt(frac || '0', 10);
}
