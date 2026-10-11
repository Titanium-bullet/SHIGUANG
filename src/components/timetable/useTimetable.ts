import { useCallback, useEffect, useMemo, useState } from "react";

import { KEYS } from "../../lib/keys";
import { usePersisted } from "../../lib/storage";
import { toast } from "../../lib/toast";
import { addDays, todayKey } from "../../lib/time";
import {
  OUTCOMES,
  buildSchedule,
  categoryOf,
  submitReport,
  type Occurrence,
  type ReportResult,
  type TimetableData,
} from "../../lib/timetable";
import { absMinutes, nowInfo, timeToMinutes } from "../../lib/timetable";

const LEVEL_TITLES = ["时间新手", "节奏学徒", "计划高手", "专注大师", "时间领主", "人生操盘手"];

function xpOf(occurrences: Occurrence[]): number {
  let xp = 0;
  for (const occ of occurrences) {
    const r = occ.report;
    if (!r) continue;
    const bonus =
      r.outcome === "completed"
        ? 15
        : r.outcome === "delayed_done"
          ? 12
          : r.outcome === "half_done"
            ? 8
            : r.outcome === "delayed_attempt"
              ? 6
              : 0;
    xp += (r.rating ? Number(r.rating) * 10 : 5) + bonus;
  }
  return Math.round(xp);
}

/**
 * 时光板共享数据钩子：首页总览区与独立时间表页共用同一份 localStorage 数据，
 * 30 秒刷新「现在」，总览口径统一为「今天 -6 天起的 14 天」。
 */
export function useTimetable() {
  // 持久化初始值是 {}（而非含空数组的结构），避免空板块被 hasRealData 误判成真实数据弹备份提醒
  const [raw, setRaw] = usePersisted<Partial<TimetableData>>(KEYS.timetable.key, {});
  const data = useMemo<TimetableData>(
    () => ({
      events: raw.events ?? [],
      overrides: raw.overrides ?? [],
      reports: raw.reports ?? [],
    }),
    [raw],
  );
  const setData = setRaw as (next: TimetableData) => void;

  const [now, setNow] = useState<{ date: string; minutes: number }>(() => nowInfo());

  useEffect(() => {
    const id = window.setInterval(() => setNow(nowInfo()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const flash = useCallback((text: string, tone: "ok" | "bad" | "info" = "ok") => {
    toast(tone === "bad" ? `⚠️ ${text}` : text);
  }, []);

  const today = now?.date ?? todayKey();
  const nowAbs = now ? absMinutes(now.date, now.minutes) : Number.MAX_SAFE_INTEGER;

  // 近两周总览：统计 / 待报告 / 现在·下一个卡片的数据源
  const overview = useMemo(
    () => buildSchedule(data, addDays(today, -6), today, 14).occurrences,
    [data, today],
  );

  const pending = useMemo(
    () =>
      overview
        .filter(
          (occ) =>
            !occ.report && absMinutes(occ.date, timeToMinutes(occ.startTime) + occ.durationMinutes) <= nowAbs,
        )
        .sort(
          (a, b) =>
            absMinutes(a.date, timeToMinutes(a.startTime)) - absMinutes(b.date, timeToMinutes(b.startTime)),
        ),
    [overview, nowAbs],
  );

  const currentOcc = useMemo(
    () =>
      overview.find(
        (occ) =>
          absMinutes(occ.date, timeToMinutes(occ.startTime)) <= nowAbs &&
          nowAbs < absMinutes(occ.date, timeToMinutes(occ.startTime) + occ.durationMinutes),
      ) ?? null,
    [overview, nowAbs],
  );

  // 「下一个」只看今天：今天任务清空后就收工（不预告明天的安排）
  const nextOcc = useMemo(() => {
    const upcoming = overview
      .filter(
        (occ) => occ.date === today && absMinutes(occ.date, timeToMinutes(occ.startTime)) > nowAbs,
      )
      .sort(
        (a, b) =>
          absMinutes(a.date, timeToMinutes(a.startTime)) - absMinutes(b.date, timeToMinutes(b.startTime)),
      );
    return upcoming[0] ?? null;
  }, [overview, nowAbs, today]);

  const stats = useMemo(() => {
    const reported = overview.filter((o) => o.report);
    const wins = reported.filter(
      (o) => o.report?.outcome === "completed" || o.report?.outcome === "delayed_done",
    ).length;
    const ratings = reported.map((o) => Number(o.report?.rating)).filter((n) => Number.isFinite(n));
    const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    const xp = xpOf(overview);
    const level = Math.floor(xp / 40) + 1;
    return {
      reported: reported.length,
      wins,
      rate: reported.length ? Math.round((wins / reported.length) * 100) : 0,
      avg,
      xp,
      level,
      progress: Math.round(((xp % 40) / 40) * 100),
      title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    };
  }, [overview]);

  /** 提交完成报告（含延时顺延）；完成/延时完成时附带彩带表情，由调用方自行播放 */
  const report = useCallback(
    (
      occ: Occurrence,
      payload: Parameters<typeof submitReport>[2],
    ): { result: ReportResult; confetti: string[] | null } => {
      const { data: next, result } = submitReport(data, occ, payload);
      setData(next);
      const confetti =
        result.outcome === "completed" || result.outcome === "delayed_done"
          ? [categoryOf(occ.category).emoji, "🎉", "✨", "💪", OUTCOMES[result.outcome].emoji, "⭐", "🔥"]
          : null;
      return { result, confetti };
    },
    [data, setData],
  );

  return { data, setData, flash, now, today, nowAbs, overview, pending, currentOcc, nextOcc, stats, report };
}
