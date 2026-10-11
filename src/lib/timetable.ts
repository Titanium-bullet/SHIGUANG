/**
 * 时光板（交互式时间表）数据层。
 *
 * 从 standalone demo（Next.js + Postgres）移植而来：原 events / occurrence_overrides /
 * reports 三张表在这里收敛为一个 localStorage 对象，四条 API 路由的语义
 * （建 / 改 / 删 / 报告 / 示例数据）改写为对 `TimetableData` 的纯函数。
 * 日期时间一律存 naive 墙钟字符串（"2026-05-01" / "09:30"），排程永远不因时区漂移。
 */
import { addDays, keyToDate, todayKey } from "./time";

export type RepeatRule = "none" | "daily" | "weekly";
export type ReportStatus = "done" | "partial" | "missed";
export type Outcome =
  | "completed"
  | "delayed_done"
  | "delayed_attempt"
  | "half_done"
  | "failed";

// ---------- 分类 / 判定元数据 ----------

export type CategoryMeta = {
  key: string;
  label: string;
  emoji: string;
  color: string;
  soft: string;
};

export const CATEGORIES: CategoryMeta[] = [
  { key: "study", label: "学习", emoji: "📚", color: "#8b5cf6", soft: "rgba(139,92,246,0.16)" },
  { key: "fitness", label: "健身", emoji: "💪", color: "#f43f5e", soft: "rgba(244,63,94,0.16)" },
  { key: "rest", label: "休息", emoji: "🛌", color: "#14b8a6", soft: "rgba(20,184,166,0.16)" },
  { key: "entertainment", label: "娱乐", emoji: "🎮", color: "#f59e0b", soft: "rgba(245,158,11,0.16)" },
  { key: "work", label: "工作", emoji: "💼", color: "#3b82f6", soft: "rgba(59,130,246,0.16)" },
  { key: "meal", label: "吃饭", emoji: "🍜", color: "#eab308", soft: "rgba(234,179,8,0.16)" },
  { key: "social", label: "社交", emoji: "🫶", color: "#ec4899", soft: "rgba(236,72,153,0.16)" },
  { key: "other", label: "其他", emoji: "✨", color: "#64748b", soft: "rgba(100,116,139,0.16)" },
];

const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.key, c]));

export function categoryOf(key: string): CategoryMeta {
  return CATEGORY_MAP.get(key) ?? CATEGORIES[CATEGORIES.length - 1];
}

export const REPEAT_OPTIONS: { key: RepeatRule; label: string; hint: string; emoji: string }[] = [
  { key: "none", label: "不重复", hint: "只出现这一次", emoji: "1️⃣" },
  { key: "daily", label: "每天", hint: "每日同一时间", emoji: "🔁" },
  { key: "weekly", label: "每周", hint: "每周同一天", emoji: "🗓️" },
];

export function repeatLabel(key: string): string {
  return REPEAT_OPTIONS.find((r) => r.key === key)?.label ?? "不重复";
}

export type OutcomeMeta = {
  key: Outcome;
  label: string;
  emoji: string;
  color: string;
  cheer: string;
};

export const OUTCOMES: Record<Outcome, OutcomeMeta> = {
  completed: {
    key: "completed",
    label: "完成",
    emoji: "✅",
    color: "#22c55e",
    cheer: "说到做到，这就是节奏！",
  },
  delayed_done: {
    key: "delayed_done",
    label: "延时完成",
    emoji: "⏱️",
    color: "#f59e0b",
    cheer: "虽然迟到了，但还是把事做完了，日程已经自动帮你顺延。",
  },
  delayed_attempt: {
    key: "delayed_attempt",
    label: "延时尝试",
    emoji: "🌀",
    color: "#0ea5e9",
    cheer: "拖了一点，时间也缩水了。明天试着提前 10 分钟开始？",
  },
  half_done: {
    key: "half_done",
    label: "半完成",
    emoji: "🌗",
    color: "#a855f7",
    cheer: "没拖延但时间缩水了，下次把目标拆小一点更容易拿下。",
  },
  failed: {
    key: "failed",
    label: "任务失败",
    emoji: "❌",
    color: "#ef4444",
    cheer: "没关系，空白的格子也是数据。明天重新排上它。",
  },
};

