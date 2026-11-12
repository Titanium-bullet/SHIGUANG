import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHabits, type Habit } from "../lib/habits";
import { keyToDate, lastNDays } from "../lib/time";
import { KEYS } from "../lib/keys";
import { LEVELS, levelOf, nextLevel } from "../lib/levels";
import type { TodoLevel } from "../lib/lab";
import { uid, safeWrite, usePersisted } from "../lib/storage";
import { flush as flushStore } from "../lib/store";
import EndDayOverlay from "./endday/EndDayOverlay";

type DayEntry = { score: number | null; summary: string; endedAt?: number | null };
type DayLog = Record<string, DayEntry>;
type DayNote = { id: string; text: string; level: TodoLevel; createdAt: number };
type NoteLog = Record<string, DayNote[]>;

function scoreColor(n: number) {
  return n <= 3 ? "#fb7185" : n <= 6 ? "#fbbf24" : n <= 9 ? "#34d399" : "#22d3ee";
}

function scoreWord(n: number | null) {
  if (n === null) return "今天还没打分";
  if (n <= 3) return "有点难熬的一天，撑过来就好";
  if (n <= 6) return "普通但真实的一天";
  if (n <= 8) return "不错的一天，值得记住";
  if (n <= 9) return "很棒的一天，状态在线";
  return "完美的一天！给自己鼓掌 👏";
}

