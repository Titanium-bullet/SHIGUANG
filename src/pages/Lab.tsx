import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import Showcase from "../components/Showcase";
import WaterPalette from "../components/water-palette/WaterPalette";

function Header() {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", "24%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], ["0%", "60%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <header
      ref={ref}
      className="noise relative flex h-[46vh] min-h-[360px] items-center justify-center overflow-hidden"
    >
      <motion.img
        src={`${import.meta.env.BASE_URL}images/work-1.jpg`}
        alt=""
        style={{ y: imgY }}
        className="absolute inset-0 h-[124%] w-full object-cover opacity-60"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05050b]/85 via-[#05050b]/40 to-[#05050b]" />
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute left-1/4 top-0 h-56 w-96 rounded-full bg-violet-600/20 blur-[100px]" />
      <div className="pointer-events-none absolute right-1/4 bottom-0 h-56 w-96 rounded-full bg-cyan-500/15 blur-[100px]" />

      <motion.div
        style={{ y: contentY, opacity: fade }}
        className="relative z-10 flex flex-col items-center px-6 text-center"
      >
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mb-4 text-xs tracking-[0.4em] text-cyan-300/70 uppercase"
        >
          The Lab
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-5xl font-black tracking-tight text-white drop-shadow-[0_2px_24px_rgba(5,5,11,0.9)] sm:text-6xl"
        >
          实验<span className="text-gradient animate-gradient">室</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.45 }}
          className="mt-5 max-w-md text-sm leading-relaxed text-white/55"
        >
          记录想法、安排待办、给未来的自己写信、复盘一天、捕捉心情、种下愿望——
          六枚小工具，藏在下面六张图里。
        </motion.p>
      </motion.div>
    </header>
  );
}

/** 页面底部的彩蛋小游戏：调·色盘 */
function PaletteSection() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 pb-28 pt-6">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.7 }}
        className="mb-10 flex flex-wrap items-end justify-between gap-6"
      >
        <div>
          <p className="mb-3 text-xs tracking-[0.4em] text-white/35 uppercase">
            彩蛋 · SHIGUANG PALETTE
          </p>
          <h2 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
            拾光<span className="text-gradient animate-gradient">调色盘</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          圆盘上六格颜料、两支试管。点颜料装杯、拖到盘心倒入，蓝加黄是绿——
          空管还能把颜色吸回去，调出的色码一键复制。
        </p>
      </motion.div>
      <WaterPalette />
    </section>
  );
}

export default function Lab() {
  return (
    <>
      <Header />
      <Showcase />
      <PaletteSection />
    </>
  );
}
