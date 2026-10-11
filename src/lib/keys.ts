/**
 * 存储 key 注册表——全项目唯一登记处（约定详见 MAINTENANCE.md §3.2）。
 *
 * kind 语义：
 * - "data"   用户真实数据：计入 hasRealData（决定是否弹备份提醒），随备份导出
 * - "config" 本机偏好：随备份导出（换机后体验延续），但不触发备份提醒
 * - "meta"   元信息：备份节奏/一次性迁移标记，不导出、不算数据
 *
 * schema 是数据结构版本号（登记在案、暂未内嵌到存储值中）。
 * 结构需要变更时：schema +1，并在下方 MIGRATIONS 里补「旧值 → 新值」函数，
 * 首次真实迁移时再把它接进 usePersisted 的读取路径。
 */

export type KeyKind = "data" | "config" | "meta";

type KeyDef = { key: string; kind: KeyKind; schema?: number };

export const KEYS = {
  // ---- 用户数据 ----
  habits: { key: "aurora-habits-v1", kind: "data", schema: 1 },
  /** Plus 习惯文案客制化（用户输入的文本，算真实数据） */
  habitsCustom: { key: "aurora-habits-custom-v1", kind: "data", schema: 1 },
  /** v2：补 level 字段（1-4 重要级），旧值由 LabProvider 启动时补齐 */
  todos: { key: "aurora-todos-v1", kind: "data", schema: 2 },
  ideas: { key: "aurora-ideas-v1", kind: "data", schema: 1 },
  letters: { key: "aurora-letters-v1", kind: "data", schema: 1 },
  moods: { key: "aurora-moods-v1", kind: "data", schema: 1 },
  reviews: { key: "aurora-reviews-v1", kind: "data", schema: 1 },
  wishes: { key: "aurora-wishes-v1", kind: "data", schema: 1 },
  /** v2：新增 endedAt（结束今天的时间戳，可空） */
  daylog: { key: "aurora-daylog-v1", kind: "data", schema: 2 },
  daynotes: { key: "aurora-daynotes-v1", kind: "data", schema: 1 },
  cal: { key: "aurora-cal-v1", kind: "data", schema: 1 },
  goals: { key: "aurora-goals-v1", kind: "data", schema: 1 },
  focus: { key: "aurora-focus-v1", kind: "data", schema: 1 },
  treeHabits: { key: "aurora-tree-habits-v1", kind: "data", schema: 1 },
  treeLog: { key: "aurora-tree-log-v1", kind: "data", schema: 1 },
  treeWater: { key: "aurora-tree-water-v1", kind: "data", schema: 1 },
  /** 时光板：{ events, overrides, reports }（首页交互式时间表） */
  timetable: { key: "aurora-timetable-v1", kind: "data", schema: 1 },
  /** 正念休息：完成的练习会话记录 */
  mindfulSessions: { key: "aurora-mindful-sessions-v1", kind: "data", schema: 1 },
  /** 正念休息：感恩练习的写作存档 */
  mindfulGratitude: { key: "aurora-mindful-gratitude-v1", kind: "data", schema: 1 },
  /** 正念休息：自我关怀练习的写作存档 */
  mindfulCompassion: { key: "aurora-mindful-selfcompassion-v1", kind: "data", schema: 1 },

  // ---- 本机偏好 ----
  focusPresets: { key: "aurora-focus-presets-v1", kind: "config", schema: 1 },
  hero: { key: "aurora-hero-v1", kind: "config" },
  motion: { key: "aurora-motion-v1", kind: "config" },
  /** 接支付时升版本存票据/凭证（项目定位§2），当前仅本地布尔 */
  plus: { key: "aurora-plus-v1", kind: "config", schema: 1 },

  /** 正念休息设置（时长/呼吸节奏/启用活动/收藏） */
  mindfulSettings: { key: "aurora-mindful-settings-v1", kind: "config", schema: 1 },

  // ---- 元信息 ----
  lastBackup: { key: "aurora-last-backup-v1", kind: "meta" },
  backupSnooze: { key: "aurora-backup-remind-snooze-v1", kind: "meta" },
  restoreDismissed: { key: "aurora-restore-dismissed", kind: "meta" },
  focusPresetsMigrated: { key: "aurora-focus-presets-migrated", kind: "meta" },
} satisfies Record<string, KeyDef>;

/** 按年前缀的动态数据 key（aurora-year-2026 …） */
export const DATA_KEY_PREFIXES = ["aurora-year-"];

/** 年度时间树的 key */
export const yearKey = (year: number) => `aurora-year-${year}`;

const DATA_KEYS = new Set(
  Object.values(KEYS)
    .filter((d) => d.kind === "data")
    .map((d) => d.key)
);
const META_KEYS = new Set(
  Object.values(KEYS)
    .filter((d) => d.kind === "meta")
    .map((d) => d.key)
);

/** 是否用户真实数据（精确匹配 + 年度前缀）：决定备份提醒的 hasRealData 判断 */
export function isDataKey(k: string): boolean {
  return DATA_KEYS.has(k) || DATA_KEY_PREFIXES.some((p) => k.startsWith(p));
}

/** 是否随备份导出（meta 不导出） */
export function isExportedKey(k: string): boolean {
  return !META_KEYS.has(k);
}

/** 结构迁移注册表：key 条目名 → { 旧 schema 版本: 旧值→新值 }。当前为空，首次结构变更时启用 */
type Migration = (value: unknown) => unknown;
export const MIGRATIONS: Partial<
  Record<keyof typeof KEYS, Record<number, Migration>>
> = {};
