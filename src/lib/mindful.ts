import { useMemo } from "react";
import { usePersisted, uid } from "./storage";
import { KEYS } from "./keys";

/** 正念休息（Mindful Break）的数据层：设置、会话、写作存档。走 kv 适配器，网页 / App 双端通用。 */

export const MINDFUL_ACTIVITY_IDS = [
  "breathing",
  "grounding",
  "gratitude",
  "body-scan",
  "pmr",
  "self-compassion",
  "mindful-walk",
  "somatic",
] as const;

export type MindfulActivityId = (typeof MINDFUL_ACTIVITY_IDS)[number];

export type MindfulSettings = {
  restMinutes: number;
  breathingRhythm: "relax" | "4-7-8" | "box";
  allowStanding: boolean;
  soundEnabled: boolean;
  autoStartNext: boolean;
  enabled: Record<MindfulActivityId, boolean>;
  favorites: MindfulActivityId[];
};

export const MINDFUL_SETTINGS_DEFAULTS: MindfulSettings = {
  restMinutes: 5,
  breathingRhythm: "relax",
  allowStanding: false,
  soundEnabled: true,
  autoStartNext: false,
  enabled: Object.fromEntries(
    MINDFUL_ACTIVITY_IDS.map((id) => [id, true]),
  ) as MindfulSettings["enabled"],
  favorites: [],
};

export type MindfulSession = {
  id: string;
  date: string; // YYYY-MM-DD（本地日期）
  completedAt: number;
  duration: number; // 本轮休息总时长（秒）
  activityId: MindfulActivityId;
  actualActivityDuration: number; // 练习实际使用的时长（秒）
};

export type GratitudeRecord = { id: string; text: string; createdAt: number };
export type CompassionRecord = { id: string; text: string; step: string; createdAt: number };

/** 读取时与默认值深合并，防止旧数据缺字段（合并结果做记忆化，避免每次渲染新引用） */
export function useMindfulSettings() {
  const [stored, setStored] = usePersisted<MindfulSettings>(
    KEYS.mindfulSettings.key,
    MINDFUL_SETTINGS_DEFAULTS,
  );
  const settings = useMemo<MindfulSettings>(() => {
    return {
      ...MINDFUL_SETTINGS_DEFAULTS,
      ...stored,
      enabled: { ...MINDFUL_SETTINGS_DEFAULTS.enabled, ...(stored.enabled || {}) },
      favorites: Array.isArray(stored.favorites) ? stored.favorites : [],
    };
  }, [stored]);
  return [settings, setStored] as const;
}

export function useMindfulSessions() {
  return usePersisted<MindfulSession[]>(KEYS.mindfulSessions.key, []);
}

export function useGratitudeRecords() {
  return usePersisted<GratitudeRecord[]>(KEYS.mindfulGratitude.key, []);
}

export function useCompassionRecords() {
  return usePersisted<CompassionRecord[]>(KEYS.mindfulCompassion.key, []);
}

export function makeSession(
  input: { duration: number; activityId: MindfulActivityId; actualActivityDuration: number; completedAt?: number },
): MindfulSession {
  const completedAt = input.completedAt || Date.now();
  return {
    id: uid(),
    date: new Date(completedAt).toLocaleDateString("sv-SE"), // 本地 YYYY-MM-DD
    completedAt,
    duration: input.duration,
    activityId: input.activityId,
    actualActivityDuration: input.actualActivityDuration,
  };
}
