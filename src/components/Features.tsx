import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useHabits } from "../lib/habits";
import { useMember } from "../lib/membership";
import { navigate } from "../lib/router";
import { toast } from "../lib/toast";
import HabitEditor from "./plus/HabitEditor";
import TiltCard from "./TiltCard";

const PRAISE = [
  "漂亮，第一颗棋子落下了",
  "继续保持，状态在往上走",
  "这就是复利开始的样子",
  "干得漂亮，别停",
];

export default function Features() {
  const { done, toggle, reset, defs } = useHabits();
  const { isPlus } = useMember();
  const [editorOpen, setEditorOpen] = useState(false);
  const count = done.length;
  const all = count === defs.length;
  const pct = count / defs.length;

  const onToggle = (id: string, title: string) => {
    const was = done.includes(id);
    toggle(id);
    if (!was) {
      const next = count + 1;
      if (next === defs.length) toast("全部完成 —— 今天是满分的一天 🏆");
      else toast(`${title} ✓ ${PRAISE[next % PRAISE.length]}`);
    }
  };

  return (
    <section id="daily" className="noise relative mx-auto max-w-6xl px-6 py-28">
      <div className="grid-lines pointer-events-none absolute inset-0 -z-10 opacity-30" />

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.7 }}
        className="mb-14"
      >
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="mb-4 text-xs tracking-[0.4em] text-cyan-300/70 uppercase">
              Daily Ritual
            </p>
            <h2 className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl">
              今天<span className="text-gradient animate-gradient">必做的六件事</span>
              <button
                onClick={() =>
                  isPlus ? setEditorOpen(true) : navigate("new")
                }
                aria-label="客制化六件事"
                title={isPlus ? "客制化六件事（Plus）" : "客制化是拾光Plus 权益，点击了解"}
                className="ml-3 inline-flex translate-y-[-2px] items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 align-middle text-xs transition-all hover:border-violet-300/40 hover:text-violet-200"
              >
                ✎ 客制化{!isPlus && <span className="text-[9px] text-amber-300/80">Plus</span>}
              </button>
            </h2>
          </div>

          {/* progress ring */}
          <div className="flex items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />
                <defs>
                  <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#a78bfa" />
                    <stop offset="50%" stopColor="#e879f9" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>
                <motion.circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#ring)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  initial={false}
                  animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - pct) }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    filter: "drop-shadow(0 0 8px rgba(167,139,250,0.7))",
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tabular-nums text-white">
                  {count}
                  <span className="text-sm text-white/35">/{defs.length}</span>
                </span>
                <span className="text-[10px] tracking-widest text-white/35">
                  {Math.round(pct * 100)}%
                </span>
              </div>
            </div>

            <div className="min-w-[7rem]">
              <p className="text-sm font-medium text-white/80">
                {all
                  ? "🏆 全勤达成"
                  : count === 0
                    ? "还没有开始"
                    : count >= 4
                      ? "状态很稳"
                      : "正在推进"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/40">
                {all
                  ? "六件事全部完成，去休息吧。"
                  : `还差 ${defs.length - count} 件就能满分`}
              </p>
              {count > 0 && (
                <button
                  onClick={reset}
                  className="mt-2 text-[11px] text-white/30 transition-colors hover:text-rose-300"
                >
                  清空今日记录
                </button>
              )}
            </div>
          </div>
        </div>

        {/* segmented bar */}
        <div className="mt-8 flex gap-1.5">
          {defs.map((h, i) => (
            <div
              key={h.id}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8"
            >
              <motion.div
                initial={false}
                animate={{ width: done.includes(h.id) ? "100%" : "0%" }}
                transition={{
                  duration: 0.6,
                  delay: i * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="h-full rounded-full"
                style={{ background: `linear-gradient(90deg, ${h.glow}, ${h.glow}aa)` }}
              />
            </div>
          ))}
        </div>
      </motion.div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {defs.map((h, i) => {
          const isDone = done.includes(h.id);
          return (
            <motion.div
              key={h.id}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: (i % 3) * 0.1 }}
            >
              <TiltCard
                glowColor={h.glow}
                className="h-full"
                style={
                  isDone
                    ? { borderColor: `${h.glow}38`, transition: "border-color 0.5s" }
                    : undefined
                }
              >
                {/* 完成光晕：从勾选按钮一角柔和散开 */}
                <AnimatePresence>
                  {isDone && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.8 }}
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(300px circle at 84% 6%, ${h.glow}24, transparent 60%)`,
                      }}
                    />
                  )}
                </AnimatePresence>

                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${h.tint} text-xl transition-all duration-500`}
                    style={
                      isDone
                        ? { boxShadow: `0 0 24px ${h.glow}55` }
                        : undefined
                    }
                  >
                    <span style={{ color: isDone ? h.glow : undefined }}>{h.icon}</span>
                  </div>

                  {/* 勾选按钮：主题色光环涟漪 + 弹性对勾 */}
                  <button
                    onClick={() => onToggle(h.id, h.title)}
                    aria-label={isDone ? "取消完成" : "标记完成"}
                    aria-pressed={isDone}
                    style={
                      isDone
                        ? {
                            borderColor: h.glow,
                            backgroundColor: h.glow,
                            boxShadow: `0 0 18px ${h.glow}66`,
                          }
                        : undefined
                    }
                    className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-500 ${
                      isDone
                        ? "text-[#05050b]"
                        : "border-white/20 text-transparent hover:border-white/45 hover:bg-white/5"
                    }`}
                  >
                    <AnimatePresence>
                      {isDone && (
                        <motion.span
                          key="ripple"
                          initial={{ boxShadow: `0 0 0 0 ${h.glow}90` }}
                          animate={{ boxShadow: `0 0 0 18px ${h.glow}00` }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 1, ease: "easeOut" }}
                          className="absolute inset-0 rounded-full"
                        />
                      )}
                    </AnimatePresence>

                    {isDone ? (
                      <motion.svg
                        viewBox="0 0 24 24"
                        className="relative h-5 w-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={3.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <motion.path
                          d="M4.5 12.5 10 18 19.5 7"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{
                            duration: 0.45,
                            delay: 0.08,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        />
                      </motion.svg>
                    ) : (
                      <span className="relative text-white/0 transition-colors duration-200 group-hover:text-white/40">
                        ✓
                      </span>
                    )}
                  </button>
                </div>

                <h3
                  className={`relative mt-5 text-lg font-semibold transition-opacity duration-500 ${
                    isDone ? "opacity-60" : "text-white"
                  } ${isDone ? "line-through" : ""}`}
                  style={
                    isDone
                      ? { textDecorationColor: h.glow, textDecorationThickness: "1.5px" }
                      : undefined
                  }
                >
                  {h.title}
                </h3>

                <p className="relative mt-2.5 text-sm leading-relaxed text-white/50">
                  {h.desc}
                </p>

                <div className="relative mt-6 flex items-center justify-between">
                  <span className="text-xs tracking-widest text-white/30">
                    0{i + 1}
                  </span>
                  <AnimatePresence mode="wait">
                    {isDone ? (
                      <motion.span
                        key="done"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="rounded-full px-2.5 py-1 text-[11px] font-medium"
                        style={{
                          color: h.glow,
                          backgroundColor: `${h.glow}22`,
                          boxShadow: `inset 0 0 0 1px ${h.glow}44`,
                        }}
                      >
                        已完成
                      </motion.span>
                    ) : (
                      <motion.span
                        key="todo"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="text-[11px] text-white/30"
                      >
                        待完成
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                <div className="relative mt-4 h-px w-full overflow-hidden bg-white/8">
                  <motion.div
                    initial={false}
                    animate={{ width: isDone ? "100%" : "0%" }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${h.glow})`,
                    }}
                  />
                </div>

                <p className="relative mt-3 text-[11px] leading-relaxed text-white/25">
                  {h.why}
                </p>
              </TiltCard>
            </motion.div>
          );
        })}
      </div>

      <HabitEditor open={editorOpen} onClose={() => setEditorOpen(false)} />
    </section>
  );
}
