import type { ComponentType } from "react";
import type { MindfulActivityId, MindfulSettings } from "../../../../lib/mindful";

/** 单个正念练习的统一接口：元数据（供选择器/统计使用）+ React 组件（原 render 模式的映射）。 */

export type MindfulActivityProps = {
  /** 本次练习实际可用的秒数 */
  durationSec: number;
  /** 本次休息开始的时间戳（ms）。父组件在启动事件里打点，练习内只做纯换算 */
  startedAt: number;
  /** 练习完成（自然结束、手动结束或时间到） */
  onComplete: () => void;
  settings: MindfulSettings;
  onSaveGratitude: (text: string) => void;
  onSaveCompassion: (text: string, step: string) => void;
  gratitudeHistory: { id: string; text: string; createdAt: number }[];
};

export type MindfulActivityMeta = {
  id: MindfulActivityId;
  name: string;
  minDuration: number;
  idealDuration: number;
  maxDuration: number;
  tags: string[];
};

export type MindfulActivityDef = MindfulActivityMeta & {
  Component: ComponentType<MindfulActivityProps>;
};
