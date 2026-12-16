import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { useLab } from "../lib/lab";
import IdeasPanel from "./lab/IdeasPanel";
import LettersPanel from "./lab/LettersPanel";
import MoodPanel from "./lab/MoodPanel";
import ReviewPanel from "./lab/ReviewPanel";
import TodosPanel from "./lab/TodosPanel";
import WishPanel from "./lab/WishPanel";
const w1 = `${import.meta.env.BASE_URL}images/work-1.jpg`;
const w2 = `${import.meta.env.BASE_URL}images/work-2.jpg`;
const w3 = `${import.meta.env.BASE_URL}images/work-3.jpg`;
const w4 = `${import.meta.env.BASE_URL}images/work-4.jpg`;
const w5 = `${import.meta.env.BASE_URL}images/work-5.jpg`;

type ToolId = "ideas" | "todos" | "letters" | "review" | "mood" | "wish";

type Tool = {
  id: ToolId;
  img: string;
  name: string;
  sub: string;
  tag: string;
  blurb: string;
};

const TOOLS: Tool[] = [
  {
    id: "ideas",
    img: w1,
    name: "记录想法",
    sub: "灵感速记",
    tag: "记录",
    blurb: "念头像丝绸一样滑过，抓住它。",
  },
  {
    id: "todos",
    img: w2,
    name: "待办事项",
    sub: "星群整理术",
    tag: "计划",
    blurb: "把满天星点，排成今天的顺序。",
  },
  {
    id: "letters",
    img: w3,
    name: "给未来的自己",
    sub: "定时抵达的信",
    tag: "时间",
    blurb: "写一封信，定个日子，到时候才能拆。",
  },
  {
    id: "review",
    img: w1,
    name: "今日复盘",
    sub: "倒带这一天",
    tag: "反思",
    blurb: "三个问题，给今天画上句号。",
  },
  {
    id: "mood",
    img: w5,
    name: "心情日记",
    sub: "薄膜上的颜色",
    tag: "心情",
    blurb: "给今天的心情，拍一张快照。",
  },
  {
    id: "wish",
    img: w4,
    name: "愿望清单",
    sub: "金属花盛开",
    tag: "心愿",
    blurb: "把想要的都种下，一个个兑现。",
  },
];

function ToolBody({ id }: { id: ToolId }) {
  switch (id) {
    case "ideas":
      return <IdeasPanel embedded />;
    case "todos":
      return <TodosPanel embedded />;
    case "letters":
      return <LettersPanel embedded />;
    case "mood":
      return <MoodPanel />;
    case "review":
      return <ReviewPanel />;
    case "wish":
      return <WishPanel />;
  }
}

function Card({
  tool,
  i,
  count,
  onOpen,
}: {
  tool: Tool;
  i: number;
  count: string;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [60, -60]);
  const imgY = useTransform(scrollYProgress, [0, 1], ["-10%", "10%"]);

  return (
    <motion.div
      ref={ref}
      style={{ y: i % 2 === 0 ? y : undefined }}
      className={i % 2 === 0 ? "lg:mt-0" : "lg:mt-24"}
    >
      <motion.button
        onClick={onOpen}
        initial={{ opacity: 0, y: 60 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.8 }}
        className="group relative block w-full overflow-hidden rounded-[1.75rem] border border-white/10 text-left"
      >
        <div className="aspect-[4/5] overflow-hidden">
          <motion.img
            src={tool.img}
            alt={tool.name}
            style={{ y: imgY }}
            className="h-[124%] w-full scale-105 object-cover transition-transform duration-[1400ms] group-hover:scale-115"
          />
        </div>

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 p-6">
          <p className="mb-1.5 text-[11px] tracking-[0.3em] text-cyan-300/80 uppercase">
            {tool.tag}
          </p>
          <div className="flex items-baseline gap-3">
            <h3 className="text-2xl font-semibold text-white">{tool.name}</h3>
            <span className="text-xs text-white/45">{tool.sub}</span>
          </div>

          <div className="grid grid-rows-[0fr] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:grid-rows-[1fr]">
            <div className="overflow-hidden">
              <p className="pt-3 text-sm leading-relaxed text-white/60">
                {tool.blurb}
              </p>
              <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white/80 opacity-0 transition-opacity delay-200 duration-500 group-hover:opacity-100">
                打开工具
                <span className="transition-transform duration-500 group-hover:translate-x-1">
                  →
                </span>
              </span>
            </div>
          </div>
        </div>

        <span className="absolute right-6 top-6 rounded-full bg-black/40 px-3 py-1 text-[11px] text-white/60 backdrop-blur-sm">
          {count}
        </span>

        <div className="pointer-events-none absolute inset-0 translate-y-full bg-gradient-to-t from-violet-600/25 to-transparent transition-transform duration-700 group-hover:translate-y-0" />
      </motion.button>
    </motion.div>
  );
}