export const STATUS_OPTIONS: { key: ReportStatus; label: string; emoji: string; color: string }[] = [
  { key: "done", label: "完成", emoji: "🎯", color: "#22c55e" },
  { key: "partial", label: "完成一些", emoji: "🧩", color: "#a855f7" },
  { key: "missed", label: "未完成", emoji: "💤", color: "#ef4444" },
];

// ---------- 看板展示窗口：早 8 点 ~ 晚 23 点，其余时间视为睡眠不显示 ----------

export const DAY_START_HOUR = 8;
export const DAY_END_HOUR = 23;
export const DAY_START_MIN = DAY_START_HOUR * 60;
export const DAY_END_MIN = DAY_END_HOUR * 60;
/** 看板总高度对应的小时数（15h），列容器与刻度尺共用 */
export const DAY_WINDOW_HOURS = DAY_END_HOUR - DAY_START_HOUR;

/** 把开始分钟钳进展示窗口（结束时点不超过 23:00；dur=0 时只钳起点） */
export function clampStartToWindow(startMin: number, durationMinutes = 0): number {
  const latest = Math.max(DAY_START_MIN, DAY_END_MIN - Math.max(0, durationMinutes));
  return Math.max(DAY_START_MIN, Math.min(latest, Math.round(startMin)));
}

// ---------- 时间原语（demo lib/time.ts 中拾光 lib/time.ts 没有的部分） ----------

export const WEEKDAY_LABELS = [
  "星期日",
  "星期一",
  "星期二",
  "星期三",
  "星期四",
  "星期五",
  "星期六",
];

const pad2 = (n: number) => String(n).padStart(2, "0");

export function timeToMinutes(time: string): number {
  const [h = "0", m = "0"] = time.split(":");
  return Number(h) * 60 + Number(m);
}

export function minutesToTime(min: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(min)));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function nowInfo(d = new Date()): { date: string; minutes: number } {
  return { date: todayKey(d), minutes: d.getHours() * 60 + d.getMinutes() };
}

/** 跨天可比较的绝对分钟数（当地零点为基准） */
export function absMinutes(dateKey: string, minutes = 0): number {
  return Math.floor(keyToDate(dateKey).getTime() / 60000) + minutes;
}

/** 墙钟 (日期, 时间) 平移 minutes 分钟，跨午夜自动滚到第二天 */
export function shiftDateTime(dateKey: string, time: string, minutes: number) {
  const base = keyToDate(dateKey);
  base.setMinutes(base.getMinutes() + timeToMinutes(time) + minutes);
  return { date: todayKey(base), time: minutesToTime(base.getHours() * 60 + base.getMinutes()) };
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h && m) return `${h}小时${m}分`;
  if (h) return `${h}小时`;
  return `${m}分钟`;
}

// ---------- 存储模型 ----------

export type TimetableEvent = {
  id: string;
  title: string;
  category: string;
  repeat: string;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  note: string;
};

/** 重复系列单次的覆盖（拖动调整 / 跳过 / 顺延都写在这里） */
export type TimetableOverride = {
  eventId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  cancelled: boolean;
};

export type TimetableReport = {
  eventId: string;
  date: string;
  status: ReportStatus;
  outcome: Outcome;
  rating: string | null;
  procrastinated: boolean | null;
  actualMinutes: number | null;
  comment: string;
};

export type TimetableData = {
  events: TimetableEvent[];
  overrides: TimetableOverride[];
  reports: TimetableReport[];
};

export const EMPTY_TIMETABLE: TimetableData = { events: [], overrides: [], reports: [] };

export type ReportPayload = {
  status: ReportStatus;
  outcome: Outcome;
  rating: string | null;
  procrastinated: boolean | null;
  actualMinutes: number | null;
  comment: string;
};

export type Occurrence = {
  key: string;
  eventId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  endTime: string;
  title: string;
  category: string;
  repeat: string;
  note: string;
  seriesStart: string;
  overridden: boolean;
  report: ReportPayload | null;
};

