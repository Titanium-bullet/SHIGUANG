import { AnimatePresence, motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import {
  daysBetween,
  useLab,
  type Todo,
  type TodoLevel,
  type TodoRepeat,
} from "../../lib/lab";
import { todayKey } from "../../lib/habits";
import { addDays } from "../../lib/time";
import { LEVELS, levelOf } from "../../lib/levels";
import { toast } from "../../lib/toast";
import { formatDateKey, relTime } from "../../lib/time";

type Filter = "all" | "open" | "done";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "open", label: "进行中" },
  { key: "done", label: "已完成" },
];

const WEEKDAY_NAMES = ["日", "一", "二", "三", "四", "五", "六"];

const REPEATS: { key: TodoRepeat["unit"] | "none"; label: string }[] = [
  { key: "none", label: "不重复" },
  { key: "day", label: "每天" },
  { key: "week", label: "每周" },
  { key: "month", label: "每月" },
];

const dateCls =
  "h-7 rounded-full border border-white/10 bg-black/25 px-2 text-[11px] text-white/70 [color-scheme:dark] focus:border-cyan-300/50 focus:outline-none";

function Chip({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`flex h-7 items-center rounded-full px-2.5 text-[11px] transition-all duration-300 ${
        active
          ? "bg-cyan-300/90 text-[#05050b]"
          : "bg-white/5 text-white/40 hover:text-white/75"
      }`}
    >
      {children}
    </button>
  );
}

/** 到期徽章：逾期红 / 今天青 / 明天或 M月D日 灰 */
function dueBadge(t: Todo, todayK: string) {
  if (!t.dueAt) return null;
  const d = daysBetween(todayK, t.dueAt);
  if (d < 0) return { text: `逾期${-d}天`, cls: "bg-rose-400/10 text-rose-300" };
  if (d === 0) return { text: "今天", cls: "bg-cyan-400/15 text-cyan-200" };
  if (d === 1) return { text: "明天", cls: "bg-white/5 text-white/50" };
  return { text: formatDateKey(t.dueAt), cls: "bg-white/5 text-white/50" };
}

function repeatLabel(r: TodoRepeat): string {
  if (r.unit === "day") return "每天";
  if (r.unit === "month") return "每月";
  const wd = r.weekdays?.length
    ? [...r.weekdays].sort().map((n) => WEEKDAY_NAMES[n]).join("·")
    : "";
  return wd ? `每周${wd}` : "每周";
}

/** 未完成任务的排序档位：逾期 → 今天 → 未来有截止 → 无截止 */
function dueRank(t: Todo, todayK: string): number {
  if (!t.dueAt) return 3;
  const d = daysBetween(todayK, t.dueAt);
  return d < 0 ? 0 : d === 0 ? 1 : 2;
}

