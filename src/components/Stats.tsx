import { animate, motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useHabits } from "../lib/habits";

function Counter({
  to,
  suffix = "",
}: {
  to: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const [v, setV] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (x) => setV(Math.round(x)),
    });
    return () => c.stop();
  }, [inView, to]);

  return (
    <span ref={ref} className="text-gradient animate-gradient tabular-nums">
      {v}
      {suffix}
    </span>
  );
}

export default function Stats() {
  const { done, streak, totalDone, bestDay, log , defs } = useHabits();
  const todayCount = done.length;
  const days = Object.keys(log).length;
  const perfectDays = Object.values(log).filter(
    (v) => v.length === defs.length
  ).length;

  const DATA = [
    { n: todayCount, suffix: `/${defs.length}`, label: "今日完成", key: "t" },
    { n: streak, suffix: " 天", label: "连续坚持", key: "s" },
    { n: totalDone, suffix: "", label: "累计打勾", key: "a" },
    { n: perfectDays, suffix: " 天", label: "满分日", key: "p" },
  ];

  return (
    <section id="stats" className="relative overflow-hidden py-24">
      <div
        className="animate-blob absolute left-1/2 top-1/2 h-[26rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[130px]"
        style={{ background: "radial-gradient(circle, #4c1d95, transparent 70%)" }}
      />

      <div className="relative mx-auto max-w-5xl px-6">
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-10 text-center text-xs tracking-[0.4em] text-white/40 uppercase"
        >
          Your Progress
        </motion.p>

        <div className="grid grid-cols-2 gap-y-14 md:grid-cols-4">
          {DATA.map((d, i) => (
            <motion.div
              key={d.key}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="text-center"
            >
              <div className="text-4xl font-semibold sm:text-5xl">
                <Counter to={d.n} suffix={d.suffix} />
              </div>
              <p className="mt-3 text-xs tracking-[0.25em] text-white/40 uppercase">
                {d.label}
              </p>
            </motion.div>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-14 text-center text-sm text-white/35"
        >
          {days === 0 ? (
            "还没有记录 —— 从上面任意一件事开始，第一天就这么诞生了。"
          ) : (
            <>
              已经记录了{" "}
              <span className="text-white/70">{days}</span> 天，
              最好的一天完成了{" "}
              <span className="text-white/70">{bestDay}</span> 件事。
              {streak >= 3 && (
                <>
                  {" "}
                  <span className="text-emerald-300">
                    连续 {streak} 天没断过，别在今天停下。
                  </span>
                </>
              )}
            </>
          )}
        </motion.p>
      </div>
    </section>
  );
}
