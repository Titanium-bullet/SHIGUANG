import { useCallback } from "react";
import { useMember } from "../lib/membership";
import { toast } from "../lib/toast";

/**
 * 拾光Plus 统一权益门禁。
 * 未开通时 toast 提示并平滑滚动到会员卡；已开通返回 true。
 * 所有免费/付费判定收敛到这里（项目定位§2：接支付前必须单一出口），
 * 各功能内部不要再各自实现「提示 + 滚动」。
 */
export function usePlusGate() {
  const { isPlus } = useMember();

  const gate = useCallback(
    (feature: string): boolean => {
      if (isPlus) return true;
      toast(`${feature}是拾光Plus 权益，看看能解锁什么 ↓`);
      window.setTimeout(() => {
        document
          .getElementById("member-card")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
      return false;
    },
    [isPlus]
  );

  return { isPlus, gate };
}
