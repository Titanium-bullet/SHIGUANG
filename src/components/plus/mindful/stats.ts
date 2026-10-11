import type { MindfulSession } from "../../../lib/mindful";

/** 会话统计：今日/本周/本月、连续天数、练习分布。纯函数，移植自 stats.js（连续天数改用本地日期）。 */

function startOfLocalDay(timestamp = Date.now()) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function startOfWeek(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function startOfMonth(timestamp = Date.now()) {
  const date = new Date(timestamp);
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function localDateStr(timestamp = Date.now()) {
  return new Date(timestamp).toLocaleDateString("sv-SE"); // 本地 YYYY-MM-DD
}

export function calculateStreak(sessions: MindfulSession[]) {
  const completedDays = new Set(sessions.map((session) => session.date));
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!completedDays.has(localDateStr(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;
  while (completedDays.has(localDateStr(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getMindfulStats(
  sessions: MindfulSession[],
  activities: { id: string; name: string }[],
) {
  const now = Date.now();
  const today = startOfLocalDay(now);
  const week = startOfWeek(now);
  const month = startOfMonth(now);
  const distribution = activities.map((activity) => ({
    id: activity.id,
    name: activity.name,
    count: sessions.filter((session) => session.activityId === activity.id).length,
  }));

  return {
    today: sessions.filter((session) => session.completedAt >= today).length,
    week: sessions.filter((session) => session.completedAt >= week).length,
    month: sessions.filter((session) => session.completedAt >= month).length,
    streak: calculateStreak(sessions),
    distribution,
    maxDistribution: Math.max(1, ...distribution.map((item) => item.count)),
  };
}

export function formatSessionTime(timestamp: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
