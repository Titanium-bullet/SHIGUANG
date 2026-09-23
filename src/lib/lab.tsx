import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { uid, usePersisted } from "./storage";
import { todayKey } from "./habits";

export type Idea = { id: string; text: string; createdAt: number };
export type TodoLevel = 1 | 2 | 3 | 4;
export type TodoRepeat = {
  unit: "day" | "week" | "month";
  /** 仅 unit="week" 时生效：0=周日 … 6=周六，可多选；空=任意（顺延一周） */
  weekdays?: number[];
};
export type TodoDraft = {
  startAt?: string; // "YYYY-MM-DD"
  dueAt?: string;
  repeat?: TodoRepeat;
};
export type Todo = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
  /** 重要级：1 最高（要紧），4 最低（稍后） */
  level: TodoLevel;
  /** 开始日期：什么时候可以做 */
  startAt?: string;
  /** 截止日期：什么时候到期 */
  dueAt?: string;
  /** 重复规则：完成后自动生成下一次 */
  repeat?: TodoRepeat;
  /** 由重复任务完成后自动生成的下一次条目回指来源（取消勾选时据此撤销副本） */
  spawnedFrom?: string;
};
export type Letter = {
  id: string;
  text: string;
  unlockAt: string; // "YYYY-MM-DD"
  createdAt: number;
  openedAt: number | null;
};
export type Mood = { id: string; emoji: string; note: string; createdAt: number };
export type Review = {
  id: string;
  good: string;
  better: string;
  first: string;
  createdAt: number;
};
export type Wish = { id: string; text: string; done: boolean; createdAt: number };

type Ctx = {
  ideas: Idea[];
  addIdea: (text: string) => void;
  removeIdea: (id: string) => void;
  todos: Todo[];
  addTodo: (text: string, level: TodoLevel, opts?: TodoDraft) => void;
  toggleTodo: (id: string) => void;
  cycleTodoLevel: (id: string) => void;
  removeTodo: (id: string) => void;
  letters: Letter[];
  addLetter: (text: string, unlockAt: string) => void;
  openLetter: (id: string) => void;
  removeLetter: (id: string) => void;
  moods: Mood[];
  addMood: (emoji: string, note: string) => void;
  removeMood: (id: string) => void;
  reviews: Review[];
  saveReview: (good: string, better: string, first: string) => void;
  removeReview: (id: string) => void;
  wishes: Wish[];
  addWish: (text: string) => void;
  toggleWish: (id: string) => void;
  removeWish: (id: string) => void;
};

const LabContext = createContext<Ctx | null>(null);

export function useLab() {
  const c = useContext(LabContext);
  if (!c) throw new Error("useLab must be used inside LabProvider");
  return c;
}

