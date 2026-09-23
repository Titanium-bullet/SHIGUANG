import { useEffect, useRef } from "react";

export type DrawFn = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  dt: number
) => void;

/**
 * 首页背景画的共享画布循环：DPR 封顶、resize 自适应、
 * 动效关闭时只绘制一帧静态画面。
 */
export function useArtLoop(draw: DrawFn, motionOn: boolean) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let elapsed = 0;
    let last = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onResize = () => {
      resize();
      if (!motionOn) drawRef.current(ctx, w, h, elapsed, 0);
    };

    resize();
    window.addEventListener("resize", onResize);

    if (!motionOn) {
      drawRef.current(ctx, w, h, elapsed, 0);
    } else {
      const tick = (t: number) => {
        const dt = t - last;
        last = t;
        elapsed += dt;
        drawRef.current(ctx, w, h, elapsed, dt);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [motionOn]);

  return ref;
}

/** 鼠标位置的归一化跟踪（带缓动），供背景画做视差 */
export function useMouseParallax() {
  const m = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      m.current.tx = e.clientX / window.innerWidth;
      m.current.ty = e.clientY / window.innerHeight;
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  return m;
}

/** 每帧把 x/y 向目标缓动 */
export function easeMouse(m: { x: number; y: number; tx: number; ty: number }) {
  m.x += (m.tx - m.x) * 0.04;
  m.y += (m.ty - m.y) * 0.04;
}
