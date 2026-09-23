import { motion } from "framer-motion";
import { useMemo } from "react";
import { todayKey, useHabits } from "../lib/habits";

const WEEK_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

function makeDays(log: Record<string, string[]>, count: number) {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - (count - 1));

  return Array.from({ length: count }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const key = todayKey(date);
    return { key, date, completed: log[key] ?? [] };
  });
}

function dateLabel(d: Date) {
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 首页：最近 7 天打卡矩阵 */
export default function GrowthMap() {
  const { log , defs } = useHabits();
  const days = useMemo(() => makeDays(log, 7), [log]);

  const activeDays = days.filter((d) => d.completed.length > 0).length;
  const weekTotal = days.reduce((a, d) => a + d.completed.length, 0);

  return (
    <section id="history" className="relative mx-auto max-w-6xl px-6 py-28">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[30rem] w-[60rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-950/30 blur-[140px]" />

      <div className="relative mb-12 flex flex-wrap items-end justify-between gap-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <p className="mb-4 text-xs tracking-[0.4em] text-violet-300/70 uppercase">
            Last 7 Days
          </p>
          <h2 className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
            坚持会留下<span className="text-gradient animate-gradient">痕迹</span>
          </h2>
        </motion.div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          最近 7 天的打卡矩阵。每一格亮起，都是一次对自己的兑现。
          更长的轨迹与未来计划，在「年度进度」的日历里。
        </p>
      </div>

      <div className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-[80px]" />

        <div className="relative mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-white/80">
              活跃 <span className="font-semibold text-white">{activeDays}/7</span> 天
            </span>
            <span className="h-3 w-px bg-white/15" />
            <span className="text-white/80">
              本周完成 <span className="font-semibold text-white">{weekTotal}</span> 件
            </span>
          </div>
          <a
            href="#/year"
            className="text-xs text-white/40 transition-colors hover:text-cyan-300"
          >
            查看日历与计划 ↗
          </a>
        </div>

        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-x-2 border-spacing-y-2">
            <thead>
              <tr>
                <th className="w-32" />
                {days.map((d) => {
                  const isToday = d.key === todayKey();
                  return (
                    <th key={d.key} className="px-1 pb-1 text-center">
                      <div
                        className={`text-[10px] tracking-widest ${
                          isToday ? "text-cyan-300" : "text-white/30"
                        }`}
                      >
                        {WEEK_LABELS[d.date.getDay()]}
                        {isToday && " · 今"}
                      </div>
                      <div
                        className={`mt-0.5 text-xs tabular-nums ${
                          isToday ? "text-white" : "text-white/45"
                        }`}
                      >
                        {d.date.getDate()}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {defs.map((h) => (
                <tr key={h.id}>
                  <td className="pr-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-sm"
                        style={{ color: h.glow, backgroundColor: `${h.glow}1a` }}
                      >
                        {h.icon}
                      </span>
                      <span className="text-xs text-white/60">
                        {h.title.split(" · ")[0]}
                      </span>
                    </div>
                  </td>
                  {days.map((d) => {
                    const done = d.completed.includes(h.id);
                    return (
                      <td key={d.key} className="px-1">
                        <div
                          title={`${dateLabel(d.date)} · ${h.title}${done ? " 已完成" : ""}`}
                          className={`flex h-9 items-center justify-center rounded-xl text-[11px] transition-all duration-300 ${
                            done ? "" : "bg-white/[0.045]"
                          }`}
                          style={
                            done
                              ? {
                                  backgroundColor: `${h.glow}2e`,
                                  boxShadow: `inset 0 0 0 1px ${h.glow}55, 0 0 14px ${h.glow}30`,
                                }
                              : undefined
                          }
                        >
                          {done && (
                            <svg
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5"
                              fill="none"
                              stroke={h.glow}
                              strokeWidth={3.5}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
