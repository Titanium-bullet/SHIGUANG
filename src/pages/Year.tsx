import { motion, useScroll, useSpring } from "framer-motion";
import { useRef } from "react";
import CalendarBoard from "../components/calendar/CalendarBoard";
import StarDust from "../components/StarDust";
import MonthNode from "../components/year/MonthNode";
import { useYear } from "../lib/year";

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function yearProgress(now: Date) {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear() + 1, 0, 1).getTime();
  return Math.round(((now.getTime() - start) / (end - start)) * 100);
}

function Header() {
  const { year, total, monthsLogged } = useYear();
  const pct = yearProgress(new Date());

  const chips = [
    { k: "条进展", v: total },
    { k: "个月有记录", v: `${monthsLogged}/12` },
    { k: "年已走过", v: `${pct}%` },
  ];

  return (
    <header className="relative overflow-hidden px-6 pt-32 pb-16">
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[26rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-950/40 blur-[130px]" />

      <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mb-4 text-xs tracking-[0.4em] text-cyan-300/70 uppercase"
        >
          Annual Timeline
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-7xl font-black tracking-tight sm:text-8xl"
        >
          <span className="text-gradient animate-gradient">{year}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4 }}
          className="mt-6 max-w-md text-sm leading-relaxed text-white/50"
        >
          一棵会生长的树，十二个月是它的十二个节点。
          把每个月的重要进展记在枝头，年底回看，满树都是你来过的痕迹。
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.55 }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          {chips.map((c) => (
            <div
              key={c.k}
              className="glass flex items-baseline gap-2 rounded-full px-4 py-2"
            >
              <span className="text-lg font-semibold tabular-nums text-white">{c.v}</span>
              <span className="text-[11px] text-white/40">{c.k}</span>
            </div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.7 }}
          className="mt-8 h-1 w-full max-w-md overflow-hidden rounded-full bg-white/8"
        >
          <motion.div
            initial={{ width: "0%" }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 1.6, delay: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="animate-gradient h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400"
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-10 flex items-center gap-2 text-xs text-white/35"
        >
          下滑，看这一年如何生长
          <motion.span
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          >
            ↓
          </motion.span>
        </motion.p>
      </div>
    </header>
  );
}

export default function Year() {
  const treeRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: treeRef,
    offset: ["start 0.72", "end 0.65"],
  });
  const grow = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });

  const currentMonth = new Date().getMonth() + 1;

  return (
    <>
      <Header />

      <div ref={treeRef} className="relative mx-auto max-w-5xl px-6 pb-10">
        {/* 星尘背景 */}
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <StarDust />
        </div>

        {/* 主干基线 */}
        <div className="absolute top-0 bottom-0 left-5 w-px -translate-x-1/2 bg-white/8 md:left-1/2" />
        {/* 随滚动生长的主干 */}
        <motion.div
          style={{ scaleY: grow }}
          className="absolute top-0 bottom-0 left-5 w-[2px] -translate-x-1/2 origin-top bg-gradient-to-b from-violet-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_14px_rgba(167,139,250,0.55)] md:left-1/2"
        />

        <div className="relative space-y-16 md:space-y-24">
          {MONTHS.map((m) => (
            <MonthNode
              key={m}
              month={m}
              isCurrent={m === currentMonth}
              isFuture={m > currentMonth}
            />
          ))}
        </div>

        <div className="relative flex justify-center pt-20">
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1 }}
            className="text-xs tracking-[0.3em] text-white/30"
          >
            ✦ {new Date().getFullYear()} 的故事还在继续 ✦
          </motion.p>
        </div>
      </div>

      {/* 月历：打卡足迹 + 计划/截止/备忘 */}
      <CalendarBoard />
    </>
  );
}
