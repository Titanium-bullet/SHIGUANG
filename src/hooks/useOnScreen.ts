import { useEffect, type RefObject, useRef } from "react";

/**
 * 画布/重型动画的「离屏暂停」开关。
 *
 * 用法（配合 rAF 循环）：
 * - 循环末尾：`raf = 0; if (motionOn && visibleRef.current) raf = requestAnimationFrame(draw);`
 * - 循环入口包一个 kick()（raf===0 且可见时才启动），并赋给 wakeRef.current；
 *   滚回视野时 IntersectionObserver 会调用它恢复循环。
 *
 * rootMargin 留 160px 余量：临近滚入时动画已就绪，避免出现空白一帧。
 * 无 IntersectionObserver 的环境视为一直可见（保持原行为）。
 */
export function useOnScreen(ref: RefObject<HTMLElement | null>) {
  const visibleRef = useRef(true);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0].isIntersecting;
        if (visibleRef.current) wakeRef.current();
      },
      { rootMargin: "160px" }
    );
    io.observe(el);
    return () => io.disconnect();
    // ref 由调用方持有且不变；仅挂载时绑定一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { visibleRef, wakeRef };
}
