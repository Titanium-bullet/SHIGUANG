import { useRef } from "react";
import { useSettings } from "../../lib/settings";
import { easeMouse, useArtLoop, useMouseParallax } from "./useArtLoop";

type Band = {
  y: number; // 顶部基线（占高比例）
  amp: number;
  wl: number; // 波长系数
  sp: number; // 速度
  h: number; // 帷幕高度
  c1: [number, number, number];
  c2: [number, number, number];
  alpha: number;
};

const BANDS: Band[] = [
  { y: 0.16, amp: 0.03, wl: 2.2, sp: 0.00028, h: 0.3, c1: [34, 211, 238], c2: [244, 114, 182], alpha: 0.22 },
  { y: 0.46, amp: 0.05, wl: 1.1, sp: -0.00022, h: 0.55, c1: [124, 58, 237], c2: [56, 189, 248], alpha: 0.26 },
  { y: 0.33, amp: 0.06, wl: 1.5, sp: -0.00015, h: 0.48, c1: [232, 121, 249], c2: [124, 58, 237], alpha: 0.24 },
  { y: 0.23, amp: 0.04, wl: 0.9, sp: 0.0002, h: 0.4, c1: [167, 139, 250], c2: [34, 211, 238], alpha: 0.3 },
];

// 随机种子取模块级常量：渲染期保持纯净（StrictMode 双渲染也不会换种子）
const SEED = Math.random() * 100;

/** 方案一：极光帷幕——多层正弦干涉的发光光带，随鼠标轻微起伏 */
export default function AuroraVeil() {
  const { motionOn } = useSettings();
  const mouse = useMouseParallax();
  const seed = useRef(SEED);
  // 各光带逐帧复用同一对坐标数组（光带按序绘制，互不覆盖），避免 4×91 个元组/帧
  const xs = useRef(new Float64Array(0));
  const ys = useRef(new Float64Array(0));

  const ref = useArtLoop((ctx, w, h, t) => {
    easeMouse(mouse.current);
    const my = (mouse.current.y - 0.5) * 0.03;

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    const steps = 90;
    if (xs.current.length !== steps + 1) {
      xs.current = new Float64Array(steps + 1);
      ys.current = new Float64Array(steps + 1);
    }
    const X = xs.current;
    const Y = ys.current;
    for (const b of BANDS) {
      const phase = t * b.sp + seed.current;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * w;
        const wave =
          Math.sin(x * 0.0016 * b.wl + phase) * b.amp +
          Math.sin(x * 0.0037 * b.wl - phase * 1.7) * b.amp * 0.55 +
          Math.sin(x * 0.0007 + phase * 0.4) * b.amp * 0.8;
        X[i] = x;
        Y[i] = h * (b.y + wave + my);
      }

      // 顶部亮边颜色随时间在 c1/c2 间流动
      const mix = 0.5 + 0.5 * Math.sin(phase * 0.3);
      const cr = Math.round(b.c1[0] + (b.c2[0] - b.c1[0]) * mix);
      const cg = Math.round(b.c1[1] + (b.c2[1] - b.c1[1]) * mix);
      const cb = Math.round(b.c1[2] + (b.c2[2] - b.c1[2]) * mix);

      // 帷幕主体：顶边亮、向下渐隐
      const grad = ctx.createLinearGradient(0, h * (b.y - b.amp), 0, h * (b.y + b.h));
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},${b.alpha})`);
      grad.addColorStop(0.45, `rgba(${cr},${cg},${cb},${b.alpha * 0.45})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");

      ctx.beginPath();
      ctx.moveTo(X[0], Y[0]);
      for (let i = 1; i <= steps; i++) ctx.lineTo(X[i], Y[i]);
      for (let i = steps; i >= 0; i--) {
        const sag = b.h * (1 + 0.06 * Math.sin(X[i] * 0.002 + phase * 0.8));
        ctx.lineTo(X[i], Y[i] + h * sag);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // 顶部亮边：宽辉光 + 细亮线
      ctx.beginPath();
      ctx.moveTo(X[0], Y[0]);
      for (let i = 1; i <= steps; i++) ctx.lineTo(X[i], Y[i]);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${b.alpha * 0.35})`;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.55)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "source-over";
  }, motionOn);

  return (
    <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
  );
}
