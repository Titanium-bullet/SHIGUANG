import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import CalmTetris from "../components/calm-tetris/CalmTetris";
import Flow from "../components/playground/Flow";
import Goals from "../components/playground/Goals";
import HabitTree from "../components/plus/HabitTree";
import LockedGate from "../components/plus/LockedGate";
import MemberCard from "../components/plus/MemberCard";
import MindfulBreak from "../components/plus/mindful/MindfulBreak";

function Header() {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", "24%"]);

  return (
    <header
      ref={ref}
      className="noise relative flex h-[40vh] min-h-[320px] items-center justify-center overflow-hidden"
    >
      <motion.img
        src={`${import.meta.env.BASE_URL}images/work-3.jpg`}
        alt=""
        style={{ y: imgY }}
        className="absolute inset-0 h-[124%] w-full object-cover opacity-50"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05050b]/85 via-[#05050b]/40 to-[#05050b]" />
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute right-1/4 top-0 h-56 w-96 rounded-full bg-amber-400/12 blur-[100px]" />
      <div className="pointer-events-none absolute left-1/4 bottom-0 h-56 w-96 rounded-full bg-fuchsia-600/12 blur-[100px]" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mb-4 text-xs tracking-[0.4em] text-amber-300/70 uppercase"
        >
          Shiguang Plus
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-5xl font-black tracking-tight text-white drop-shadow-[0_2px_24px_rgba(5,5,11,0.9)] sm:text-6xl"
        >
          拾光<span className="text-gradient animate-gradient">Plus</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.45 }}
          className="mt-5 max-w-md text-sm leading-relaxed text-white/55"
        >
          会员专属的拓展功能：守住专注、点亮目标、养一棵树、正念暂停，
          再玩一局不用赢的方块。持续点亮中。
        </motion.p>
      </div>
    </header>
  );
}

function Section({
  index,
  name,
  en,
  desc,
  children,
  id,
}: {
  index: string;
  name: string;
  en: string;
  desc: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="relative mx-auto max-w-6xl px-6 py-20">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.7 }}
        className="mb-10 flex flex-wrap items-end justify-between gap-6"
      >
        <div>
          <p className="mb-3 text-xs tracking-[0.4em] text-white/35 uppercase">
            实验 {index} · {en}
          </p>
          <h2 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
            {name}
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">{desc}</p>
      </motion.div>
      {children}
    </section>
  );
}

export default function Playground() {
  return (
    <>
      <Header />
      <MemberCard />

      <Section
        id="focus-section"
        index="01"
        en="Flow Core"
        name="专注星核"
        desc="选一个时长或自定义一段，按下开始；也可以切到秒表量一段真实的工作时间——星核呼吸、粒子缓缓被吸入，完成的每一段都会记入本周曲线。"
      >
        <LockedGate>
          <Flow />
        </LockedGate>
      </Section>

      <Section
        index="02"
        en="Goal Galaxy"
        name="目标星系"
        desc="把目标变成绕日行星：截止越近，轨道越靠内；推进越多，行星越亮。点开行星调整进度，看着你的星系一点点亮起来。"
      >
        <LockedGate>
          <Goals />
        </LockedGate>
      </Section>

      <Section
        index="03"
        en="Habit Tree"
        name="习惯进化树"
        desc="你的每一次打卡都在养一棵树：树干随累计天数长粗，连续坚持让枝头开花结果，断签会落叶——年底回看，满树都是你养出来的春天。"
      >
        <LockedGate>
          <HabitTree />
        </LockedGate>
      </Section>

      <Section
        index="04"
        en="Calm Blocks"
        name="静·方块"
        desc="治愈系俄罗斯方块：没有倒计时、没有排行榜、没有 Game Over——堆满了就深呼吸，清出空间继续。一次放下一块，就好。"
      >
        <LockedGate>
          <CalmTetris />
        </LockedGate>
      </Section>

      <Section
        index="05"
        en="Mindful Break"
        name="正念休息"
        desc="一个纯休息计时器：开始后按你的时长自动挑选一项正念练习——呼吸、接地、感恩写作、身体扫描……没有打卡压力，休息本身就是全部任务。"
      >
        <LockedGate>
          <MindfulBreak />
        </LockedGate>
      </Section>
    </>
  );
}
