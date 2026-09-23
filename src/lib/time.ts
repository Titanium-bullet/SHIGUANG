/** 相对时间：刚刚 / N 分钟前 / N 小时前 / N 天前 / M月D日 */
export function relTime(ts: number, now = Date.now()): string {
  const diff = now - ts;
  if (diff < 60_000) return "刚刚";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`;
  return formatDate(ts);
}

/** 本地时区的日期 key "YYYY-MM-DD"（全项目日期处理的唯一入口，勿用裸毫秒加算日） */
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "YYYY-MM-DD" -> 当地零点的 Date（keyToDate） */
export function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** 日期 key 加 n 天。用 Date 构件运算，跨夏令时安全（裸毫秒加法会偏移一小时） */
export function addDays(key: string, n: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return todayKey(d);
}

/** 最近 n 天的 key 列表（升序，含今天） */
export function lastNDays(n: number, today = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

/** M月D日（跨年时带年份） */
export function formatDate(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}年` : "";
  return `${y}${d.getMonth() + 1}月${d.getDate()}日`;
}

/** "YYYY-MM-DD" -> "M月D日" */
export function formatDateKey(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  return `${m}月${d}日`;
}
