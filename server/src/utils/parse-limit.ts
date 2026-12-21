/**
 * 解析 query 的 ?limit=，夾在 [1, max] 之間。
 *
 * 缺值、非數字、非整數、0 或負數一律回傳 fallback——
 * 特別是負數：SQLite 的 `LIMIT -1` 代表「不限制」，不能讓它通過。
 */
export function parseLimit(raw: unknown, fallback: number, max: number): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}
