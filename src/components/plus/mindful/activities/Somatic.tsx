import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "身体感知练习关注内感受与本体感觉，帮助练习者辨认身体内部和支撑面的信号。";

const SENSES = [
  { name: "手心", text: "将注意力带到手心。它是温暖的、凉爽的，还是中性的？不需要改变什么，只是觉察。", body: "hands" },
  { name: "心跳", text: "留意心跳的感觉。它可能清晰，也可能很微弱；任何答案都可以。", body: "torso" },
  { name: "腹部起伏", text: "感受呼吸时腹部自然的起伏，不需要让它变深或变慢。", body: "torso" },
  { name: "双脚接触", text: "注意双脚与地面的接触点，以及支撑感。", body: "feet" },
  { name: "肩膀重量", text: "感受肩膀的重量。允许它们稍微放下，或保持原样。", body: "shoulders" },
  { name: "面部肌肉", text: "觉察面部是否有紧张。只是命名它，不需要马上放松。", body: "head" },
  { name: "全身整体", text: "把身体作为一个整体来感受。它此刻想传达什么？", body: "whole" },
];

export default function Somatic({ durationSec, startedAt, onComplete }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [index, setIndex] = useState(0);
  const allDone = index >= SENSES.length;
  const dwell = Math.min(15_000, Math.floor((durationSec * 1000) / SENSES.length));

  useEffect(() => {
    if (allDone || finishedRef.current) return;
    if (Date.now() >= endsAt) return finish();
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      setIndex((i) => i + 1);
    }, dwell);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const sense = allDone ? null : SENSES[index];
  const activeBody = allDone ? "whole" : (sense?.body ?? "");

  const lit = (region: string) =>
    allDone || activeBody === region || activeBody === "whole"
      ? "fill-emerald-300/60 transition-colors duration-700"
      : "fill-white/8 transition-colors duration-700";

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>身体感知</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div className="mt-4 flex items-center gap-6">
        <svg viewBox="0 0 120 224" className="w-24 shrink-0" aria-hidden="true">
          <circle cx="60" cy="26" r="15" className={lit("head")} />
          <path
            d="M38 48 q22 -8 44 0 l4 44 q-26 10 -52 0 Z"
            className={lit("torso")}
          />
          <path d="M24 84 q4 -22 16 -26 l-2 40 q-8 4 -14 -14 Z" className={lit("hands")} />
          <path d="M96 84 q-4 -22 -16 -26 l2 40 q8 4 14 -14 Z" className={lit("hands")} />
          <rect x="44" y="116" width="14" height="70" rx="7" className={lit("feet")} />
          <rect x="62" y="116" width="14" height="70" rx="7" className={lit("feet")} />
        </svg>

        <div className="min-w-0 flex-1">
          <p className="text-[10px] tracking-widest text-white/35 uppercase">
            {allDone ? "完成" : `${index + 1} / ${SENSES.length} · 停留约 ${Math.round(dwell / 1000)} 秒`}
          </p>
          <h3 className="mt-1 font-display text-base text-white">
            {allDone ? "感受全身在这里" : (sense?.name ?? "")}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-white/45">
            {allDone ? "让这份觉察自然停留，直到这段休息结束。" : (sense?.text ?? "")}
          </p>
          <div className="mt-3 flex gap-1.5">
            {SENSES.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full ${
                  allDone || i <= index ? "bg-emerald-400/70" : "bg-white/8"
                }`}
              />
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <QuietButton onClick={finish}>结束练习</QuietButton>
            <PrimaryButton onClick={() => setIndex((i) => i + 1)} disabled={allDone}>
              下一项
            </PrimaryButton>
          </div>
        </div>
      </div>

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
