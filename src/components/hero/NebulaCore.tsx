import { useRef } from "react";
import { useSettings } from "../../lib/settings";
import { easeMouse, useArtLoop, useMouseParallax } from "./useArtLoop";

type Particle = {
  orbit: number;
  r: number;
  speed: number;
  phase: number;
  size: number;
  ci: number; // COLORS 下标（同时用于取预渲染 halo sprite）
  flare: number; // >0 时正在闪耀
};

const ORBITS = [0.16, 0.26, 0.38]; // 轨道半径（占 min(w,h) 比例）
const COLORS: [number, number, number][] = [
  [167, 139, 250],
  [34, 211, 238],
  [232, 121, 249],
  [244, 114, 182],
];

function makeParticles(): Particle[] {
  return Array.from({ length: 84 }, (_, i) => ({
    orbit: i % 3,
    r: ORBITS[i % 3] + (Math.random() - 0.5) * 0.05,
    speed: (0.00008 + Math.random() * 0.00018) * (Math.random() < 0.25 ? -1 : 1),
    phase: Math.random() * Math.PI * 2,
    size: 0.8 + Math.random() * 1.8,
    ci: Math.floor(Math.random() * COLORS.length),
    flare: 0,
  }));
}

/**
 * 每种颜色预渲染一张发光 sprite：84 个粒子每帧不再各建一个
 * radialGradient（渐变在 premultiplied 空间插值，配合 globalAlpha
 * 与原先「中心色 alpha*0.35 → 透明」逐像素等价）。
 */
function buildHaloSprite(color: [number, number, number]): HTMLCanvasElement {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, `rgba(${color[0]},${color[1]},${color[2]},1)`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return c;
}

/** 方案二：星核脉动——中心呼吸光核、三轨粒子绕行、扩散脉冲环 */
export default function NebulaCore() {
  const { motionOn } = useSettings();
  const mouse = useMouseParallax();
  const parts = useRef(makeParticles());
  const rings = useRef<{ r: number; alpha: number }[]>([]);
  const lastRing = useRef(0);
  const sprites = useRef<HTMLCanvasElement[] | null>(null);

  const ref = useArtLoop((ctx, w, h, t, dt) => {
    easeMouse(mouse.current);
    const cx = w / 2 + (mouse.current.x - 0.5) * 26;
    const cy = h / 2 + (mouse.current.y - 0.5) * 18;
    const R = Math.min(w, h);

    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    // 轨道细线
    for (const o of ORBITS) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      ctx.ellipse(cx, cy, R * o, R * o * 0.62, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 扩散脉冲环
    if (t - lastRing.current > 2400 && dt > 0) {
      rings.current.push({ r: R * 0.08, alpha: 0.32 });
      lastRing.current = t;
    }
    rings.current = rings.current.filter((ring) => ring.alpha > 0.01);
    for (const ring of rings.current) {
      if (dt > 0) {
        ring.r += dt * 0.055;
        ring.alpha *= Math.pow(0.9985, dt);
      }
      ctx.beginPath();
      ctx.strokeStyle = `rgba(167,139,250,${ring.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 绕行粒子
    if (!sprites.current) sprites.current = COLORS.map(buildHaloSprite);
    const halo = sprites.current;
    for (const p of parts.current) {
      if (dt > 0) {
        p.phase += p.speed * dt;
        if (p.flare > 0) p.flare -= dt / 900;
        else if (Math.random() < 0.00004) p.flare = 1;
      }
      const a = p.phase;
      const rx = R * p.r;
      const ry = R * p.r * 0.62;
      const x = cx + Math.cos(a) * rx * Math.cos(-0.35) - Math.sin(a) * ry * Math.sin(-0.35);
      const y = cy + Math.cos(a) * rx * Math.sin(-0.35) + Math.sin(a) * ry * Math.cos(-0.35);

      const flare = Math.max(0, p.flare);
      const size = p.size * (1 + flare * 2.4);
      const alpha = 0.5 + flare * 0.5;

      // 背光晕：预渲染 sprite 缩放 + globalAlpha（等价于原先的逐帧渐变）
      const hr = size * 4;
      ctx.globalAlpha = alpha * 0.35;
      ctx.drawImage(halo[p.ci], x - hr, y - hr, hr * 2, hr * 2);
      ctx.globalAlpha = 1;

      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 中心呼吸光核
    const breath = 1 + 0.08 * Math.sin(t / 850);
    const coreR = R * 0.11 * breath;
    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR);
    core.addColorStop(0, "rgba(244,214,255,0.85)");
    core.addColorStop(0.25, "rgba(232,121,249,0.5)");
    core.addColorStop(0.6, "rgba(124,58,237,0.22)");
    core.addColorStop(1, "rgba(124,58,237,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = "source-over";
  }, motionOn);

  return (
    <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
  );
}