export type DayInfo = {
  date: string;
  weekday: string;
  weekdayShort: string;
  relative: string;
  dayNumber: number;
  monthLabel: string;
};

export type SchedulePayload = {
  days: DayInfo[];
  occurrences: Occurrence[];
  today: string;
};

// ---------- 判定引擎 ----------

/**
 * - 完成            -> completed
 * - 未完成 / 完全没做 -> failed
 * - 延迟分钟 >= 目标时长 -> delayed_done（并把日程顺延到真实时间）
 * - 有延迟但时间缩水    -> delayed_attempt
 * - 没延迟但时间缩水    -> half_done
 */
export function computeOutcome(input: {
  status: ReportStatus;
  actualMinutes: number | null;
  targetMinutes: number;
  procrastinated: boolean | null;
}): { outcome: Outcome; delayMinutes: number } {
  const { status, actualMinutes, targetMinutes, procrastinated } = input;
  if (status === "done") return { outcome: "completed", delayMinutes: 0 };
  if (status === "missed") return { outcome: "failed", delayMinutes: 0 };

  const actual = Math.max(0, Math.round(actualMinutes ?? 0));
  if (actual === 0) return { outcome: "failed", delayMinutes: 0 };

  const overshoot = actual - targetMinutes;
  if (overshoot >= targetMinutes) {
    return { outcome: "delayed_done", delayMinutes: overshoot };
  }
  if (procrastinated || overshoot > 0) {
    return { outcome: "delayed_attempt", delayMinutes: Math.max(0, overshoot) };
  }
  return { outcome: "half_done", delayMinutes: 0 };
}

export function clampRating(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value * 10) / 10));
}

// ---------- 排程展开（demo lib/schedule.ts 的 getSchedule） ----------

export function buildDays(startKey: string, todayKeyValue: string, count = 3): DayInfo[] {
  const days: DayInfo[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = addDays(startKey, i);
    const wd = keyToDate(date).getDay();
    const [y, m, d] = date.split("-");
    days.push({
      date,
      weekday: WEEKDAY_LABELS[wd],
      weekdayShort: WEEKDAY_LABELS[wd].replace("星期", "周"),
      relative:
        date === todayKeyValue
          ? "今天"
          : date === addDays(todayKeyValue, 1)
            ? "明天"
            : date === addDays(todayKeyValue, 2)
              ? "后天"
              : WEEKDAY_LABELS[wd],
      dayNumber: Number(d),
      monthLabel: `${Number(m)}月${i === 0 ? ` · ${y}` : ""}`,
    });
  }
  return days;
}

function shouldAppear(event: { repeat: string; startDate: string }, date: string, windowEnd: string): boolean {
  if (event.startDate > windowEnd) return false;
  if (event.repeat === "daily") return date >= event.startDate;
  if (event.repeat === "weekly") {
    return date >= event.startDate && keyToDate(date).getDay() === keyToDate(event.startDate).getDay();
  }
  return date === event.startDate;
}

export function buildSchedule(
  data: TimetableData,
  startKey: string,
  todayKeyValue: string,
  dayCount = 3,
): SchedulePayload {
  const endKey = addDays(startKey, dayCount - 1);
  const days = buildDays(startKey, todayKeyValue, dayCount);

  const overrideMap = new Map(data.overrides.map((o) => [`${o.eventId}:${o.date}`, o]));
  const reportMap = new Map(data.reports.map((r) => [`${r.eventId}:${r.date}`, r]));

  const occurrences: Occurrence[] = [];
  for (const event of data.events) {
    for (const day of days) {
      const date = day.date;
      if (!shouldAppear(event, date, endKey)) continue;

      const override = overrideMap.get(`${event.id}:${date}`);
      if (override?.cancelled) continue;

      const startTime = override?.startTime ?? event.startTime;
      const duration = override?.durationMinutes ?? event.durationMinutes;
      const reportRow = reportMap.get(`${event.id}:${date}`);

      occurrences.push({
        key: `${event.id}:${date}`,
        eventId: event.id,
        date,
        startTime,
        durationMinutes: duration,
        endTime: minutesToTime(timeToMinutes(startTime) + duration),
        title: event.title,
        category: event.category,
        repeat: event.repeat,
        note: event.note,
        seriesStart: event.startDate,
        overridden: Boolean(override),
        report: reportRow ?? null,
      });
    }
  }

  occurrences.sort((a, b) =>
    a.date === b.date
      ? timeToMinutes(a.startTime) - timeToMinutes(b.startTime) || a.eventId.localeCompare(b.eventId)
      : a.date < b.date
        ? -1
        : 1,
  );

  return { days, occurrences, today: todayKeyValue };
}