export default function DayRating() {
  const { today, done , defs } = useHabits();
  const [log, setLog] = usePersisted<DayLog>(KEYS.daylog.key, {});
  const [notes, setNotes] = usePersisted<NoteLog>(KEYS.daynotes.key, {});
  const [noteDraft, setNoteDraft] = useState("");
  const [noteLevel, setNoteLevel] = useState<TodoLevel>(2);
  const [endOpen, setEndOpen] = useState(false);

  const entry = log[today] ?? { score: null, summary: "" };
  const ended = (entry.endedAt ?? 0) > 0;
  const todaysNotes = useMemo(
    () =>
      [...(notes[today] ?? [])].sort((a, b) =>
        a.level !== b.level ? a.level - b.level : a.createdAt - b.createdAt
      ),
    [notes, today]
  );

  const patch = (p: Partial<DayEntry>) =>
    setLog((prev) => {
      const cur = prev[today];
      return {
        ...prev,
        [today]: {
          score: cur?.score ?? null,
          summary: cur?.summary ?? "",
          ...p,
        },
      };
    });

  // 总结输入防抖：网页模式下 usePersisted 每次变更都同步全量写盘，逐键 patch
  // 等于每个按键 JSON.stringify 整个 DayLog。draft 为 null 表示「跟随已存值」，
  // 打字后暂存本地，400ms 防抖落盘；blur / 卸载 / pagehide 立即 flush，不丢字。
  // 打分等离散操作仍即时写。
  const [summaryDraft, setSummaryDraft] = useState<string | null>(null);
  const summaryTimer = useRef<number>(0);
  const patchRef = useRef(patch);
  patchRef.current = patch;
  const logRef = useRef(log);
  logRef.current = log;
  const todayRef = useRef(today);
  todayRef.current = today;
  const draftRef = useRef<string | null>(null);
  draftRef.current = summaryDraft;
  const savedRef = useRef(entry.summary);
  savedRef.current = entry.summary;

  // 常规落盘（blur / 防抖到期 / 结束这一天）：走 React 状态 + usePersisted
  const commitSummary = () => {
    window.clearTimeout(summaryTimer.current);
    const d = draftRef.current;
    if (d !== null && d !== savedRef.current) patchRef.current({ summary: d });
    setSummaryDraft(null);
  };
  const commitRef = useRef(commitSummary);
  commitRef.current = commitSummary;

  // 卸载 / pagehide 兜底：组件状态即将失效，直接写 kv（与 patch 同构）并
  // 立即触发文件 flush——Tauri 端不等 300ms 防抖，网页端 localStorage 本身同步
  const flushSummaryDirect = () => {
    window.clearTimeout(summaryTimer.current);
    const d = draftRef.current;
    if (d === null || d === savedRef.current) return;
    const t = todayRef.current;
    const cur = logRef.current[t];
    safeWrite(KEYS.daylog.key, JSON.stringify({
      ...logRef.current,
      [t]: { score: cur?.score ?? null, summary: d },
    }));
    void flushStore();
  };
  const flushRef = useRef(flushSummaryDirect);
  flushRef.current = flushSummaryDirect;

  useEffect(() => {
    const onPageHide = () => flushRef.current();
    const onVis = () => {
      if (document.visibilityState === "hidden") flushRef.current();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVis);
      flushRef.current(); // 路由离开 / 卸载时兜底落盘
    };
  }, []);

  const addNote = () => {
    const t = noteDraft.trim();
    if (!t) return;
    setNotes((prev) => ({
      ...prev,
      [today]: [
        ...(prev[today] ?? []),
        { id: uid(), text: t, level: noteLevel, createdAt: Date.now() },
      ],
    }));
    setNoteDraft("");
  };

  const cycleNote = (id: string) =>
    setNotes((prev) => ({
      ...prev,
      [today]: (prev[today] ?? []).map((n) =>
        n.id === id ? { ...n, level: nextLevel(n.level) } : n
      ),
    }));

  const removeNote = (id: string) =>
    setNotes((prev) => ({
      ...prev,
      [today]: (prev[today] ?? []).filter((n) => n.id !== id),
    }));

  // 最近 7 天评分
  const week = useMemo(
    () =>
      lastNDays(7, today).map((k) => ({
        key: k,
        label: "一二三四五六日"[keyToDate(k).getDay()],
        score: log[k]?.score ?? null,
        isToday: k === today,
      })),
    [log, today]
  );
  const rated = week.filter((w) => w.score !== null);
  const avg = rated.length
    ? (rated.reduce((a, w) => a + (w.score ?? 0), 0) / rated.length).toFixed(1)
    : null;

  const doneHabits = done
    .map((id) => defs.find((h) => h.id === id))
    .filter((h): h is Habit => !!h);

  return (
    <section id="debrief" className="relative mx-auto max-w-6xl px-6 py-28">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-fuchsia-950/25 blur-[140px]" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7 }}
        className="relative mb-12 flex flex-wrap items-end justify-between gap-8"
      >
        <div>
          <p className="mb-4 text-xs tracking-[0.4em] text-fuchsia-300/70 uppercase">
            Daily Debrief
          </p>
          <h2 className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
            给今天<span className="text-gradient animate-gradient">打个分</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          1-10 分，一句总结，再看一眼今天完成了什么。
          睡前两分钟，把这一天收好。
        </p>
      </motion.div>

      <div className="glass noise relative overflow-hidden rounded-[2rem] p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-fuchsia-500/12 blur-[80px]" />

        <div className="relative grid gap-12 lg:grid-cols-[1fr_15rem]">
          <AnimatePresence mode="wait" initial={false}>
            {ended ? (
              <motion.div
                key="summary"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col"
              >
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm text-white/70">今天的句点</p>
                  <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[10px] text-violet-200/80">
                    🌙 已收尾
                  </span>
                </div>

                <div
                  className="mb-9 flex items-baseline gap-4"
                  style={{
                    color:
                      entry.score !== null
                        ? scoreColor(entry.score)
                        : "rgba(255,255,255,0.3)",
                  }}
                >
                  <span className="font-display text-6xl font-black tabular-nums">
                    {entry.score ?? "—"}
                  </span>
                  <span className="text-sm">{scoreWord(entry.score)}</span>
                </div>

                <p className="mb-2 text-sm text-white/70">这一天</p>
                <p className="mb-9 min-h-[76px] rounded-2xl border border-white/8 bg-black/20 px-4 py-3.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-white/80">
                  {entry.summary || "（没有留下总结）"}
                </p>

                {todaysNotes.length > 0 && (
                  <div className="mb-9">
                    <p className="mb-3 text-sm text-white/70">
                      今日记事 · {todaysNotes.length} 条
                    </p>
                    <div className="space-y-2">
                      {todaysNotes.map((n) => {
                        const lv = levelOf(n.level);
                        return (
                          <div
                            key={n.id}
                            className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.03] px-3.5 py-2.5"
                          >
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-[#05050b] tabular-nums"
                              style={{ backgroundColor: lv.color }}
                            >
                              {n.level}
                            </span>
                            <p className="flex-1 text-sm break-words text-white/75">
                              {n.text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-4 text-sm text-white/70">
                    六件事 · 完成了{" "}
                    <span className="font-semibold text-white">
                      {doneHabits.length}/{defs.length}
                    </span>
                  </p>
                  {doneHabits.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5">
                      {doneHabits.map((h) => (
                        <span
                          key={h.id}
                          className="flex items-center gap-2 rounded-full px-3.5 py-2 text-xs"
                          style={{
                            color: h.glow,
                            backgroundColor: `${h.glow}14`,
                            boxShadow: `inset 0 0 0 1px ${h.glow}33`,
                          }}
                        >
                          <span>{h.icon}</span>
                          {h.title.split(" · ")[0]}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center text-xs text-white/30">
                      这一天没有打卡记录
                    </p>
                  )}
                </div>

                <button
                  onClick={() => patch({ endedAt: null })}
                  className="mt-8 self-start rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-white/45 transition-all duration-300 hover:border-cyan-300/35 hover:bg-white/[0.06] hover:text-white"
                >
                  ✎ 重新编辑
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="edit"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col"
              >
            {/* 左：打分 + 总结 + 今日清单 */}
            <div>
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <p className="text-sm text-white/70">今天几分？</p>
              <p
                className="text-xs transition-colors duration-500"
                style={{
                  color: entry.score !== null ? scoreColor(entry.score) : "rgba(255,255,255,0.3)",
                }}
              >
                {scoreWord(entry.score)}
              </p>
            </div>
            <div className="mb-10 flex flex-wrap gap-2.5">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                const active = entry.score === n;
                const c = scoreColor(n);
                return (
                  <button
                    key={n}
                    onClick={() => patch({ score: active ? null : n })}
                    aria-label={`${n} 分`}
                    aria-pressed={active}
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-all duration-300 ${
                      active
                        ? "text-[#05050b]"
                        : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/80"
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: c,
                            boxShadow: `0 0 18px ${c}88`,
                            transform: "scale(1.12)",
                          }
                        : undefined
                    }
                  >
                    {n}
                  </button>
                );
              })}
            </div>

            <label className="mb-10 block">
              <span className="text-sm text-white/70">总结这一天</span>
              <span className="ml-3 text-[10px] text-white/25">自动保存</span>
              <textarea
                value={summaryDraft ?? entry.summary}
                onChange={(e) => {
                  const v = e.target.value;
                  setSummaryDraft(v);
                  window.clearTimeout(summaryTimer.current);
                  summaryTimer.current = window.setTimeout(() => {
                    patchRef.current({ summary: v });
                    setSummaryDraft(null);
                  }, 400);
                }}
                onBlur={commitSummary}
                rows={3}
                placeholder="用一两句话，记住今天——开心的、遗憾的、明天想做的…"
                className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-black/25 px-4 py-3.5 text-sm leading-relaxed text-white/85 placeholder:text-white/25 focus:border-fuchsia-400/50 focus:outline-none"
              />
            </label>

            {/* 今日记事：六件事之外做的事，带 1-4 重要级 */}
            <div className="mb-10">
              <p className="mb-2 text-sm text-white/70">
                今日记事
                <span className="ml-3 text-[10px] text-white/25">
                  六件事之外完成的事 · 1 级最重要
                </span>
              </p>
              <div className="mb-3 flex gap-3">
                <input
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addNote()}
                  placeholder="还做了什么？"
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-black/25 px-3.5 text-sm text-white/85 placeholder:text-white/25 focus:border-cyan-300/50 focus:outline-none"
                />
                <button
                  onClick={addNote}
                  disabled={!noteDraft.trim()}
                  className="h-10 shrink-0 rounded-xl bg-white/10 px-4 text-xs font-medium text-white/80 transition-all hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  记下
                </button>
              </div>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[11px] text-white/35">重要级</span>
                {LEVELS.map((l) => {
                  const active = noteLevel === l.n;
                  return (
                    <button
                      key={l.n}
                      onClick={() => setNoteLevel(l.n)}
                      aria-label={`${l.label} · ${l.hint}`}
                      aria-pressed={active}
                      title={`${l.label} · ${l.hint}`}
                      className={`flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] transition-all duration-300 ${
                        active ? "text-[#05050b]" : "text-white/40 hover:text-white/75"
                      }`}
                      style={
                        active
                          ? { backgroundColor: l.color, boxShadow: `0 0 10px ${l.color}55` }
                          : { backgroundColor: "rgba(255,255,255,0.05)" }
                      }
                    >
                      <span>{l.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {todaysNotes.map((n) => {
                    const lv = levelOf(n.level);
                    return (
                      <motion.div
                        key={n.id}
                        layout
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 32, transition: { duration: 0.25 } }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className="group flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.03] px-3.5 py-2.5"
                      >
                        <button
                          onClick={() => cycleNote(n.id)}
                          aria-label={`当前 ${lv.label} · ${lv.hint}，点击调整`}
                          title={`${lv.label} · ${lv.hint}（点击调整）`}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-[#05050b] tabular-nums"
                          style={{ backgroundColor: lv.color, boxShadow: `0 0 8px ${lv.color}44` }}
                        >
                          {n.level}
                        </button>
                        <p className="flex-1 text-sm break-words text-white/75">{n.text}</p>
                        <button
                          onClick={() => removeNote(n.id)}
                          aria-label="删除这条记事"
                          className="shrink-0 text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
                        >
                          ✕
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {todaysNotes.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-center text-xs text-white/25">
                    除了六件事，今天还做了什么？记在这里。
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="mb-4 text-sm text-white/70">
                六件事 · 完成了{" "}
                <span className="font-semibold text-white">
                  {doneHabits.length}/{defs.length}
                </span>
              </p>
              {doneHabits.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {doneHabits.map((h) => (
                    <motion.span
                      key={h.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-2 rounded-full px-3.5 py-2 text-xs"
                      style={{
                        color: h.glow,
                        backgroundColor: `${h.glow}14`,
                        boxShadow: `inset 0 0 0 1px ${h.glow}33`,
                      }}
                    >
                      <span>{h.icon}</span>
                      {h.title.split(" · ")[0]}
                    </motion.span>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center text-xs text-white/30">
                  今天还没有完成记录——去上面勾掉第一件事吧。
                </p>
              )}
            </div>

            {/* 结束这一天：打完分后出现；点击后本区块转入只读总结 */}
            <AnimatePresence>
              {entry.score !== null && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  onClick={() => {
                    commitSummary(); // 先落盘总结，避免最后几字还没防抖完就转只读
                    patch({ endedAt: Date.now() });
                    setEndOpen(true);
                  }}
                  className="mt-5 self-start rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-white/45 transition-all duration-300 hover:border-amber-200/35 hover:bg-white/[0.06] hover:text-amber-100"
                >
                  🌙 结束这一天
                </motion.button>
              )}
            </AnimatePresence>
          </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 右：近 7 天评分曲线 */}
          <div className="flex flex-col">
            <p className="mb-1 text-xs tracking-[0.25em] text-white/35 uppercase">
              Last 7 Days
            </p>
            <div className="mb-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-white tabular-nums">
                {avg ?? "—"}
              </span>
              <span className="text-xs text-white/40">本周平均</span>
            </div>

            <div className="mt-4 flex flex-1 items-end gap-2">
              {week.map((d, i) => (
                <div key={d.key} className="flex flex-1 flex-col items-center gap-2">
                  <motion.div
                    initial={{ height: 3 }}
                    whileInView={{ height: `${d.score ? d.score * 9 + 6 : 4}px` }}
                    viewport={{ once: true }}
                    transition={{
                      duration: 0.6,
                      delay: i * 0.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    title={d.score !== null ? `${d.score} 分` : "未打分"}
                    className="w-full rounded-full"
                    style={
                      d.score !== null
                        ? {
                            backgroundColor: scoreColor(d.score),
                            boxShadow: d.isToday
                              ? `0 0 12px ${scoreColor(d.score)}88`
                              : undefined,
                            opacity: d.isToday ? 1 : 0.75,
                          }
                        : { backgroundColor: "rgba(255,255,255,0.07)" }
                    }
                  />
                  <span
                    className={`text-[10px] ${
                      d.isToday ? "text-white/80" : "text-white/30"
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] leading-relaxed text-white/30">
              每天的分数只属于那一天，评分不断更，曲线会记住你的状态起伏。
            </p>
          </div>
        </div>
      </div>

      <EndDayOverlay
        open={endOpen}
        onClose={() => setEndOpen(false)}
        score={log[today]?.score ?? null}
        notesCount={(notes[today] ?? []).length}
      />
    </section>
  );
}
