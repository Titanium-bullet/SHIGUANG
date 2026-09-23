import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { daysBetween, useLab, type Todo } from "../../lib/lab";
import { todayKey, useHabits, type Habit } from "../../lib/habits";
import { keyToDate } from "../../lib/time";
import { KEYS } from "../../lib/keys";
import { useToday } from "../../hooks/useToday";
import { levelOf } from "../../lib/levels";
import { uid, usePersisted } from "../../lib/storage";
import { toast } from "../../lib/toast";

type EventKind = "plan" | "deadline" | "memo";

export type CalEvent = {
  id: string;
  text: string;
  kind: EventKind;
  createdAt: number;
};

const KINDS: { key: EventKind; label: string; color: string; icon: string }[] = [
  { key: "plan", label: "计划", color: "#22d3ee", icon: "○" },
  { key: "deadline", label: "截止", color: "#fb7185", icon: "⚑" },
  { key: "memo", label: "备忘", color: "#a78bfa", icon: "✎" },
];

const kindOf = (k: EventKind) => KINDS.find((x) => x.key === k)!;

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const WEEKDAY_FULL = ["日", "一", "二", "三", "四", "五", "六"];

type Cell = {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  date: Date;
};

function monthGrid(year: number, month: number, todayK: string): Cell[] {
  const cells: Cell[] = [];
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // 周一=0

  for (let i = lead; i > 0; i--) {
    const d = new Date(year, month, 1 - i);
    cells.push(mk(d, false, todayK));
  }
  const days = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= days; d++) {
    cells.push(mk(new Date(year, month, d), true, todayK));
  }
  let next = 1;
  while (cells.length % 7 !== 0) {
    cells.push(mk(new Date(year, month + 1, next++), false, todayK));
  }
  return cells;
}

function mk(date: Date, inMonth: boolean, todayK: string): Cell {
  const key = todayKey(date);
  return { key, day: date.getDate(), inMonth, isToday: key === todayK, date };
}