// ---------- 写操作（对应 demo 的四条 API 路由） ----------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const REPEATS = ["none", "daily", "weekly"];

export type EventInput = {
  title: string;
  category: string;
  repeat: string;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  note: string;
};

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** POST /api/events —— 创建（含与 demo parseEventInput 相同的校验） */
export function createEvent(
  data: TimetableData,
  input: EventInput,
): { ok: true; data: TimetableData; id: string } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "请填写事项名称" };
  if (title.length > 80) return { ok: false, error: "名称太长了（最多 80 字）" };
  if (!CATEGORY_MAP.has(input.category)) return { ok: false, error: "分类不合法" };
  if (!REPEATS.includes(input.repeat)) return { ok: false, error: "重复规则不合法" };
  if (!DATE_RE.test(input.startDate)) return { ok: false, error: "日期格式错误" };
  if (!TIME_RE.test(input.startTime)) return { ok: false, error: "时间格式错误" };
  const duration = Math.round(input.durationMinutes);
  if (!Number.isFinite(duration) || duration < 5 || duration > 24 * 60) {
    return { ok: false, error: "时长需要在 5 分钟 ~ 24 小时之间" };
  }

  const event: TimetableEvent = {
    id: newId(),
    title,
    category: input.category,
    repeat: input.repeat,
    startDate: input.startDate,
    startTime: input.startTime,
    durationMinutes: duration,
    note: input.note.slice(0, 400),
  };
  return { ok: true, id: event.id, data: { ...data, events: [...data.events, event] } };
}

/** PATCH /api/events/:id（无 occurrenceDate 的系列分支）——编辑整个系列 */
export function updateEventSeries(
  data: TimetableData,
  eventId: string,
  input: EventInput,
): TimetableData {
  const events = data.events.map((e) =>
    e.id === eventId
      ? {
          ...e,
          title: input.title.trim().slice(0, 80),
          category: input.category,
          repeat: input.repeat,
          startDate: input.startDate,
          startTime: input.startTime,
          durationMinutes: Math.round(input.durationMinutes),
          note: input.note.slice(0, 400),
        }
      : e,
  );
  // 编辑系列字段后清掉单次微调，让板块回到「诚实」状态（与 demo 一致）
  return { ...data, events, overrides: data.overrides.filter((o) => o.eventId !== eventId) };
}

/** PATCH /api/events/:id（带 occurrenceDate）——拖拽落点：重复系列写覆盖，单次改本体 */
export function moveOccurrence(
  data: TimetableData,
  eventId: string,
  date: string,
  startTime: string,
  durationMinutes: number,
): TimetableData {
  const event = data.events.find((e) => e.id === eventId);
  if (!event || !DATE_RE.test(date) || !TIME_RE.test(startTime)) return data;

  if (event.repeat !== "none") {
    const rest = data.overrides.filter((o) => !(o.eventId === eventId && o.date === date));
    return {
      ...data,
      overrides: [
        ...rest,
        { eventId, date, startTime, durationMinutes: Math.round(durationMinutes), cancelled: false },
      ],
    };
  }

  return {
    ...data,
    events: data.events.map((e) =>
      e.id === eventId
        ? { ...e, startDate: date, startTime, durationMinutes: Math.round(durationMinutes) }
        : e,
    ),
  };
}

