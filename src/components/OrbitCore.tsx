import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";

type Ring = {
  tilt: number;
  roll: number;
  size: number; // multiplier of core size
  dur: number;
  delay: number;
  dotAt: number; // degrees
  dotHue: string;
};

const RINGS: Ring[] = [
  { tilt: 68, roll: -14, size: 1.55, dur: 26, delay: 0, dotAt: 0, dotHue: "bg-cyan-300" },
  { tilt: 74, roll: 22, size: 1.9, dur: 38, delay: -12, dotAt: 140, dotHue: "bg-fuchsia-300" },
  { tilt: 80, roll: -38, size: 2.3, dur: 55, delay: -30, dotAt: 260, dotHue: "bg-amber-200" },
];

export default function OrbitCore() {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 40, damping: 18 });
  const sy = useSpring(my, { stiffness: 40, damping: 18 });
  const rotX = useTransform(sy, [-1, 1], [10, -10]);
  const rotY = useTransform(sx, [-1, 1], [-14, 14]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [mx, my]);

  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      style={{ perspective: "1400px" }}
      aria-hidden
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.82 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }}
        className="relative h-[30rem] w-[30rem] sm:h-[36rem] sm:w-[36rem]"
      >
        {/* ambient bloom */}
        <motion.div
          animate={{ opacity: [0.5, 0.9, 0.5] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-[-30%] rounded-full blur-[90px]"
          style={{
            background:
              "radial-gradient(circle, rgba(124,58,237,0.32) 0%, rgba(6,182,212,0.14) 45%, transparent 70%)",
          }}
        />

        {/* the core */}
        <div className="absolute inset-0 [transform:translateZ(0px)]">
          <div
            className="h-full w-full rounded-full"
            style={{
              background:
                "radial-gradient(circle at 34% 28%, rgba(255,255,255,0.9) 0%, rgba(196,181,253,0.55) 14%, rgba(124,58,237,0.42) 34%, rgba(6,182,212,0.22) 55%, rgba(5,5,11,0.05) 72%, transparent 78%)",
              boxShadow:
                "inset 0 0 90px rgba(255,255,255,0.12), inset -30px -40px 120px rgba(6,182,212,0.18), 0 0 130px rgba(124,58,237,0.3)",
            }}
          />
          {/* surface shimmer */}
          <motion.div
            animate={{ opacity: [0.25, 0.6, 0.25] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full"
            style={{
              background:
                "radial-gradient(circle at 62% 70%, rgba(244,114,182,0.28) 0%, transparent 42%)",
            }}
          />
        </div>

        {/* orbit rings */}
        {RINGS.map((r, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, delay: 0.5 + i * 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-1/2 left-1/2"
            style={{
              width: `${r.size * 100}%`,
              height: `${r.size * 100}%`,
              x: "-50%",
              y: "-50%",
              transform: `rotateX(${r.tilt}deg) rotateZ(${r.roll}deg)`,
              transformStyle: "preserve-3d",
            }}
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{
                duration: r.dur,
                repeat: Infinity,
                ease: "linear",
                delay: r.delay,
              }}
              className="relative h-full w-full rounded-full border border-white/12"
              style={{ boxShadow: "0 0 22px rgba(148,163,255,0.08) inset" }}
            >
              <span
                className={`absolute h-2.5 w-2.5 rounded-full ${r.dotHue} shadow-[0_0_14px_4px_currentColor] text-current`}
                style={{
                  top: "50%",
                  left: "-5px",
                  marginTop: "-5px",
                  transform: `rotate(${r.dotAt}deg) translateX(${(r.size / 2) * 50}%)`,
                  transformOrigin: "5px 5px",
                }}
              />
            </motion.div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
