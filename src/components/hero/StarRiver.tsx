import { useRef } from "react";
import { useSettings } from "../../lib/settings";
import { easeMouse, useArtLoop, useMouseParallax } from "./useArtLoop";

type Star = {
  p: number; // 0-1 沿河进度
  speed: number;
  lane: number; // -1..1 偏离中心河道
  size: number;
  color: [number, number, number];
  ph: number;
  tw: number;
};

const COLORS: [number, number, number][] = [
  [255, 255, 255],
  [34, 211, 238],
  [167, 139, 250],
  [244, 114, 182],
];

function makeStars(): Star[] {
  return Array.from({ length: 150 }, () => ({
    p: Math.random(),
    speed: 0.000045 + Math.random() * 0.00009,
    lane: Math.random() * 2 - 1,
    size: 0.7 + Math.random() * 1.6,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    ph: Math.random() * Math.PI * 2,
    tw: 0.0006 + Math.random() * 0.0016,
  }));
}

/** 方案三：星子长河——粒子沿对角星河流动，近邻连线成星座 */
export default function StarRiver() {
  const { motionOn } = useSettings();
  const mouse = useMouseParallax();
  const stars = useRef(makeStars());
  const pts = useRef<{ x: number; y: number; s: Star }[]>([]);

  const ref = useArtLoop((ctx, w, h, t, dt) => {
    easeMouse(mouse.current);
    const ox = (mouse.current.x - 0.5) * 24;
    const oy = (mouse.current.y - 0.5) * 16;

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    // 星河路径：左下 → 右上的弓形
    const x0 = -0.12 * w;
    const y0 = 1.1 * h;
    const x1 = 1.12 * w;
    const y1 = -0.1 * h;
    const bow = 0.22; // 弓形弯曲幅度

    pts.current.length = 0;
    for (const s of stars.current) {
      if (dt > 0) {
        s.p += s.speed * dt;
        if (s.p > 1) {
          s.p -= 1;
          s.lane = Math.random() * 2 - 1;
        }
      }
      const bowOff = Math.sin(s.p * Math.PI) * bow * s.lane;
      const x = x0 + (x1 - x0) * s.p + (y1 - y0) * bowOff + ox;
      const y = y0 + (y1 - y0) * s.p - (x1 - x0) * bowOff + oy;
      pts.current.push({ x, y, s });
    }

    // 近邻连线（星座感）
    const LINK = 64;
    for (let i = 0; i < pts.current.length; i++) {
      const a = pts.current[i];
      for (let j = i + 1; j < pts.current.length; j++) {
        const b = pts.current[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < LINK * LINK) {
          const alpha = (1 - Math.sqrt(d2) / LINK) * 0.16;
          ctx.strokeStyle = `rgba(148,163,255,${alpha})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // 星子
    for (const { x, y, s } of pts.current) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * s.tw + s.ph);
      const [cr, cg, cb] = s.color;
      const alpha = 0.28 + twinkle * 0.6;
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "source-over";
  }, motionOn);

  return (
    <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
  );
}