/** DELETE /api/events/:id —— 重复系列 ?date= 表示跳过这一次，否则整条删除 */
export function deleteOccurrence(data: TimetableData, occ: Occurrence): TimetableData {
  const event = data.events.find((e) => e.id === occ.eventId);
  if (!event) return data;

  if (occ.repeat !== "none") {
    const rest = data.overrides.filter((o) => !(o.eventId === occ.eventId && o.date === occ.date));
    return {
      ...data,
      overrides: [
        ...rest,
        {
          eventId: occ.eventId,
          date: occ.date,
          startTime: event.startTime,
          durationMinutes: event.durationMinutes,
          cancelled: true,
        },
      ],
    };
  }

  return {
    events: data.events.filter((e) => e.id !== occ.eventId),
    overrides: data.overrides.filter((o) => o.eventId !== occ.eventId),
    reports: data.reports.filter((r) => r.eventId !== occ.eventId),
  };
}

/** 延时完成时把这一格自动顺延到真实完成的时间 */
function applyDelayShift(
  data: TimetableData,
  eventId: string,
  date: string,
  delayMinutes: number,
  targetMinutes: number,
): TimetableData {
  const event = data.events.find((e) => e.id === eventId);
  if (!event) return data;

  const current = data.overrides.find((o) => o.eventId === eventId && o.date === date);
  const baseTime = current?.startTime ?? event.startTime;
  const shifted = shiftDateTime(date, baseTime, delayMinutes);

  if (event.repeat === "none") {
    return {
      ...data,
      events: data.events.map((e) =>
        e.id === eventId
          ? {
              ...e,
              startDate: shifted.date,
              startTime: shifted.time,
              durationMinutes: targetMinutes,
            }
          : e,
      ),
    };
  }

  const rest = data.overrides.filter((o) => !(o.eventId === eventId && o.date === date));
  return {
    ...data,
    overrides: [
      ...rest,
      { eventId, date, startTime: shifted.time, durationMinutes: targetMinutes, cancelled: false },
    ],
  };
}

export type ReportInput = {
  date: string;
  status: ReportStatus;
  rating: number | null;
  procrastinated: boolean | null;
  actualMinutes: number | null;
  comment: string;
};

export type ReportResult = {
  outcome: Outcome;
  delayMinutes: number;
  cheer: string;
  shifted: boolean;
};

/** POST /api/events/:id/report —— 写完成报告（延时完成自动顺延） */
export function submitReport(
  data: TimetableData,
  occ: Occurrence,
  input: ReportInput,
): { data: TimetableData; result: ReportResult } {
  const event = data.events.find((e) => e.id === occ.eventId);
  if (!event) {
    return { data, result: { outcome: "failed", delayMinutes: 0, cheer: "", shifted: false } };
  }

  const override = data.overrides.find((o) => o.eventId === occ.eventId && o.date === input.date);
  const targetMinutes = override?.durationMinutes ?? event.durationMinutes;

  const { outcome, delayMinutes } = computeOutcome({
    status: input.status,
    actualMinutes: input.status === "partial" ? input.actualMinutes : null,
    targetMinutes,
    procrastinated: input.procrastinated,
  });

  const report: TimetableReport = {
    eventId: occ.eventId,
    date: input.date,
    status: input.status,
    outcome,
    rating: input.rating === null ? null : clampRating(input.rating).toFixed(1),
    procrastinated: input.status === "partial" ? input.procrastinated : null,
    actualMinutes: input.status === "partial" ? input.actualMinutes : null,
    comment: input.comment.slice(0, 400),
  };

  let next: TimetableData = {
    ...data,
    reports: [
      ...data.reports.filter((r) => !(r.eventId === report.eventId && r.date === report.date)),
      report,
    ],
  };

  if (outcome === "delayed_done" && delayMinutes > 0) {
    next = applyDelayShift(next, occ.eventId, input.date, delayMinutes, targetMinutes);
  }

  return {
    data: next,
    result: {
      outcome,
      delayMinutes,
      cheer: OUTCOMES[outcome].cheer,
      shifted: outcome === "delayed_done" && delayMinutes > 0,
    },
  };
}

// ---------- 示例数据（demo POST /api/seed，仅空表时写入） ----------

