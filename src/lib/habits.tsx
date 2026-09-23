import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePersisted } from "./storage";

export type Habit = {
  id: string;
  title: string;
  desc: string;
  icon: string;
  tint: string;
  why: string;
  glow: string;
};

/** Plus 客制化：可覆盖的字段 */
export type HabitOverride = Partial<Pick<Habit, "title" | "desc" | "why">>;

export const HABITS: Habit[] = [
  {
    id: "deepwork",
    title: "深度工作 · 3h",
    desc: "一段完全不被打扰的时间，用来啃最难的那块骨头。手机静音，标签页只留一个。",
    icon: "✦",
    tint: "from-violet-500/25 to-fuchsia-500/10",
    glow: "#a78bfa",
    why: "每天保护下来的 3 小时，是一个月后你和别人的差距。",
  },
  {
    id: "move",
    title: "身体动起来 · 40min",
    desc: "跑步、举铁、游泳、跳绳，任选一个。让心跳上到 130，出汗为止。",
    icon: "◍",
    tint: "from-cyan-400/25 to-sky-500/10",
    glow: "#22d3ee",
    why: "精力是所有产出的底层燃料，它是复利最高的投资。",
  },
  {
    id: "read",
    title: "读 20 页书",
    desc: "纸书或电子书都行，但不是推文、不是短视频。读完随手记一句话。",
    icon: "◈",
    tint: "from-pink-400/25 to-rose-500/10",
    glow: "#f472b6",
    why: "一年 7300 页，差不多是 15 本书带来的认知升级。",
  },
  {
    id: "write",
    title: "写 200 字复盘",
    desc: "今天哪里做得好、哪里可以更好、明天第一件事做什么。三句话也行。",
    icon: "⌁",
    tint: "from-emerald-400/25 to-teal-500/10",
    glow: "#34d399",
    why: "没被记录的经验不会变成能力，只会变成模糊的感觉。",
  },
  {
    id: "skill",
    title: "打磨一项技能 · 30min",
    desc: "英语、代码、乐器、绘画——选那件你三年后一定会感谢自己的事。",
    icon: "◐",
    tint: "from-amber-400/25 to-orange-500/10",
    glow: "#fbbf24",
    why: "每天 30 分钟，一年就是整整 182 小时。",
  },
  {
    id: "sleep",
    title: "23:30 前躺下",
    desc: "睡前半小时不看屏幕。把明天的三件事写在纸上，然后关灯。",
    icon: "❋",
    tint: "from-indigo-400/25 to-blue-500/10",
    glow: "#818cf8",
    why: "睡眠不是浪费时间，它是把今天学到的东西刻进大脑的过程。",
  },
];

export type Log = Record<string, string[]>; // "YYYY-MM-DD" -> habitId[]

type Ctx = {
  done: string[];
  toggle: (id: string) => void;
  reset: () => void;
  today: string;
  log: Log;
  streak: number;
  totalDone: number;
  bestDay: number;
  /** 实际展示的习惯定义（默认六件 + Plus 客制化覆盖） */
  defs: Habit[];
  overrides: Record<string, HabitOverride>;
  saveOverrides: (o: Record<string, HabitOverride>) => void;
  resetOverrides: () => void;
};

const HabitContext = createContext<Ctx | null>(null);

export function useHabits() {
  const c = useContext(HabitContext);
  if (!c) throw new Error("useHabits must be used inside HabitProvider");
  return c;
}

export function todayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const KEY = "aurora-habits-v1";

export function HabitProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(todayKey);
  const [overrides, setOverrides] = usePersisted<
    Record<string, HabitOverride>
  >("aurora-habits-custom-v1", {});
  // 走 usePersisted：获得损坏保护、写失败警告与多标签同步
  const [log, setLog] = usePersisted<Log>(KEY, {});

  // 页面跨零点仍开着时，让 today 滚动到新的一天，打卡才不会记到昨天
  useEffect(() => {
    const t = window.setInterval(() => {
      const k = todayKey();
      setToday((cur) => (cur === k ? cur : k));
    }, 30_000);
    return () => window.clearInterval(t);
  }, []);

  const done = useMemo(() => log[today] ?? [], [log, today]);

  const toggle = useCallback(
    (id: string) => {
      setLog((prev) => {
        const cur = prev[today] ?? [];
        const next = cur.includes(id)
          ? cur.filter((x) => x !== id)
          : [...cur, id];
        return { ...prev, [today]: next };
      });
    },
    [today]
  );

  const reset = useCallback(() => {
    setLog((prev) => ({ ...prev, [today]: [] }));
  }, [today]);

  // streak: consecutive days (ending today or yesterday) with >= 1 completion
  const streak = useMemo(() => {
    let n = 0;
    const d = new Date();
    if (done.length === 0) d.setDate(d.getDate() - 1);
    for (;;) {
      const k = todayKey(d);
      if ((log[k] ?? []).length > 0) {
        n++;
        d.setDate(d.getDate() - 1);
      } else break;
    }
    return n;
  }, [log, done.length]);

  const dayCounts = useMemo(
    () => Object.values(log).map((v) => v.length),
    [log]
  );

  // 展示用定义：默认六件 + 客制化覆盖
  const defs = useMemo(
    () => HABITS.map((h) => ({ ...h, ...overrides[h.id] })),
    [overrides]
  );

  return (
    <HabitContext.Provider
      value={{
        defs,
        overrides,
        saveOverrides: (o) => setOverrides(o),
        resetOverrides: () => setOverrides({}),
        done,
        toggle,
        reset,
        today,
        log,
        streak,
        totalDone: dayCounts.reduce((a, b) => a + b, 0),
        bestDay: dayCounts.length ? Math.max(...dayCounts) : 0,
      }}
    >
      {children}
    </HabitContext.Provider>
  );
}
