/** 相对时间：刚刚 / N 分钟前 / N 小时前 / N 天前 / M月D日 */
export function relTime(ts: number, now = Date.now()): string {
  const diff = now - ts;
  if (diff < 60_000) return "刚刚";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`;
  return formatDate(ts);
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