export function seedDemoData(data: TimetableData, now = nowInfo()): { data: TimetableData; seeded: boolean } {
  if (data.events.length > 0) return { data, seeded: false };

  const today = now.date;
  const tomorrow = addDays(today, 1);
  const dayAfter = addDays(today, 2);
  const rel = (minutes: number) => shiftDateTime(today, minutesToTime(now.minutes), minutes);

  const pastA = rel(-210);
  const pastB = rel(-95);
  const pastC = rel(-40);
  const soon = rel(50);
  const later = rel(190);

  // 相对现在生成的时刻可能落进睡眠时段（如清晨打开），钳回 8–23 点窗口内保证示例可见
  const inWindow = (m: { date: string; time: string }, dur: number) => ({
    date: m.date,
    time: minutesToTime(clampStartToWindow(timeToMinutes(m.time), dur)),
  });
  const a = inWindow(pastA, 45);
  const b = inWindow(pastB, 30);
  const c = inWindow(pastC, 20);
  const s = inWindow(soon, 90);
  const l = inWindow(later, 60);

  type SeedItem = {
    title: string;
    category: string;
    repeat: string;
    startDate: string;
    startTime: string;
    durationMinutes: number;
    note: string;
    report?: {
      status: ReportStatus;
      outcome: Outcome;
      rating: string | null;
      procrastinated: boolean | null;
      actualMinutes: number | null;
      comment: string;
    };
  };

  const items: SeedItem[] = [
    {
      title: "背单词 50 个",
      category: "study",
      repeat: "daily",
      startDate: a.date,
      startTime: a.time,
      durationMinutes: 45,
      note: "示例数据：点开它看看「完成报告」怎么填",
      report: {
        status: "partial",
        outcome: "delayed_attempt",
        rating: "3.0",
        procrastinated: true,
        actualMinutes: 20,
        comment: "拖了十分钟才开始，只背了 20 个。",
      },
    },
    {
      title: "核心训练",
      category: "fitness",
      repeat: "none",
      startDate: b.date,
      startTime: b.time,
      durationMinutes: 30,
      note: "示例数据：已经写完报告",
      report: {
        status: "done",
        outcome: "completed",
        rating: "4.5",
        procrastinated: null,
        actualMinutes: null,
        comment: "",
      },
    },
    {
      title: "回复邮件",
      category: "work",
      repeat: "none",
      startDate: c.date,
      startTime: c.time,
      durationMinutes: 20,
      note: "示例数据：时间已过，等你来写报告 ✍️",
    },
    {
      title: "刷算法题",
      category: "study",
      repeat: "daily",
      startDate: s.date,
      startTime: s.time,
      durationMinutes: 90,
      note: "试着拖动这块的边缘改变时长（未发生的事件才能拖）",
    },
    {
      title: "健身房 · 力量训练",
      category: "fitness",
      repeat: "weekly",
      startDate: l.date,
      startTime: l.time,
      durationMinutes: 60,
      note: "",
    },
    {
      title: "午睡 / 冥想",
      category: "rest",
      repeat: "daily",
      startDate: dayAfter,
      startTime: "13:00",
      durationMinutes: 40,
      note: "",
    },
    {
      title: "早餐 + 播客",
      category: "meal",
      repeat: "daily",
      startDate: tomorrow,
      startTime: "08:00",
      durationMinutes: 35,
      note: "",
    },
    {
      title: "游戏 / 追剧",
      category: "entertainment",
      repeat: "daily",
      startDate: tomorrow,
      startTime: "21:00",
      durationMinutes: 60,
      note: "",
    },
    {
      title: "和朋友打球",
      category: "social",
      repeat: "weekly",
      startDate: dayAfter,
      startTime: "19:00",
      durationMinutes: 90,
      note: "",
    },
  ];

  const events: TimetableEvent[] = items.map(({ report: _report, ...rest }) => ({
    ...rest,
    id: newId(),
  }));
  const reports: TimetableReport[] = items
    .map((item, index) => ({ item, event: events[index] }))
    .filter(({ item }) => Boolean(item.report))
    .map(({ item, event }) => ({
      eventId: event.id,
      date: item.startDate,
      status: item.report!.status,
      outcome: item.report!.outcome,
      rating: item.report!.rating,
      procrastinated: item.report!.procrastinated,
      actualMinutes: item.report!.actualMinutes,
      comment: item.report!.comment,
    }));

  return { data: { events, overrides: [], reports }, seeded: true };
}
