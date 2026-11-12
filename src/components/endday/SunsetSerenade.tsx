import { useEffect, useRef } from "react";

type Star = { x: number; y: number; r: number; ph: number; sp: number };
type Cloud = { x: number; y: number; w: number; h: number; speed: number; a: number };
type Bird = { x: number; y: number; vx: number; ph: number };
type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number };

function makeStars(w: number, h: number): Star[] {
  return Array.from({ length: 140 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h * 0.72,
    r: 0.5 + Math.random() * 1.3,
    ph: Math.random() * Math.PI * 2,
    sp: 0.0008 + Math.random() * 0.002,
  }));
}

function makeClouds(w: number, h: number): Cloud[] {
  return Array.from({ length: 6 }, (_, i) => ({
    x: Math.random() * w,
    y: h * (0.18 + Math.random() * 0.32),
    w: w * (0.16 + Math.random() * 0.22),
    h: h * (0.035 + Math.random() * 0.04),
    speed: (0.004 + Math.random() * 0.008) * (i % 2 === 0 ? 1 : -1),
    a: 0.1 + Math.random() * 0.14,
  }));
}

function makeBirds(): Bird[] {
  return Array.from({ length: 3 }, (_, i) => ({
    x: -60 - i * 120,
    y: 0.24 + Math.random() * 0.14,
    vx: 0.14 + Math.random() * 0.08,
    ph: Math.random() * Math.PI * 2,
  }));
}

/**
 * 预渲染一枚纤细的残月精灵：
 * - 柔和的明暗界线（咬口用渐变橡皮擦，边缘不是硬切）
 * - 亮缘带淡淡的月面纹理与暖光
 * - 暗面有一圈极淡的地照轮廓（青蓝色），像真实夜空里的月亮
 */