export function LabProvider({ children }: { children: ReactNode }) {
  const [ideas, setIdeas] = usePersisted<Idea[]>("aurora-ideas-v1", []);
  const [todos, setTodos] = usePersisted<Todo[]>("aurora-todos-v1", []);
  const [letters, setLetters] = usePersisted<Letter[]>("aurora-letters-v1", []);
  const [moods, setMoods] = usePersisted<Mood[]>("aurora-moods-v1", []);
  const [reviews, setReviews] = usePersisted<Review[]>("aurora-reviews-v1", []);
  const [wishes, setWishes] = usePersisted<Wish[]>("aurora-wishes-v1", []);

  // 旧数据迁移：level 字段出现之前的待办统一补为 2 级
  useEffect(() => {
    if (todos.some((t) => (t as Partial<Todo>).level == null)) {
      setTodos((prev) =>
        prev.map((t) => ((t as Partial<Todo>).level == null ? { ...t, level: 2 } : t))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ideas,
      addIdea: (text) =>
        setIdeas((prev) => [
          { id: uid(), text: text.trim(), createdAt: Date.now() },
          ...prev,
        ]),
      removeIdea: (id) => setIdeas((prev) => prev.filter((x) => x.id !== id)),

      todos,
      addTodo: (text, level, opts) =>
        setTodos((prev) => [
          ...prev,
          {
            id: uid(),
            text: text.trim(),
            done: false,
            createdAt: Date.now(),
            level,
            ...(opts?.startAt ? { startAt: opts.startAt } : null),
            ...(opts?.dueAt ? { dueAt: opts.dueAt } : null),
            ...(opts?.repeat ? { repeat: opts.repeat } : null),
          },
        ]),
      // 勾选完成重复任务时，自动生成下一次（其余只是翻转完成态）
      toggleTodo: (id) =>
        setTodos((prev) => {
          const t = prev.find((x) => x.id === id);
          if (!t) return prev;
          if (!t.done && t.repeat) {
            const nextKey = nextRepeatKey(todayKey(), t.repeat);
            const next: Todo = {
              ...t,
              id: uid(),
              done: false,
              createdAt: Date.now(),
              spawnedFrom: t.id,
              ...(t.startAt ? { startAt: nextKey } : null),
              ...(t.dueAt ? { dueAt: nextKey } : null),
            };
            return [
              ...prev.map((x) => (x.id === id ? { ...x, done: true } : x)),
              next,
            ];
          }
          if (t.done && t.repeat) {
            // 撤销完成：一并移除当时自动生成的下一次副本，避免同一重复任务两条并存
            return prev
              .filter((x) => x.spawnedFrom !== id)
              .map((x) => (x.id === id ? { ...x, done: false } : x));
          }
          return prev.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
        }),
      cycleTodoLevel: (id) =>
        setTodos((prev) =>
          prev.map((x) =>
            x.id === id
              ? { ...x, level: ((x.level % 4) + 1) as TodoLevel }
              : x
          )
        ),
      removeTodo: (id) => setTodos((prev) => prev.filter((x) => x.id !== id)),

      letters,
      addLetter: (text, unlockAt) =>
        setLetters((prev) => [
          ...prev,
          {
            id: uid(),
            text: text.trim(),
            unlockAt,
            createdAt: Date.now(),
            openedAt: null,
          },
        ]),
      openLetter: (id) =>
        setLetters((prev) =>
          prev.map((x) =>
            x.id === id && x.openedAt === null
              ? { ...x, openedAt: Date.now() }
              : x
          )
        ),
      removeLetter: (id) =>
        setLetters((prev) => prev.filter((x) => x.id !== id)),

      moods,
      addMood: (emoji, note) =>
        setMoods((prev) => [
          { id: uid(), emoji, note: note.trim(), createdAt: Date.now() },
          ...prev,
        ]),
      removeMood: (id) => setMoods((prev) => prev.filter((x) => x.id !== id)),

      reviews,
      // 每天一篇：保存时覆盖今天的复盘
      saveReview: (good, better, first) =>
        setReviews((prev) => {
          const now = new Date();
          const isToday = (ts: number) => {
            const d = new Date(ts);
            return (
              d.getFullYear() === now.getFullYear() &&
              d.getMonth() === now.getMonth() &&
              d.getDate() === now.getDate()
            );
          };
          return [
            {
              id: uid(),
              good: good.trim(),
              better: better.trim(),
              first: first.trim(),
              createdAt: Date.now(),
            },
            ...prev.filter((r) => !isToday(r.createdAt)),
          ];
        }),
      removeReview: (id) =>
        setReviews((prev) => prev.filter((x) => x.id !== id)),

      wishes,
      addWish: (text) =>
        setWishes((prev) => [
          ...prev,
          { id: uid(), text: text.trim(), done: false, createdAt: Date.now() },
        ]),
      toggleWish: (id) =>
        setWishes((prev) =>
          prev.map((x) => (x.id === id ? { ...x, done: !x.done } : x))
        ),
      removeWish: (id) => setWishes((prev) => prev.filter((x) => x.id !== id)),
    }),
    [
      ideas,
      todos,
      letters,
      moods,
      reviews,
      wishes,
      setIdeas,
      setTodos,
      setLetters,
      setMoods,
      setReviews,
      setWishes,
    ]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

/** 距解锁日还有几天（负数表示已到期） */
export function daysUntil(unlockAt: string, now = new Date()): number {
  const [y, m, d] = unlockAt.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

/** "YYYY-MM-DD" -> 当地零点时间戳 */
function keyToTs(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** 两个日期 key 相差的天数（b − a，负数表示 b 在 a 之前） */
export function daysBetween(aKey: string, bKey: string): number {
  return Math.round((keyToTs(bKey) - keyToTs(aKey)) / 86_400_000);
}

/**
 * 重复任务的下一个出现日：从 fromKey 起严格顺延的第一个匹配日——
 * day=明天；week=下一个选中的星期几（未选则一周后）；month=下月同日（clamp 到月末）。
 * 从"今天"起算意味着补勾过期的旧任务也不会生成过去日期。
 */
export function nextRepeatKey(fromKey: string, repeat: TodoRepeat): string {
  const from = keyToTs(fromKey);
  if (repeat.unit === "day") return todayKey(new Date(from + 86_400_000));
  if (repeat.unit === "week") {
    const days = repeat.weekdays?.length ? repeat.weekdays : null;
    for (let i = 1; i <= 7; i++) {
      const d = new Date(from + i * 86_400_000);
      if (!days || days.includes(d.getDay())) return todayKey(d);
    }
    return todayKey(new Date(from + 7 * 86_400_000));
  }
  const [y, m, d] = fromKey.split("-").map(Number);
  // new Date 的月份从 0 起算，传入 1 基的 m 正好落到下一个月
  return todayKey(new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate())));
}
