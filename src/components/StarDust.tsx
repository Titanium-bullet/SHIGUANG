import { useEffect, useRef } from "react";
import { useSettings } from "../lib/settings";

type Star = {
  fx: number;
  fy: number;
  r: number;
  base: number;
  tw: number;
  ph: number;
  tint: string | null;
};

type Meteor = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
};

const TINTS = ["rgba(165,243,252,", "rgba(196,181,253,", "rgba(249,168,212,"];

function makeStars(): Star[] {
  return Array.from({ length: 110 }, () => ({
    fx: Math.random(),
    fy: Math.random(),
    r: Math.random() * 1.3 + 0.4,
    base: Math.random() * 0.45 + 0.25,
    tw: Math.random() * 0.002 + 0.0006,
    ph: Math.random() * Math.PI * 2,
    tint: Math.random() < 0.2 ? TINTS[Math.floor(Math.random() * 3)] : null,
  }));
}

export default function StarDust() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const elapsed = useRef(0);
  const { motionOn } = useSettings();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const stars = makeStars();
    let meteor: Meteor | null = null;
    let nextMeteor = 3500 + Math.random() * 4000;

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        const a = s.base * (0.55 + 0.45 * Math.sin(t * s.tw + s.ph));
        ctx.beginPath();
        ctx.fillStyle = s.tint ? `${s.tint}${a})` : `rgba(255,255,255,${a})`;
        ctx.arc(s.fx * w, s.fy * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (meteor) {
        const m = meteor;
        m.x += m.vx;
        m.y += m.vy;
        m.life++;
        const fade = 1 - m.life / m.max;
        if (fade <= 0 || m.y > h || m.x < -80) {
          meteor = null;
          nextMeteor = t + 6000 + Math.random() * 7000;
        } else {
          const tailX = m.x - m.vx * 14;
          const tailY = m.y - m.vy * 14;
          const g = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          g.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.beginPath();
          ctx.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
          ctx.shadowBlur = 8;
          ctx.shadowColor = "rgba(186,230,253,0.9)";
          ctx.arc(m.x, m.y, 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      } else if (t > nextMeteor) {
        meteor = {
          x: w * (0.15 + Math.random() * 0.75),
          y: h * (0.05 + Math.random() * 0.2),
          vx: -(3 + Math.random() * 2.5),
          vy: 2 + Math.random() * 1.4,
          life: 0,
          max: 80,
        };
      }
    };

    const onResize = () => {
      resize();
      if (!motionOn) draw(elapsed.current);
    };

    resize();
    window.addEventListener("resize", onResize);

    if (!motionOn) {
      draw(elapsed.current);
    } else {
      let last = performance.now();
      const tick = (t: number) => {
        elapsed.current += t - last;
        last = t;
        draw(elapsed.current);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [motionOn]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
