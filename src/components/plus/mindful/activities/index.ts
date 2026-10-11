import type { MindfulActivityDef } from "./types";
import BreathingRing from "./BreathingRing";
import Grounding from "./Grounding";
import Gratitude from "./Gratitude";
import BodyScan from "./BodyScan";
import Pmr from "./Pmr";
import SelfCompassion from "./SelfCompassion";
import MindfulWalk from "./MindfulWalk";
import Somatic from "./Somatic";

export const MINDFUL_ACTIVITIES: MindfulActivityDef[] = [
  { id: "breathing", name: "呼吸环", minDuration: 60, idealDuration: 120, maxDuration: 300, tags: ["quick", "passive", "no-standing", "compressible"], Component: BreathingRing },
  { id: "grounding", name: "5-4-3-2-1 接地", minDuration: 120, idealDuration: 180, maxDuration: 300, tags: ["quick", "passive", "no-standing", "compressible"], Component: Grounding },
  { id: "gratitude", name: "感恩写作", minDuration: 60, idealDuration: 120, maxDuration: 300, tags: ["quick", "writing", "passive", "no-standing", "compressible"], Component: Gratitude },
  { id: "body-scan", name: "身体扫描", minDuration: 420, idealDuration: 600, maxDuration: 1200, tags: ["long", "passive", "no-standing", "not-compressible"], Component: BodyScan },
  { id: "pmr", name: "渐进式肌肉放松", minDuration: 300, idealDuration: 600, maxDuration: 1200, tags: ["long", "active", "no-standing", "not-compressible"], Component: Pmr },
  { id: "self-compassion", name: "自我关怀休息", minDuration: 120, idealDuration: 180, maxDuration: 300, tags: ["quick", "passive", "no-standing", "compressible"], Component: SelfCompassion },
  { id: "mindful-walk", name: "正念行走", minDuration: 120, idealDuration: 240, maxDuration: 600, tags: ["movement", "standing", "active", "compressible"], Component: MindfulWalk },
  { id: "somatic", name: "身体感知练习", minDuration: 90, idealDuration: 150, maxDuration: 300, tags: ["quick", "passive", "no-standing", "compressible"], Component: Somatic },
];

export const MINDFUL_ACTIVITY_BY_ID = Object.fromEntries(
  MINDFUL_ACTIVITIES.map((activity) => [activity.id, activity]),
);
