import type { MindfulActivityId, MindfulSettings } from "../../../lib/mindful";
import type { MindfulActivityMeta } from "./activities/types";

/** 活动自动选择：时长分档 + 加权随机 + 四级降级。移植自 build-mindful-break-timer 的 selector.js（纯函数）。 */

const hasTag = (activity: MindfulActivityMeta, tag: string) => activity.tags.includes(tag);
const isCompressible = (activity: MindfulActivityMeta) => hasTag(activity, "compressible");
const needsStanding = (activity: MindfulActivityMeta) =>
  hasTag(activity, "standing") || hasTag(activity, "movement");

/** 练习在本次休息里的实际使用时长 */
export function getActualDuration(activity: MindfulActivityMeta, totalRestSeconds: number) {
  if (totalRestSeconds >= activity.idealDuration)
    return Math.min(activity.idealDuration, activity.maxDuration);
  if (isCompressible(activity))
    return Math.max(activity.minDuration, Math.min(totalRestSeconds, activity.idealDuration));
  return activity.minDuration;
}

function matchesTier(
  activity: MindfulActivityMeta,
  seconds: number,
  { allowStanding, allowNotCompressible = false }: { allowStanding?: boolean; allowNotCompressible?: boolean },
) {
  const standingAllowed = allowStanding || !needsStanding(activity);
  const notCompressibleAllowed = allowNotCompressible || !hasTag(activity, "not-compressible");
  if (!standingAllowed || !notCompressibleAllowed) return false;

  if (seconds < 120) {
    return (
      hasTag(activity, "quick") &&
      hasTag(activity, "no-standing") &&
      activity.minDuration <= seconds &&
      !needsStanding(activity) &&
      !hasTag(activity, "not-compressible")
    );
  }
  if (seconds < 180) {
    return hasTag(activity, "quick") && activity.minDuration <= seconds && !hasTag(activity, "not-compressible");
  }
  if (seconds < 300) {
    return activity.minDuration <= seconds && activity.idealDuration <= seconds + 120;
  }
  return activity.minDuration <= seconds;
}

function tierName(seconds: number) {
  if (seconds < 120) return "超短休息";
  if (seconds < 180) return "短休息";
  if (seconds < 300) return "中短休息";
  if (seconds < 480) return "中长休息";
  return "长休息";
}

function daysSince(timestamp?: number) {
  if (!timestamp) return 14;
  return Math.max(0, (Date.now() - timestamp) / 86_400_000);
}

function weightFor(
  activity: MindfulActivityMeta,
  seconds: number,
  recentIds: MindfulActivityId[],
  activityLastCompleted: Partial<Record<MindfulActivityId, number>>,
  settings: MindfulSettings,
) {
  const longRest = seconds >= 480;
  const target = Math.min(seconds, activity.idealDuration);
  const timeDistance = Math.abs(activity.idealDuration - target);
  let weight = 1 + (longRest ? 0.45 : 2.4) * (1 - Math.min(1, timeDistance / Math.max(120, activity.idealDuration)));

  // 距上次使用越久，新鲜度加成越多（但不至于饿死合理选项）
  weight += Math.min(1.2, daysSince(activityLastCompleted[activity.id]) / 10) * (longRest ? 0.35 : 0.8);
  if (settings.favorites?.includes(activity.id)) weight *= 1.45;
  if (recentIds.includes(activity.id)) weight *= 0.3;

  if (seconds >= 300 && seconds < 480) {
    if (["mindful-walk", "body-scan", "pmr"].includes(activity.id)) weight *= 1.65;
    if (["breathing", "gratitude", "somatic"].includes(activity.id)) weight *= 0.65;
  }
  if (seconds < 120) weight *= 1 + (120 - activity.minDuration) / 80;
  if (seconds >= 120 && seconds < 180 && activity.idealDuration <= seconds) weight *= 1.3;
  return Math.max(0.01, weight);
}

export function selectActivity({
  activities,
  totalRestSeconds,
  settings,
  lastActivityId = null,
  recentActivityIds = [],
  activityLastCompleted = {},
  random = Math.random,
}: {
  activities: MindfulActivityMeta[];
  totalRestSeconds: number;
  settings: MindfulSettings;
  lastActivityId?: MindfulActivityId | null;
  recentActivityIds?: MindfulActivityId[];
  activityLastCompleted?: Partial<Record<MindfulActivityId, number>>;
  random?: () => number;
}): { activityId: MindfulActivityId; actualDuration: number; tier: string } {
  const seconds = Math.max(1, Number(totalRestSeconds) || 60);
  const enabled = (activity: MindfulActivityMeta) => settings?.enabled?.[activity.id] !== false;
  const standard = (
    activity: MindfulActivityMeta,
    includeLast = false,
    allowStanding?: boolean,
    allowNotCompressible = false,
  ) =>
    enabled(activity) &&
    (includeLast || activity.id !== lastActivityId) &&
    matchesTier(activity, seconds, { allowStanding, allowNotCompressible });

  let candidates = activities.filter((activity) => standard(activity));
  if (!candidates.length) candidates = activities.filter((activity) => standard(activity, true));
  if (!candidates.length) candidates = activities.filter((activity) => standard(activity, true, true));
  if (!candidates.length) candidates = activities.filter((activity) => standard(activity, true, true, true));

  const pick = (list: MindfulActivityMeta[]) => {
    const weighted = list.map((activity) => ({
      activity,
      weight: weightFor(activity, seconds, recentActivityIds, activityLastCompleted, settings),
    }));
    const total = weighted.reduce((sum, item) => sum + item.weight, 0);
    let cursor = random() * total;
    for (const item of weighted) {
      cursor -= item.weight;
      if (cursor <= 0) return item.activity;
    }
    return weighted[weighted.length - 1].activity;
  };

  const activity = candidates.length
    ? pick(candidates)
    : (activities.find((item) => item.id === "breathing") as MindfulActivityMeta);
  const actualDuration = candidates.length
    ? Math.min(seconds, getActualDuration(activity, seconds))
    : Math.min(60, seconds);

  return { activityId: activity.id, actualDuration, tier: tierName(seconds) };
}