/** 到期待办行：可直接勾选完成，重复任务勾掉后自动生成下一次 */
function DueTodoRow({
  todo,
  onToggle,
  overdue = false,
}: {
  todo: Todo;
  onToggle: (t: Todo) => void;
  overdue?: boolean;
}) {
  const lv = levelOf(todo.level);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
        overdue ? "border-rose-300/20 bg-rose-400/[0.05]" : "border-white/6 bg-white/[0.03]"
      }`}
    >
      <button
        onClick={() => onToggle(todo)}
        aria-label="标记为完成"
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-white/20 text-transparent transition-all duration-300 hover:border-cyan-300/70"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-2.5 w-2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </button>
      <span
        title={lv.label}
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: lv.color, boxShadow: `0 0 5px ${lv.color}66` }}
      />
      <p
        className={`flex-1 text-xs leading-relaxed break-words ${
          overdue ? "text-rose-200/85" : "text-white/75"
        }`}
      >
        {todo.text}
      </p>
      {todo.repeat && (
        <span className="shrink-0 text-[10px] text-violet-200/60" title="重复任务，完成后自动生成下一次">
          ↻
        </span>
      )}
    </motion.div>
  );
}

export default function CalendarBoard() {
  const { log , defs } = useHabits();
  const { todos, toggleTodo } = useLab();
  const [events, setEvents] = usePersisted<Record<string, CalEvent[]>>(
    KEYS.cal.key,
    {}
  );

  const today = useToday();
  const now = keyToDate(today);
  const [view, setView] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selectedKey, setSelectedKey] = useState(today);
  const [draft, setDraft] = useState("");
  const [kind, setKind] = useState<EventKind>("plan");

  // 依赖 today：跨零点后"今天"高亮滚动到新的一天
  const cells = useMemo(() => monthGrid(view.y, view.m, today), [view, today]);
  const monthEventCount = useMemo(
    () =>
      cells
        .filter((c) => c.inMonth)
        .reduce((a, c) => a + (events[c.key]?.length ?? 0), 0),
    [cells, events]
  );

  // 未完成待办按截止日分桶：月历色点 + 当日到期列表共用
  const openTodosByKey = useMemo(() => {
    const m: Record<string, Todo[]> = {};
    for (const t of todos) {
      if (t.done || !t.dueAt) continue;
      (m[t.dueAt] ??= []).push(t);
    }
    return m;
  }, [todos]);
  const monthDueCount = useMemo(
    () =>
      cells
        .filter((c) => c.inMonth)
        .reduce((a, c) => a + (openTodosByKey[c.key]?.length ?? 0), 0),
    [cells, openTodosByKey]
  );

  // 选中日直接从 selectedKey 派生（不依赖视图 cells）：翻月后详情面板仍显示已选日，
  // 显示与 addEvent/removeEvent 的写入目标永远一致，不会出现"看着今天、写进昨天"
  const selected = useMemo(() => {
    const date = keyToDate(selectedKey);
    return {
      key: selectedKey,
      day: date.getDate(),
      date,
      isToday: selectedKey === today,
    };
  }, [selectedKey, today]);
  const selectedEvents = events[selectedKey] ?? [];
  const selectedDone = (log[selectedKey] ?? [])
    .map((id) => defs.find((h) => h.id === id))
    .filter((h): h is Habit => !!h);

  // OmniFocus Forecast 式：今天栏把逾期项置顶；另有这天开始的任务
  const selectedOverdue = selected.isToday
    ? todos.filter((t) => !t.done && t.dueAt && daysBetween(today, t.dueAt) < 0)
    : [];
  const selectedDue = openTodosByKey[selectedKey] ?? [];
  const selectedStarts = todos.filter(
    (t) => !t.done && t.startAt === selectedKey && t.dueAt !== selectedKey
  );

  const onToggleTodo = (t: Todo) => {
    if (!t.done && t.repeat) toast("已安排下一次 ↻");
    toggleTodo(t.id);
  };

  const goMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const backToToday = () => {
    const d = keyToDate(today);
    setView({ y: d.getFullYear(), m: d.getMonth() });
    setSelectedKey(today);
  };

  const addEvent = () => {
    const t = draft.trim();
    if (!t) return;
    setEvents((prev) => ({
      ...prev,
      [selectedKey]: [
        ...(prev[selectedKey] ?? []),
        { id: uid(), text: t, kind, createdAt: Date.now() },
      ],
    }));
    setDraft("");
  };

  const removeEvent = (id: string) =>
    setEvents((prev) => ({
      ...prev,
      [selectedKey]: (prev[selectedKey] ?? []).filter((e) => e.id !== id),
    }));

  return (
    <section id="calendar" className="relative mx-auto max-w-6xl px-6 py-24">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <p className="mb-4 text-xs tracking-[0.4em] text-violet-300/70 uppercase">
            Calendar
          </p>
          <h2 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
            计划与<span className="text-gradient animate-gradient">足迹</span>
          </h2>
        </motion.div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          一页月历看清每天的打卡足迹；点开任意一天，写下计划、截止日期和备忘——
          过去是记录，未来是目标。
        </p>
      </div>

      <div className="glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/12 blur-[80px]" />

        {/* 月份导航 */}
        <div className="relative mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => goMonth(-1)}
              aria-label="上一个月"
              className="glass flex h-9 w-9 items-center justify-center rounded-xl text-white/60 transition-all hover:border-white/30 hover:text-white"
            >
              ‹
            </button>
            <h3 className="font-display w-36 text-center text-2xl font-bold text-white tabular-nums">
              {view.y} 年 {view.m + 1} 月
            </h3>
            <button
              onClick={() => goMonth(1)}
              aria-label="下一个月"
              className="glass flex h-9 w-9 items-center justify-center rounded-xl text-white/60 transition-all hover:border-white/30 hover:text-white"
            >
              ›
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs text-white/40">
            <span>
              本月 {monthEventCount} 条日程
              {monthDueCount > 0 ? ` · ${monthDueCount} 件到期` : ""}
            </span>
            <button
              onClick={backToToday}
              className="rounded-full bg-white/5 px-3 py-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              回到今天
            </button>
          </div>
        </div>

        <div className="relative grid gap-6 lg:grid-cols-[1fr_18rem]">
          {/* 日历网格 */}
          <div>
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] tracking-widest text-white/30">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((c) => {
                const done = log[c.key]?.length ?? 0;
                const evts = events[c.key] ?? [];
                const tds = openTodosByKey[c.key] ?? [];
                // 日程色点 + 到期待办色点（取重要级颜色）合并展示
                const dots = [
                  ...evts.map((e) => ({
                    id: `e-${e.id}`,
                    text: e.text,
                    color: kindOf(e.kind).color,
                  })),
                  ...tds.map((t) => ({
                    id: `t-${t.id}`,
                    text: `☑ ${t.text}`,
                    color: levelOf(t.level).color,
                  })),
                ];
                const isSelected = c.key === selectedKey;
                return (
                  <button
                    key={c.key}
                    onClick={() => setSelectedKey(c.key)}
                    aria-label={`${c.date.getMonth() + 1}月${c.day}日`}
                    className={`relative flex h-20 flex-col rounded-xl border p-1.5 text-left transition-all duration-200 sm:h-24 ${
                      isSelected
                        ? "border-cyan-300/50 bg-cyan-300/[0.06]"
                        : c.inMonth
                          ? "border-white/6 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]"
                          : "border-transparent opacity-30 hover:opacity-60"
                    }`}
                  >
                    <span
                      className={`text-xs tabular-nums ${
                        c.isToday
                          ? "flex h-5 w-5 items-center justify-center rounded-full bg-cyan-300 font-semibold text-black"
                          : c.inMonth
                            ? "text-white/70"
                            : "text-white/40"
                      }`}
                    >
                      {c.day}
                    </span>

                    {/* 打卡足迹条 */}
                    {done > 0 && (
                      <div className="mt-1 h-[3px] w-full overflow-hidden rounded-full bg-white/8">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300"
                          style={{ width: `${(done / defs.length) * 100}%` }}
                        />
                      </div>
                    )}

                    {/* 日程与到期待办的色点 */}
                    <div className="mt-auto flex flex-wrap gap-1 px-0.5">
                      {dots.slice(0, 3).map((d) => (
                        <span
                          key={d.id}
                          title={d.text}
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: d.color,
                            boxShadow: `0 0 5px ${d.color}88`,
                          }}
                        />
                      ))}
                      {dots.length > 3 && (
                        <span className="text-[8px] leading-none text-white/35">
                          +{dots.length - 3}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 选中日的详情 */}
          <div className="flex flex-col rounded-2xl border border-white/8 bg-black/20 p-5">
            <p className="text-[11px] tracking-[0.25em] text-white/35 uppercase">
              Day
            </p>
            <h4 className="mt-2 mb-1 text-lg font-semibold text-white">
              {selected.date.getMonth() + 1} 月 {selected.day} 日
              <span className="ml-2 text-xs font-normal text-white/40">
                星期{WEEKDAY_FULL[selected.date.getDay()]}
                {selected.isToday && (
                  <span className="ml-1 text-cyan-300">· 今天</span>
                )}
              </span>
            </h4>

            {/* 当日打卡 */}
            <div className="mt-4">
              <p className="text-xs text-white/45">
                打卡 {selectedDone.length}/{defs.length}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedDone.length > 0 ? (
                  selectedDone.map((h) => (
                    <span
                      key={h.id}
                      className="rounded-full px-2 py-0.5 text-[10px]"
                      style={{
                        color: h.glow,
                        backgroundColor: `${h.glow}14`,
                        boxShadow: `inset 0 0 0 1px ${h.glow}33`,
                      }}
                    >
                      {h.icon} {h.title.split(" · ")[0]}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-white/25">这一天没有打卡记录</span>
                )}
              </div>
            </div>

            {/* 日程列表 */}
            <div className="mt-5 flex-1">
              <p className="mb-2 text-xs text-white/45">
                日程 · {selectedEvents.length}
              </p>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {selectedEvents.map((e) => {
                    const k = kindOf(e.kind);
                    return (
                      <motion.div
                        key={e.id}
                        layout
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                        className="group flex items-start gap-2 rounded-xl border border-white/6 bg-white/[0.03] px-3 py-2"
                      >
                        <span
                          className="mt-0.5 text-[11px]"
                          style={{ color: k.color }}
                        >
                          {k.icon}
                        </span>
                        <p className="flex-1 text-xs leading-relaxed break-words text-white/75">
                          {e.text}
                        </p>
                        <button
                          onClick={() => removeEvent(e.id)}
                          aria-label="删除这条日程"
                          className="text-[10px] text-white/20 transition-colors group-hover:text-white/50 hover:text-rose-300!"
                        >
                          ✕
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {selectedEvents.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-center text-[11px] text-white/25">
                    还没有日程
                  </p>
                )}
              </div>
            </div>

            {/* 到期待办（与实验室待办打通，可直接勾选） */}
            <div className="mt-5 flex-1">
              <p className="mb-2 text-xs text-white/45">
                到期待办 · {selectedDue.length + selectedOverdue.length}
              </p>
              <div className="space-y-2">
                {selectedOverdue.length > 0 && (
                  <p className="text-[10px] text-rose-300/80">逾期 · 截至今天</p>
                )}
                <AnimatePresence initial={false}>
                  {[...selectedOverdue, ...selectedDue].map((t) => (
                    <DueTodoRow
                      key={t.id}
                      todo={t}
                      onToggle={onToggleTodo}
                      overdue={selectedOverdue.includes(t)}
                    />
                  ))}
                </AnimatePresence>
                {selectedStarts.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-2 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2"
                  >
                    <span className="text-[11px] text-cyan-300/60">→</span>
                    <p className="flex-1 text-xs leading-relaxed break-words text-white/55">
                      {t.text}
                    </p>
                    <span className="shrink-0 text-[10px] text-white/30">这天开始</span>
                  </div>
                ))}
                {selectedDue.length +
                  selectedOverdue.length +
                  selectedStarts.length ===
                  0 && (
                  <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-center text-[11px] text-white/25">
                    这一天没有到期待办
                  </p>
                )}
              </div>
            </div>

            {/* 添加日程 */}
            <div className="mt-4 border-t border-white/8 pt-4">
              <div className="mb-2 flex gap-1.5">
                {KINDS.map((k) => {
                  const active = kind === k.key;
                  return (
                    <button
                      key={k.key}
                      onClick={() => setKind(k.key)}
                      aria-label={k.label}
                      aria-pressed={active}
                      className={`flex h-6 items-center gap-1 rounded-full px-2.5 text-[10px] transition-all ${
                        active ? "text-[#05050b]" : "text-white/40 hover:text-white/70"
                      }`}
                      style={
                        active
                          ? { backgroundColor: k.color }
                          : { backgroundColor: "rgba(255,255,255,0.05)" }
                      }
                    >
                      <span>{k.icon}</span>
                      {k.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addEvent()}
                  placeholder={`在 ${selected.date.getMonth() + 1}.${selected.day} 安排…`}
                  className="h-9 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-white/85 placeholder:text-white/25 focus:border-cyan-300/50 focus:outline-none"
                />
                <button
                  onClick={addEvent}
                  disabled={!draft.trim()}
                  className="h-9 shrink-0 rounded-xl bg-white/10 px-3.5 text-xs font-medium text-white/80 transition-all hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  添加
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