function ToolModal({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-8"
    >
      <motion.div
        initial={{ opacity: 0, y: 60, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.97 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[88vh] w-full max-w-5xl overflow-y-auto rounded-[2rem] border border-white/12 bg-[#0a0a14]/95"
      >
        <button
          onClick={onClose}
          aria-label="关闭"
          className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white/70 backdrop-blur-sm transition-all hover:rotate-90 hover:bg-white/15 hover:text-white"
        >
          ✕
        </button>

        <div className="grid md:grid-cols-2">
          <div className="relative aspect-[16/10] overflow-hidden md:aspect-auto md:h-full md:min-h-[540px]">
            <img
              src={tool.img}
              alt={tool.name}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a14] via-[#0a0a14]/20 to-transparent md:bg-gradient-to-l" />
            <div className="absolute bottom-5 left-6 md:bottom-8">
              <p className="mb-1.5 text-[11px] tracking-[0.3em] text-cyan-300/80 uppercase">
                {tool.tag}
              </p>
              <h3 className="font-display text-3xl font-black text-white">{tool.name}</h3>
              <p className="mt-1 text-sm text-white/45">{tool.sub}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <ToolBody id={tool.id} />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Showcase() {
  const [active, setActive] = useState<number | null>(null);
  const { ideas, todos, letters, moods, reviews, wishes } = useLab();

  const openTodos = todos.filter((t) => !t.done).length;
  const sealedLetters = letters.filter((l) => l.openedAt === null).length;
  const doneWishes = wishes.filter((w) => w.done).length;

  const counts: Record<ToolId, string> = {
    ideas: `${ideas.length} 条`,
    todos: openTodos > 0 ? `${openTodos} 项进行中` : "全部完成",
    letters: letters.length === 0 ? "0 封" : `${sealedLetters} 封未拆`,
    mood: `${moods.length} 条`,
    review: `${reviews.length} 天`,
    wish: wishes.length === 0 ? "0 个" : `${doneWishes}/${wishes.length}`,
  };

  return (
    <section id="work" className="relative mx-auto max-w-6xl px-6 py-28">
      <div className="mb-16 flex flex-wrap items-end justify-between gap-6">
        <motion.h2
          initial={{ opacity: 0, x: -40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="font-display text-4xl font-black tracking-tight text-white sm:text-5xl"
        >
          灵感<span className="text-gradient animate-gradient">画廊</span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, x: 40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="max-w-sm text-sm leading-relaxed text-white/45"
        >
          六张图，六扇门。每一张背后都藏着一枚小工具——点开图片，直接开始。
        </motion.p>
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        {TOOLS.map((t, i) => (
          <Card
            key={t.id}
            tool={t}
            i={i}
            count={counts[t.id]}
            onOpen={() => setActive(i)}
          />
        ))}
      </div>

      <AnimatePresence>
        {active !== null && (
          <ToolModal tool={TOOLS[active]} onClose={() => setActive(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}
