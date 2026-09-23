import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { dailyQuote } from "../lib/quotes";

function dateLabel(d = new Date()) {
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function Quote() {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.85", "start 0.25"],
  });

  const q = dailyQuote();
  const text = q.text.split("");

  return (
    <section ref={ref} className="relative mx-auto max-w-4xl px-6 py-32">
      <div className="pointer-events-none absolute inset-x-6 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <p className="relative mb-10 text-center text-xs tracking-[0.4em] text-white/35 uppercase">
        每日一句 · {dateLabel()}
      </p>

      <p className="relative flex flex-wrap justify-center text-center font-display text-3xl leading-relaxed font-bold tracking-tight sm:text-5xl">
        {text.map((ch, i) => {
          const start = i / text.length;
          const end = start + 1 / text.length;
          return (
            <Char key={i} ch={ch} range={[start, end]} progress={scrollYProgress} />
          );
        })}
      </p>

      {q.author && (
        <p className="relative mt-8 text-center text-sm tracking-widest text-white/40">
          —— {q.author}
        </p>
      )}
    </section>
  );
}

function Char({
  ch,
  range,
  progress,
}: {
  ch: string;
  range: [number, number];
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}) {
  const opacity = useTransform(progress, range, [0.12, 1]);
  const y = useTransform(progress, range, [14, 0]);
  return (
    <motion.span style={{ opacity, y }} className="text-white">
      {ch}
    </motion.span>
  );
}
