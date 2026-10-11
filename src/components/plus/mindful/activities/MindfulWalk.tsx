import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "一项随机对照研究发现，持续数周的正念行走计划与较低的主观心理压力有关。";

const WALK_STAGES = [
  { title: "先站稳", text: "站起来，感受双脚踩在地面上的感觉。注意身体的重量。", seconds: 30 },
  { title: "慢慢行走", text: "注意每一步：抬起、移动、放下。感受脚掌与地面的接触。", seconds: 60 },
  { title: "打开感官", text: "注意周围的声音、空气的温度、身体在移动中的感觉。不需要去任何地方，只是行走。", seconds: 30 },
];

const SEATED_ALTERNATIVES = [
  "保持坐姿，留意坐骨与椅面的接触、双脚与地面的接触。",
  "不需要行走。觉察身体重心细微的前后移动，以及双脚稳定地支撑着你。",
  "注意周围声音、空气的温度，以及呼吸时身体轻微的移动。",
];

export default function MindfulWalk({ durationSec, startedAt, onComplete }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [index, setIndex] = useState(0);
  const [seated, setSeated] = useState(false);
  const allDone = index >= WALK_STAGES.length;

  // 各阶段自动推进（30s / 60s / 30s）
  useEffect(() => {
    if (allDone || finishedRef.current) return;
    if (Date.now() >= endsAt) return finish();
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      setIndex((i) => i + 1);
    }, WALK_STAGES[index].seconds * 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const stage = allDone ? null : WALK_STAGES[index];
  const stageText = allDone ? "" : seated ? (SEATED_ALTERNATIVES[index] ?? stage!.text) : stage!.text;

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>正念行走</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div className="mt-3 flex items-center gap-2" aria-hidden="true">
        {WALK_STAGES.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i < index || allDone ? "bg-emerald-400/70" : i === index ? "bg-cyan-300/70" : "bg-white/8"
            }`}
          />
        ))}
      </div>

      {allDone ? (
        <div className="py-6 text-center">
          <h3 className="font-display text-lg text-white">把这份觉察带回停下来的身体。</h3>
          <p className="mt-2 text-xs text-white/45">停留一会儿，感受双脚或身体与支撑面的接触。</p>
          <div className="mt-4 flex justify-center">
            <PrimaryButton onClick={finish}>继续安静休息</PrimaryButton>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[10px] tracking-widest text-white/35 uppercase">
            阶段 {index + 1} / 3 · 约 {WALK_STAGES[index].seconds} 秒
          </p>
          <h3 className="mt-1 font-display text-base text-white">{stage?.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/45">{stageText}</p>
          <div className="mt-3 flex justify-center gap-1.5">
            <button
              onClick={() => setSeated(false)}
              className={`rounded-lg px-2.5 py-1 text-[11px] transition-colors ${
                !seated ? "bg-white/15 text-white" : "bg-white/5 text-white/40 hover:text-white/70"
              }`}
            >
              我已在行走
            </button>
            <button
              onClick={() => setSeated(true)}
              className={`rounded-lg px-2.5 py-1 text-[11px] transition-colors ${
                seated ? "bg-white/15 text-white" : "bg-white/5 text-white/40 hover:text-white/70"
              }`}
            >
              坐着也能做
            </button>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <QuietButton onClick={finish}>结束练习</QuietButton>
            <PrimaryButton onClick={() => setIndex((i) => i + 1)}>
              {index === 2 ? "完成行走" : "进入下一阶段"}
            </PrimaryButton>
          </div>
        </>
      )}

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
