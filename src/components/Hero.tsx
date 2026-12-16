import { motion, useScroll, useTransform } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { navigate } from "../lib/router";
import { useSettings } from "../lib/settings";
import FourSeasonsTrain, {
  SEASONS,
  TrainWhistle,
  type Season,
} from "./hero/FourSeasonsTrain";

// 首次进入等其它元素就位（延迟 0.5s）；换季时标题重新浮现，不再等待
const container = {
  hidden: {},
  show: (first: boolean) => ({
    transition: { staggerChildren: 0.055, delayChildren: first ? 0.5 : 0 },
  }),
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
  // 首屏从冬天开始；之后由列车自己上报（手动切换与 20 秒自动循环）
  const [season, setSeason] = useState<Season>("winter");
  const [titleShown, setTitleShown] = useState(false);

  const current = SEASONS.find((s) => s.key === season) ?? SEASONS[3];

  const go = useCallback((d: number) => {
    setSeason((s) => SEASONS[(SEASONS.findIndex((x) => x.key === s) + d + SEASONS.length) % SEASONS.length].key);
  }, []);

  // ←/→ 键盘换季（输入框/富文本内不拦截）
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
  }, [go]);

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
      {/* 四季列车：每 20 秒驶入下一季 */}
      <div className="absolute inset-0">
        <FourSeasonsTrain
          season={season}
          paused={!motionOn}
          onSeason={setSeason}
          hostRef={ref}
        />
      </div>

      {/* 压暗层：保证文字可读，上深下浅，尽量不遮列车 */}
      <div className="absolute inset-0 bg-[#05050b]/15" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05050b]/55 via-[#05050b]/5 to-[#05050b]/35" />

      {/* bottom fade：只留一条窄边，和下方深色页面接缝 */}
      <div className="absolute inset-x-0 bottom-0 z-[5] h-24 bg-gradient-to-t from-[#05050b] to-transparent" />

      {/* 按住车头鸣笛 */}
      <TrainWhistle hostRef={ref} />

      {/* 左右切换箭头 */}
      <button
        onClick={() => go(-1)}
        aria-label="上一个季节"
        className="glass absolute left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-white/50 transition-all duration-300 hover:scale-110 hover:border-white/30 hover:text-white md:left-6"
      >
        ‹
      </button>
      <button
        onClick={() => go(1)}
        aria-label="下一个季节"
        className="glass absolute right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-white/50 transition-all duration-300 hover:scale-110 hover:border-white/30 hover:text-white md:right-6"
      >
        ›
      </button>

      {/* content */}
      <motion.div
        style={{ opacity: scrollOpacity, scale: scrollScale }}
        className="relative z-10 flex w-full flex-col items-center px-6 text-center"
      >
        <motion.h1
          key={season}
          custom={!titleShown}
          variants={container}
          initial="hidden"
          animate="show"
          onAnimationComplete={() => setTitleShown(true)}
          className="flex flex-wrap justify-center font-display text-5xl leading-none font-black tracking-tight text-white drop-shadow-[0_2px_24px_rgba(5,5,11,0.85)] sm:text-7xl md:text-8xl"
        >
          {current.title.split("").map((ch, i) => (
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
          className="mt-7 max-w-md text-sm leading-relaxed text-white/85 drop-shadow-[0_1px_12px_rgba(5,5,11,0.9)] sm:text-base"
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
            style={{
              borderColor: `${current.glow}80`,
              boxShadow: `0 0 26px ${current.glow}4d`,
            }}
            className="glass rounded-full px-8 py-3.5 text-sm font-semibold text-white transition-all duration-300 hover:scale-[1.03] hover:bg-white/10"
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

      {/* 当前季节 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
        className="absolute bottom-8 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2"
      >
        <span className="text-[10px] text-white/45">按住车头可以鸣笛</span>
        <span className="text-[10px] tracking-[0.35em] whitespace-nowrap text-white/60 uppercase">
          {current.cn} · {current.en}
        </span>
      </motion.div>
    </section>
  );
}