function buildMoonSprite(mr: number) {
  const size = Math.ceil(mr * 2) + 12;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  // 满月本体：暖白 → 淡金
  const body = g.createRadialGradient(
    cx - mr * 0.25,
    cy + mr * 0.2,
    mr * 0.1,
    cx,
    cy,
    mr
  );
  body.addColorStop(0, "#fffef5");
  body.addColorStop(0.55, "#fdf0c0");
  body.addColorStop(1, "#ecd492");
  g.fillStyle = body;
  g.beginPath();
  g.arc(cx, cy, mr, 0, Math.PI * 2);
  g.fill();

  // 月面纹理：极淡，只留在亮缘（左侧）
  g.fillStyle = "rgba(168,138,88,0.20)";
  for (const [dx, dy, dr] of [
    [-0.42, 0.1, 0.12],
    [-0.3, 0.38, 0.09],
    [-0.5, -0.22, 0.07],
    [-0.18, -0.42, 0.06],
  ]) {
    g.beginPath();
    g.arc(cx + dx * mr, cy + dy * mr, dr * mr, 0, Math.PI * 2);
    g.fill();
  }

  // 柔和咬口（右上方向），渐变橡皮擦 → 明暗界线带羽化
  const biteX = cx + mr * 0.46;
  const biteY = cy - mr * 0.12;
  const biteR = mr * 0.88;
  const bite = g.createRadialGradient(biteX, biteY, 0, biteX, biteY, biteR);
  bite.addColorStop(0, "rgba(0,0,0,1)");
  bite.addColorStop(0.72, "rgba(0,0,0,1)");
  bite.addColorStop(1, "rgba(0,0,0,0)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = bite;
  g.beginPath();
  g.arc(biteX, biteY, biteR, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = "source-over";

  // 地照：暗面一圈极淡的青蓝轮廓
  g.strokeStyle = "rgba(186,200,255,0.14)";
  g.lineWidth = Math.max(1, mr * 0.03);
  g.beginPath();
  g.arc(cx, cy, mr - g.lineWidth / 2, 0, Math.PI * 2);
  g.stroke();

  return c;
}

/** 方案 日落星起：云散、日落、海面余晖、飞鸟归巢、星星次第点亮、流星与月牙 */
export default function SunsetSerenade() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars: Star[] = [];
    let clouds: Cloud[] = [];
    let meteors: Meteor[] = [];
    const birds = makeBirds();
    let lastMeteor = 0;
    let moonSprite: HTMLCanvasElement | null = null;

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = makeStars(w, h);
      clouds = makeClouds(w, h);
      moonSprite = buildMoonSprite(Math.min(w, h) * 0.055);
    };
    resize();

    const DUR = 7000; // 整场日落放慢，与容器调度一致（含余量）
    const horizon = h * 0.72;
    const start = performance.now();
    let last = start;

    const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const ease = (p: number) => 1 - Math.pow(1 - clamp01(p), 2.2);

    const tick = (t: number) => {
      const dt = Math.min(50, t - last);
      last = t;
      const p = clamp01((t - start) / DUR);
      const dusk = 1 - ease(p); // 1=暮色 0=夜

      // 天空
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, `rgb(${Math.round(lerp(43, 6, 1 - dusk))},${Math.round(lerp(20, 5, 1 - dusk))},${Math.round(lerp(84, 14, 1 - dusk))})`);
      sky.addColorStop(0.55, `rgba(${Math.round(lerp(109, 22, 1 - dusk))},${Math.round(lerp(40, 14, 1 - dusk))},${Math.round(lerp(217, 44, 1 - dusk))},${lerp(0.95, 0.85, 1 - dusk)})`);
      sky.addColorStop(1, `rgba(${Math.round(lerp(250, 10, 1 - dusk))},${Math.round(lerp(145, 9, 1 - dusk))},${Math.round(lerp(63, 18, 1 - dusk))},0.95)`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 云：随入夜淡去
      const cloudFade = Math.pow(dusk, 1.4);
      if (cloudFade > 0.02) {
        for (const c of clouds) {
          c.x += c.speed * dt;
          if (c.x > w + c.w) c.x = -c.w;
          if (c.x < -c.w) c.x = w + c.w;
          const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.w / 2);
          const cr = Math.round(lerp(252, 255, 0.3));
          g.addColorStop(0, `rgba(${cr},${Math.round(lerp(191, 220, 0.5))},${Math.round(lerp(160, 235, 0.5))},${c.a * cloudFade})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(1, (c.h * 2) / c.w);
          ctx.beginPath();
          ctx.arc(0, 0, c.w / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 太阳
      const sunY = lerp(h * 0.5, horizon + h * 0.24, ease(p * 1.05));
      const sunR = Math.min(w, h) * 0.09;
      const sunGlow = ctx.createRadialGradient(w / 2, sunY, sunR * 0.3, w / 2, sunY, sunR * 5);
      sunGlow.addColorStop(0, `rgba(253,224,71,${0.75 * dusk})`);
      sunGlow.addColorStop(0.4, `rgba(249,115,22,${0.3 * dusk})`);
      sunGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(w / 2, sunY, sunR * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(254,243,199,${clamp01(dusk * 1.3)})`;
      ctx.beginPath();
      ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // 海面
      const sea = ctx.createLinearGradient(0, horizon, 0, h);
      sea.addColorStop(0, `rgba(${Math.round(lerp(60, 10, 1 - dusk))},${Math.round(lerp(26, 10, 1 - dusk))},${Math.round(lerp(70, 24, 1 - dusk))},1)`);
      sea.addColorStop(1, "#05050b");
      ctx.fillStyle = sea;
      ctx.fillRect(0, horizon, w, h - horizon);

      // 海面余晖倒影：太阳下方的一条光路
      const refA = dusk * 0.55;
      if (refA > 0.01) {
        const col = ctx.createLinearGradient(0, horizon, 0, h);
        col.addColorStop(0, `rgba(251,191,36,${refA})`);
        col.addColorStop(0.5, `rgba(249,115,22,${refA * 0.35})`);
        col.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = col;
        const wob = Math.sin(t * 0.0015) * sunR * 0.2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - sunR * 0.9, horizon);
        ctx.lineTo(w / 2 + sunR * 0.9, horizon);
        ctx.lineTo(w / 2 + sunR * (1.9 + wob), h);
        ctx.lineTo(w / 2 - sunR * (1.9 - wob), h);
        ctx.closePath();
        ctx.fill();
        // 波光碎片
        for (let i = 0; i < 14; i++) {
          const ry = horizon + ((i * 37 + (t * 0.01) % 37) % (h - horizon));
          const rw = sunR * (0.4 + Math.sin(t * 0.002 + i * 1.7) * 0.35);
          ctx.fillStyle = `rgba(253,224,71,${refA * 0.5 * (1 - (ry - horizon) / (h - horizon))})`;
          ctx.fillRect(w / 2 - rw / 2 + Math.sin(t * 0.001 + i) * 12, ry, rw, 1.5);
        }
      }

      // 地平线光带
      const glowLine = ctx.createLinearGradient(0, horizon - 22, 0, horizon + 26);
      glowLine.addColorStop(0, `rgba(251,191,36,${0.45 * dusk})`);
      glowLine.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glowLine;
      ctx.fillRect(0, horizon - 22, w, 48);

      // 归鸟：只在暮色未尽时飞过
      if (dusk > 0.25) {
        ctx.strokeStyle = `rgba(24,10,36,${clamp01((dusk - 0.25) * 1.4)})`;
        ctx.lineWidth = 1.6;
        for (const b of birds) {
          b.x += b.vx * dt;
          const by = b.y * h + Math.sin(t * 0.002 + b.ph) * 6;
          const flap = Math.sin(t * 0.012 + b.ph) * 3;
          if (b.x > w + 60) continue;
          ctx.beginPath();
          ctx.moveTo(b.x - 7, by - flap);
          ctx.quadraticCurveTo(b.x, by + 2, b.x + 0.5, by);
          ctx.quadraticCurveTo(b.x + 0.5, by + 2, b.x + 7, by - flap);
          ctx.stroke();
        }
      }

      // 星星
      const starP = clamp01((p - 0.42) / 0.5);
      if (starP > 0) {
        for (const s of stars) {
          const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
          const a = starP * tw;
          if (a <= 0.02) continue;
          ctx.fillStyle = `rgba(255,255,255,${a * 0.85})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 流星：夜幕后偶有划过
      if (p > 0.7 && t - lastMeteor > 1500) {
        lastMeteor = t;
        meteors.push({
          x: w * (0.3 + Math.random() * 0.6),
          y: h * (0.05 + Math.random() * 0.25),
          vx: -(0.35 + Math.random() * 0.25),
          vy: 0.16 + Math.random() * 0.1,
          life: 0,
          max: 620,
        });
      }
      meteors = meteors.filter((m) => m.life < m.max);
      for (const m of meteors) {
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const fade = 1 - m.life / m.max;
        const tailX = m.x - m.vx * 220;
        const tailY = m.y - m.vy * 220;
        const g = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        g.addColorStop(0, `rgba(255,255,255,${0.85 * fade})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }

      // 月牙升起（预渲染精灵：柔界线残月 + 地照轮廓）
      const moonP = clamp01((p - 0.5) / 0.5);
      if (moonP > 0 && moonSprite) {
        const mx = w * 0.78;
        const my = lerp(h * 0.95, h * 0.2, ease(moonP));
        const mr = Math.min(w, h) * 0.055;
        // 双层光晕：内层贴亮缘（左下）暖而聚，外层宽而淡
        const lx = mx - mr * 0.35;
        const ly = my + mr * 0.15;
        const inner = ctx.createRadialGradient(lx, ly, mr * 0.2, lx, ly, mr * 1.8);
        inner.addColorStop(0, `rgba(255,244,200,${0.5 * moonP})`);
        inner.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.arc(lx, ly, mr * 1.8, 0, Math.PI * 2);
        ctx.fill();
        const outer = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.6);
        outer.addColorStop(0, `rgba(253,230,138,${0.16 * moonP})`);
        outer.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = moonP;
        ctx.drawImage(
          moonSprite,
          mx - moonSprite.width / 2,
          my - moonSprite.height / 2
        );
        ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // resize 防抖：每次都会重建星星/云/月牙精灵，拖拽窗口时别每秒做几十次
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