export default function TodosPanel({ embedded = false }: { embedded?: boolean }) {
  const { todos, addTodo, toggleTodo, cycleTodoLevel, removeTodo } = useLab();
  const [draft, setDraft] = useState("");
  const [level, setLevel] = useState<TodoLevel>(2);
  const [filter, setFilter] = useState<Filter>("all");
  const [dueKey, setDueKey] = useState<string | null>(null);
  const [startKey, setStartKey] = useState<string | null>(null);
  const [showStart, setShowStart] = useState(false);
  const [repeat, setRepeat] = useState<TodoRepeat | null>(null);
  const todayK = todayKey();

  const open = todos.filter((t) => !t.done);
  const urgent = open.filter((t) => t.level === 1).length;
  const overdueN = open.filter((t) => t.dueAt && daysBetween(todayK, t.dueAt) < 0).length;
  const dueTodayN = open.filter((t) => t.dueAt && daysBetween(todayK, t.dueAt) === 0).length;

  // 等级升序（1 最上）→ 创建时间升序；已完成的垫底
  const shown = todos
    .filter((t) => (filter === "all" ? true : filter === "open" ? !t.done : t.done))
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (!a.done) {
        const ra = dueRank(a, todayK);
        const rb = dueRank(b, todayK);
        if (ra !== rb) return ra - rb;
        if (ra === 2 && a.dueAt !== b.dueAt) return a.dueAt! < b.dueAt! ? -1 : 1;
        if (a.level !== b.level) return a.level - b.level;
      }
      return a.createdAt - b.createdAt;
    });

  const quickKey = (n: number) => addDays(todayK, n);
  const nextMonday = () => {
    const d = new Date();
    const add = ((8 - d.getDay()) % 7) || 7; // 今天是周一则顺延一周
    return todayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + add));
  };
  const quickDues = [
    { label: "今天", key: quickKey(0) },
    { label: "明天", key: quickKey(1) },
    { label: "下周一", key: nextMonday() },
  ];

  const setRepeatUnit = (unit: TodoRepeat["unit"] | "none") =>
    setRepeat(
      unit === "none"
        ? null
        : {
            unit,
            ...(repeat?.weekdays?.length ? { weekdays: repeat.weekdays } : null),
          }
    );

  const toggleWeekday = (n: number) =>
    setRepeat((r) =>
      r && r.unit === "week"
        ? {
            ...r,
            weekdays: r.weekdays?.includes(n)
              ? r.weekdays.filter((x) => x !== n)
              : [...(r.weekdays ?? []), n],
          }
        : r
    );

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    // 选了重复但没选截止日：默认今天到期，保证下一次有推算基准
    const due = dueKey ?? (repeat ? todayK : null);
    addTodo(t, level, {
      dueAt: due ?? undefined,
      startAt: startKey ?? undefined,
      repeat: repeat ?? undefined,
    });
    setDraft("");
  };

  const onToggle = (t: Todo) => {
    if (!t.done && t.repeat) toast("已安排下一次 ↻");
    toggleTodo(t.id);
  };

  const subtitle =
    todos.length === 0
      ? "给自己安排一件事"
      : open.length === 0
        ? "全部完成，干得漂亮 🏆"
        : [
            `还有 ${open.length} 件在进行`,
            ...(overdueN > 0 ? [`${overdueN} 件已逾期`] : []),
            ...(dueTodayN > 0 ? [`${dueTodayN} 件今天到期`] : []),
            ...(urgent > 0 ? [`${urgent} 件要紧`] : []),
          ].join("，其中 ");

  return (
    <div
      className={
        embedded
          ? "relative flex flex-col"
          : "glass noise relative flex h-full flex-col overflow-hidden rounded-[2rem] p-6 sm:p-8"
      }
    >
      <div className="pointer-events-none absolute -left-20 -top-20 h-52 w-52 rounded-full bg-cyan-400/15 blur-[70px]" />

      <div className="relative mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/30 to-sky-500/10 text-lg">
            ◍
          </span>
          <div>
            <h3 className="text-lg font-semibold text-white">待办事项</h3>
            <p className="mt-0.5 text-xs text-white/40">{subtitle}</p>
          </div>
        </div>
        <div className="flex rounded-full bg-white/5 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`relative rounded-full px-3 py-1 text-[11px] transition-colors ${
                filter === f.key ? "text-white" : "text-white/40 hover:text-white/70"
              }`}
            >
              {filter === f.key && (
                <motion.span
                  layoutId="todo-filter"
                  className="absolute inset-0 rounded-full bg-white/12"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative">{f.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative mb-5 flex gap-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="要做什么？"
          className="h-11 flex-1 rounded-2xl border border-white/10 bg-black/25 px-4 text-sm text-white/85 placeholder:text-white/25 focus:border-cyan-300/50 focus:outline-none"
        />
        <button
          onClick={add}
          disabled={!draft.trim()}
          className="h-11 shrink-0 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 text-sm font-medium text-black transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
        >
          添加
        </button>
      </div>

      {/* 新待办的设置：重要级 / 截止 / 重复 / 开始 */}
      <div className="relative mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/35">重要级</span>
          {LEVELS.map((l) => {
            const active = level === l.n;
            return (
              <button
                key={l.n}
                onClick={() => setLevel(l.n)}
                aria-label={`${l.label} · ${l.hint}`}
                aria-pressed={active}
                title={`${l.label} · ${l.hint}`}
                className={`flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] transition-all duration-300 ${
                  active ? "text-[#05050b]" : "text-white/40 hover:text-white/75"
                }`}
                style={
                  active
                    ? { backgroundColor: l.color, boxShadow: `0 0 12px ${l.color}66` }
                    : { backgroundColor: "rgba(255,255,255,0.05)" }
                }
              >
                <span>{l.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/35">截止</span>
          {quickDues.map((q) => (
            <Chip
              key={q.label}
              active={dueKey === q.key}
              onClick={() => setDueKey(dueKey === q.key ? null : q.key)}
              title={`截止：${q.label}`}
            >
              {q.label}
            </Chip>
          ))}
          <input
            type="date"
            value={dueKey ?? ""}
            onChange={(e) => setDueKey(e.target.value || null)}
            aria-label="自定义截止日期"
            className={dateCls}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/35">重复</span>
          {REPEATS.map((r) => (
            <Chip
              key={r.key}
              active={r.key === "none" ? !repeat : repeat?.unit === r.key}
              onClick={() => setRepeatUnit(r.key)}
              title={r.key === "none" ? "不重复" : `完成后自动生成${r.label === "每天" ? "明天" : "下一次"}`}
            >
              {r.label}
            </Chip>
          ))}
        </div>

        {repeat?.unit === "week" && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-white/35">每周</span>
            {WEEKDAY_NAMES.map((name, n) => {
              const active = repeat.weekdays?.includes(n) ?? false;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => toggleWeekday(n)}
                  aria-label={`每周${name}`}
                  aria-pressed={active}
                  className={`h-6 w-6 rounded-full text-[10px] transition-all duration-300 ${
                    active
                      ? "bg-violet-400/90 text-[#05050b]"
                      : "bg-white/5 text-white/40 hover:text-white/75"
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          {showStart || startKey ? (
            <>
              <span className="text-[11px] text-white/35">开始</span>
              <input
                type="date"
                value={startKey ?? ""}
                onChange={(e) => setStartKey(e.target.value || null)}
                aria-label="开始日期"
                className={dateCls}
              />
              <button
                type="button"
                onClick={() => {
                  setStartKey(null);
                  setShowStart(false);
                }}
                aria-label="清除开始日期"
                className="text-xs text-white/25 transition-colors hover:text-rose-300"
              >
                ✕
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowStart(true)}
              className="text-[11px] text-white/35 transition-colors hover:text-white/70"
            >
              ＋ 开始日期
            </button>
          )}
        </div>
      </div>

      <div className="relative -mr-2 max-h-80 flex-1 space-y-2.5 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {shown.map((todo) => {
            const lv = levelOf(todo.level);
            const badge = dueBadge(todo, todayK);
            const notStarted =
              !todo.done && !!todo.startAt && todo.startAt > todayK;
            return (
              <motion.div
                key={todo.id}
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className={`group flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 ${
                  notStarted ? "opacity-60" : ""
                }`}
              >
                <button
                  onClick={() => onToggle(todo)}
                  aria-label={todo.done ? "标记为未完成" : "标记为完成"}
                  aria-pressed={todo.done}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                    todo.done
                      ? "border-emerald-400 bg-emerald-400 text-black"
                      : "border-white/20 text-transparent hover:border-cyan-300/70"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </button>

                {/* 等级徽标：点击循环 1→2→3→4 */}
                <button
                  onClick={() => cycleTodoLevel(todo.id)}
                  aria-label={`当前 ${lv.label} · ${lv.hint}，点击调整`}
                  title={`${lv.label} · ${lv.hint}（点击调整）`}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold tabular-nums transition-all duration-300 ${
                    todo.done ? "opacity-30" : ""
                  }`}
                  style={{
                    color: "#05050b",
                    backgroundColor: lv.color,
                    boxShadow: `0 0 8px ${lv.color}44`,
                  }}
                >
                  {todo.level}
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm transition-all duration-300 ${
                      todo.done
                        ? "text-white/30 line-through decoration-white/20"
                        : notStarted
                          ? "text-white/45"
                          : "text-white/85"
                    }`}
                  >
                    {todo.text}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="text-white/25">{relTime(todo.createdAt)}</span>
                    {!todo.done && badge && (
                      <span className={`rounded-full px-1.5 py-px ${badge.cls}`}>
                        {badge.text}
                      </span>
                    )}
                    {!todo.done && todo.repeat && (
                      <span className="rounded-full bg-violet-400/10 px-1.5 py-px text-violet-200/70">
                        ↻ {repeatLabel(todo.repeat)}
                      </span>
                    )}
                    {!todo.done && notStarted && (
                      <span className="rounded-full bg-white/5 px-1.5 py-px text-white/40">
                        {formatDateKey(todo.startAt!)} 开始
                      </span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => removeTodo(todo.id)}
                  aria-label="删除这条待办"
                  className="shrink-0 text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
                >
                  ✕
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {shown.length === 0 && (
          <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 text-center">
            <span className="text-xl opacity-30">◍</span>
            <p className="text-xs text-white/30">
              {todos.length === 0 ? "没有待办。想做什么，从一条开始。" : "这个筛选下没有事项。"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
