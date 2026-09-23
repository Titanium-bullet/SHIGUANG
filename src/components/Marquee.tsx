const WORDS_A = [
  "坚持",
  "FOCUS",
  "热爱",
  "GROWTH",
  "勇气",
  "沉淀",
  "ACTION",
  "突破",
  "好奇",
  "PATIENCE",
  "复利",
  "笃行",
];

const WORDS_B = [
  "日拱一卒",
  "LIGHT",
  "功不唐捐",
  "BLOOM",
  "慢慢来比较快",
  "HOPE",
  "满怀希望",
  "CALM",
  "静待花开",
  "RISE",
  "保持热爱",
  "DREAM",
];

const isEn = (w: string) => /^[A-Z]/.test(w);

function Row({ words, reverse = false }: { words: string[]; reverse?: boolean }) {
  // 中文彩色渐变、英文暗色，两份内容拼成无缝循环
  const items = [...words, ...words];
  return (
    <div
      className={`flex w-max items-center gap-14 whitespace-nowrap py-6 ${
        reverse ? "animate-marquee-rev" : "animate-marquee"
      }`}
    >
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-14">
          <span
            className={`text-4xl font-bold tracking-wide sm:text-5xl ${
              isEn(t) ? "text-white/[0.13]" : "text-gradient animate-gradient"
            }`}
          >
            {t}
          </span>
          <span
            className="text-[10px] text-violet-400"
            style={{ filter: "drop-shadow(0 0 6px rgba(167,139,250,0.9))" }}
          >
            ◆
          </span>
        </span>
      ))}
    </div>
  );
}

export default function Marquee() {
  return (
    <div className="relative overflow-hidden border-y border-white/10 bg-white/[0.02]">
      <Row words={WORDS_A} />
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent" />
        <Row words={WORDS_B} reverse />
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-40 bg-gradient-to-r from-[#05050b] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-40 bg-gradient-to-l from-[#05050b] to-transparent" />
    </div>
  );
}
