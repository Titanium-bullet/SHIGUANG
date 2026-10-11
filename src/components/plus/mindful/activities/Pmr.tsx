import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "一项 COVID-19 患者系统综述中，PMR 对焦虑的合并效应量为 SMD = -1.35；不同人群的效果会有差异。";
const GROUPS = ["双手", "前臂", "上臂", "肩膀", "面部", "颈部", "胸部", "腹部", "大腿", "小腿", "双脚"];

export default function Pmr({ durationSec, startedAt, onComplete }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [group, setGroup] = useState(0);
  const [phase, setPhase] = useState<"tense" | "release">("tense");
  const [rate, setRate] = useState(1);
  const allDone = group >= GROUPS.length;

  // 紧张 5s / 放松 10s，rate 为速度倍率；一轮结束后停留在完成态
  useEffect(() => {
    if (allDone || finishedRef.current) return;
    if (Date.now() >= endsAt) return finish();
    const seconds = (phase === "tense" ? 5 : 10) / rate;
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      if (phase === "tense") {
        setPhase("release");
      } else {
        setPhase("tense");
        setGroup((g) => g + 1);
      }
    }, seconds * 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, phase, rate]);

  const current = allDone ? null : GROUPS[group];
  const seconds = allDone ? 0 : Math.round((phase === "tense" ? 5 : 10) / rate);

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>渐进式肌肉放松</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div
        className={`mt-4 rounded-2xl border p-5 transition-colors duration-700 ${
          allDone
            ? "border-teal-300/20 bg-teal-400/5"
            : phase === "tense"
              ? "border-rose-300/20 bg-rose-400/5"
              : "border-teal-300/20 bg-teal-400/5"
        }`}
      >
        <div className="flex items-center gap-1.5" aria-label="张力">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-1.5 w-6 rounded-full transition-colors ${
                !allDone && (phase === "tense" || i === 0) ? "bg-rose-300/70" : "bg-teal-300/60"
              }`}
            />
          ))}
        </div>
        <p className="mt-3 text-[10px] tracking-widest text-white/35 uppercase">
          {allDone ? "完成一轮" : `${group + 1} / ${GROUPS.length} · ${seconds} 秒`}
        </p>
        <h3 className="mt-1 font-display text-base text-white">
          {allDone ? "留意松开的感觉" : phase === "tense" ? `紧张 ${current}` : `放松 ${current}`}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-white/45">
          {allDone
            ? "不必做更多。让身体在余下的休息里维持自然、舒适的状态。"
            : phase === "tense"
              ? `轻轻收紧${current}，感受紧张感。不要用力到疼痛。`
              : `松开${current}，注意紧张感如何流走。`}
        </p>
      </div>

      <div className="mt-3 flex justify-center gap-1.5" role="group" aria-label="调整练习节奏">
        {[
          { v: 0.75, l: "慢一点" },
          { v: 1, l: "标准" },
          { v: 1.25, l: "快一点" },
        ].map((o) => (
          <button
            key={o.v}
            onClick={() => setRate(o.v)}
            className={`rounded-lg px-2.5 py-1 text-[11px] transition-colors ${
              rate === o.v ? "bg-white/15 text-white" : "bg-white/5 text-white/40 hover:text-white/70"
            }`}
          >
            {o.l}
          </button>
        ))}
      </div>

      <div className="mt-3 flex justify-center gap-2">
        <QuietButton onClick={finish}>结束练习</QuietButton>
        <PrimaryButton
          onClick={() => {
            setPhase("tense");
            setGroup((g) => g + 1);
          }}
          disabled={allDone}
        >
          跳过肌群
        </PrimaryButton>
      </div>

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
