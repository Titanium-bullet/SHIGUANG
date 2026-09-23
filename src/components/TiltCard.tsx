import { motion, useMotionTemplate, useMotionValue, useSpring } from "framer-motion";
import type { ReactNode } from "react";

/** "#a78bfa" -> "167,139,250"，用于拼接 rgba */
export function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

type Props = {
  children: ReactNode;
  className?: string;
  /** 悬停光圈的主题色（hex），默认白色 */
  glowColor?: string;
  style?: React.CSSProperties;
};

export default function TiltCard({ children, className = "", glowColor, style }: Props) {
  const mx = useMotionValue(50);
  const my = useMotionValue(50);

  const rx = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });

  const rgb = glowColor ? hexToRgb(glowColor) : "255,255,255";
  const glow = useMotionTemplate`radial-gradient(340px circle at ${mx}% ${my}%, rgba(${rgb},0.20), transparent 65%)`;

  const handle = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    mx.set(px * 100);
    my.set(py * 100);
    ry.set((px - 0.5) * 16);
    rx.set(-(py - 0.5) * 16);
  };

  const reset = () => {
    rx.set(0);
    ry.set(0);
    mx.set(50);
    my.set(50);
  };

  return (
    <motion.div
      onMouseMove={handle}
      onMouseLeave={reset}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900, ...style }}
      className={`group glass relative overflow-hidden rounded-3xl p-7 transition-colors duration-300 hover:border-white/20 ${className}`}
    >
      <motion.div
        style={{ background: glow }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div style={{ transform: "translateZ(40px)" }} className="relative">
        {children}
      </div>
    </motion.div>
  );
}
