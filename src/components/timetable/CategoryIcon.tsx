import {
  AlarmClockCheck,
  BedDouble,
  BookOpen,
  Briefcase,
  CircleCheck,
  CircleDot,
  CircleX,
  Dumbbell,
  Gamepad2,
  RotateCcw,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { OUTCOMES, categoryOf, type Outcome } from "../../lib/timetable";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  study: BookOpen,
  fitness: Dumbbell,
  rest: BedDouble,
  entertainment: Gamepad2,
  work: Briefcase,
  meal: UtensilsCrossed,
  social: Users,
  other: Sparkles,
};

export function CategoryIcon({
  category,
  size = 16,
  tile = true,
}: {
  category: string;
  size?: number;
  tile?: boolean;
}) {
  const cat = categoryOf(category);
  const Icon = CATEGORY_ICONS[cat.key] ?? Sparkles;
  if (!tile) {
    return (
      <Icon
        size={size}
        strokeWidth={2.4}
        style={{ color: cat.color }}
        className="cat-glyph"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="cat-icon"
      style={{ width: size + 10, height: size + 10, background: cat.soft, color: cat.color }}
      aria-hidden="true"
    >
      <Icon size={size} strokeWidth={2.4} />
    </span>
  );
}

const OUTCOME_ICONS: Record<Outcome, LucideIcon> = {
  completed: CircleCheck,
  delayed_done: AlarmClockCheck,
  delayed_attempt: RotateCcw,
  half_done: CircleDot,
  failed: CircleX,
};

export function OutcomeIcon({ outcome, size = 13 }: { outcome: Outcome; size?: number }) {
  const Icon = OUTCOME_ICONS[outcome];
  return (
    <Icon
      size={size}
      strokeWidth={2.6}
      style={{ color: OUTCOMES[outcome].color }}
      className="cat-glyph"
      aria-hidden="true"
    />
  );
}
