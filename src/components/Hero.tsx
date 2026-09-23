import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";
import { navigate } from "../lib/router";
import { useSettings } from "../lib/settings";
import { KEYS } from "../lib/keys";
import { usePersisted } from "../lib/storage";
import StarDust from "./StarDust";
import AuroraVeil from "./hero/AuroraVeil";
import NebulaCore from "./hero/NebulaCore";
import StarRiver from "./hero/StarRiver";

const TITLE = ["每", "天", "进", "步", "一", "点", "点"];

const SCHEMES = [
  { key: "aurora", name: "极光帷幕", Art: AuroraVeil },
  { key: "core", name: "星核脉动", Art: NebulaCore },
  { key: "river", name: "星子长河", Art: StarRiver },
] as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.5 } },
};
const word = {
  hidden: { y: "115%", opacity: 0 },
  show: {
    y: "0%",
    opacity: 1,
    transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export default function Hero() {
  const ref = useRef<HTMLDivElement | null>(null);
  const { motionOn } = useSettings();
  const [schemeKey, setSchemeKey] = usePersisted<string>(KEYS.hero.key, "aurora");

  const idx = Math.max(
    0,
    SCHEMES.findIndex((s) => s.key === schemeKey)
  );
  const scheme = SCHEMES[idx];
  const Art = scheme.Art;

  const go = useCallback(
    (d: number) =>
      setSchemeKey(SCHEMES[(idx + d + SCHEMES.length) % SCHEMES.length].key),
    [idx, setSchemeKey]
  );

  // ←/→ 键盘切换背景方案（输入框/富文本内不拦截）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.isContentEditable
      )
        return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, go]);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const scrollOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const scrollScale = useTransform(scrollYProgress, [0, 1], [1, 0.94]);

  const scrollToDaily = () => {
    document
      .getElementById("daily")
      ?.scrollIntoView({ behavior: motionOn ? "smooth" : "auto" });
  };

  return (
    <section
      ref={ref}
      className="noise relative flex min-h-screen items-center justify-center overflow-hidden"
    >
      {/* 程序渲染背景：三方案交叉淡入 */}
      <div className="absolute inset-0">
        <AnimatePresence initial={false}>
          <motion.div
            key={scheme.key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <Art />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 压暗层：保证文字可读、和站点暗色基调衔接 */}
      <div className="absolute inset-0 bg-[#05050b]/20" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05050b]/55 via-[#05050b]/5 to-[#05050b]" />

      {/* 星尘叠层 */}
      <div className="absolute inset-0 opacity-25">
        <StarDust />
      </div>

      {/* bottom fade */}
      <div className="absolute inset-x-0 bottom-0 z-[5] h-40 bg-gradient-to-t from-[#05050b] to-transparent" />

      {/* 左右切换箭头 */}
      <button
        onClick={() => go(-1)}
        aria-label="上一个背景方案"
        className="glass absolute left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-white/50 transition-all duration-300 hover:scale-110 hover:border-white/30 hover:text-white md:left-6"
      >
        ‹
      </button>
      <button
        onClick={() => go(1)}
        aria-label="下一个背景方案"
        className="glass absolute right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-white/50 transition-all duration-300 hover:scale-110 hover:border-white/30 hover:text-white md:right-6"
      >
        ›
      </button>

      {/* content */}
      <motion.div
        style={{ opacity: scrollOpacity, scale: scrollScale }}
        className="relative z-10 flex w-full flex-col items-center px-6 text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="glass mb-8 flex items-center gap-2.5 rounded-full px-4 py-2"
        >
          <span className="relative flex h-1.5 w-1.5">
            <span
              className="absolute inline-flex h-full w-full rounded-full bg-emerald-400"
              style={{ animation: "pulse-ring 2s ease-out infinite" }}
            />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </span>
          <span className="text-xs font-medium tracking-widest text-white/70">
            六件小事 · 每天一次
          </span>
        </motion.div>

        <motion.h1
          variants={container}
          initial="hidden"
          animate="show"
          className="flex flex-wrap justify-center font-display text-5xl leading-none font-black tracking-tight text-white drop-shadow-[0_2px_24px_rgba(5,5,11,0.85)] sm:text-7xl md:text-8xl"
        >
          {TITLE.map((ch, i) => (
            <span key={i} className="overflow-hidden px-[0.02em] py-2">
              <motion.span variants={word} className="inline-block">
                {ch}
              </motion.span>
            </span>
          ))}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.15 }}
          className="mt-7 max-w-md text-sm leading-relaxed text-white/70 drop-shadow-[0_1px_12px_rgba(5,5,11,0.9)] sm:text-base"
        >
          勾掉它们的那一刻，你就比昨天的自己多走了一步。
          每一天的坚持，都让这颗星更亮一点。
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.3 }}
          className="mt-9 flex flex-wrap items-center justify-center gap-4"
        >
          <button
            onClick={scrollToDaily}
            className="animate-gradient rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-8 py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_rgba(124,58,237,0.4)] transition-transform duration-300 hover:scale-[1.03]"
          >
            开始今日打卡
          </button>
          <button
            onClick={() => navigate("year")}
            className="glass rounded-full px-8 py-3.5 text-sm font-medium text-white/80 transition-all duration-300 hover:border-white/30 hover:bg-white/10 hover:text-white"
          >
            看看我的轨迹 ↗
          </button>
        </motion.div>
      </motion.div>

      {/* 方案指示器（方案名 + 圆点，可直接点选） */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        className="absolute bottom-24 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2.5"
      >
        <span className="text-[10px] tracking-[0.35em] text-white/45 uppercase">
          {String(idx + 1).padStart(2, "0")} · {scheme.name}
        </span>
        <div className="flex items-center gap-2">
          {SCHEMES.map((s, i) => (
            <button
              key={s.key}
              onClick={() => setSchemeKey(s.key)}
              aria-label={`切换到${s.name}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === idx
                  ? "w-5 bg-white"
                  : "w-1.5 bg-white/25 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      </motion.div>

      {/* scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8 }}
        style={{ opacity: scrollOpacity }}
        className="absolute bottom-8 left-1/2 z-10 -translate-x-1/2"
      >
        <div className="flex h-11 w-6 items-start justify-center rounded-full border border-white/25 p-1.5">
          <motion.div
            animate={{ y: [0, 14, 0], opacity: [1, 0.15, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            className="h-1.5 w-1.5 rounded-full bg-white"
          />
        </div>
      </motion.div>
    </section>
  );
}
