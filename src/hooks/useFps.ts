import { useEffect, useState } from "react";

/**
 * 实时帧率。FPS 徽标只在 lg 及以上宽度显示（Nav 里 hidden lg:flex），
 * 小屏直接不采样；大屏也用 1s 窗口降低重渲染频率。
 */
export function useFps() {
  const [fps, setFps] = useState(60);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setVisible(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!visible) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  return fps;
}
