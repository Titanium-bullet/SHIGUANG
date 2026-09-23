import type { ReactNode } from "react";

/**
 * Plus 功能区：会员正常使用；免费版可浏览界面，
 * 但交互入口（开始按钮等）由各功能内部引导至会员卡。
 * 此组件现在仅负责「会员直接放行」。
 */
export default function LockedGate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
