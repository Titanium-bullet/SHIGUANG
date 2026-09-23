import { useEffect, useState } from "react";

const CYCLE = 13000;
const PHASES: { at: number; label: string }[] = [
  { at: 0, label: "吸气" },
  { at: 3900, label: "停一下" },
  { at: 5980, label: "呼气" },
  { at: 11960, label: "停一下" },
];

export default function BreathingOrb({ active = true }: { active?: boolean }) {
  const [label, setLabel] = useState("吸气");

  useEffect(() => {
    if (!active) return;
    const start = performance.now();
    const id = window.setInterval(() => {
      const t = (performance.now() - start) % CYCLE;
      let current = PHASES[0].label;
      for (const p of PHASES) if (t >= p.at) current = p.label;
      setLabel(current);
    }, 200);
    return () => window.clearInterval(id);
  }, [active]);

  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-14 w-14 place-items-center">
        <div className="absolute inset-0 rounded-full bg-white/7" />
        <div
          className="breath-core absolute inset-0 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, rgba(236,241,232,0.9), rgba(143,181,168,0.84) 55%, rgba(120,151,171,0.62))",
            boxShadow: "0 0 28px 8px rgba(143,181,168,0.3)",
            animationPlayState: active ? "running" : "paused",
          }}
        />
      </div>
      <div className="leading-tight">
        <p className="text-[11px] tracking-[0.25em] text-stone-500">BREATHE</p>
        <p className="text-sm text-stone-300/90 transition-all duration-500">跟着光 {label}</p>
      </div>
    </div>
  );
}
