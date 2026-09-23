import type { TodoLevel } from "./lab";

/** 待办/记事共用的 1-4 重要级：1 最高 */
export const LEVELS: { n: TodoLevel; color: string; label: string; hint: string }[] = [
  { n: 1, color: "#fb7185", label: "1级", hint: "要紧" },
  { n: 2, color: "#fbbf24", label: "2级", hint: "重要" },
  { n: 3, color: "#22d3ee", label: "3级", hint: "常规" },
  { n: 4, color: "#94a3b8", label: "4级", hint: "稍后" },
];

export const levelOf = (n: TodoLevel) => LEVELS[n - 1];

export const nextLevel = (n: TodoLevel): TodoLevel => ((n % 4) + 1) as TodoLevel;
