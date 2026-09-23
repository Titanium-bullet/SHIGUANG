import { useEffect, useState } from "react";
import { todayKey } from "../lib/time";

/**
 * 会跨零点滚动的「今天」。页面开着过午夜时，30 秒内自动翻到新的一天，
 * 依赖今天渲染的组件（日历高亮、近7天、目标排序）用它代替渲染期 new Date()。
 */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const t = window.setInterval(() => {
      const k = todayKey();
      setToday((cur) => (cur === k ? cur : k));
    }, 30_000);
    return () => window.clearInterval(t);
  }, []);

  return today;
}
