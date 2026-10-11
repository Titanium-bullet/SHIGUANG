import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "小型观察研究中，身体扫描与压力指标和心率变异性的变化有关；证据仍在累积。";
const PARTS = ["双脚", "小腿", "大腿", "腹部", "胸部", "双手", "双臂", "肩膀", "颈部", "面部", "头顶"];
const DWELL = 10_000;

/** 各部位在简笔人形上的定位点 */
const PART_POS: Record<string, { x: number; y: number }> = {
  双脚: { x: 60, y: 208 },
  小腿: { x: 52, y: 168 },
  大腿: { x: 52, y: 132 },
  腹部: { x: 60, y: 96 },
  胸部: { x: 60, y: 66 },
  双手: { x: 30, y: 108 },
  双臂: { x: 88, y: 78 },
  肩膀: { x: 78, y: 52 },
  颈部: { x: 60, y: 46 },
  面部: { x: 60, y: 28 },
  头顶: { x: 60, y: 13 },
};

export default function BodyScan({ durationSec, startedAt, onComplete }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [index, setIndex] = useState(0);
  const allScanned = index >= PARTS.length;

  // 每部位停留 10 秒后推进
  useEffect(() => {
    if (allScanned || finishedRef.current) return;
    if (Date.now() >= endsAt) return finish();
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      setIndex((i) => i + 1);
    }, DWELL);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const part = allScanned ? null : PARTS[index];
  const activePos = part ? PART_POS[part] : null;

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>身体扫描</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div className="mt-4 flex items-center gap-6">
        <svg viewBox="0 0 120 224" className="w-24 shrink-0" aria-hidden="true">
          <circle cx="60" cy="26" r="15" fill="rgba(255,255,255,0.07)" />
          <rect x="42" y="46" width="36" height="64" rx="13" fill="rgba(255,255,255,0.07)" />
          <rect x="26" y="50" width="11" height="52" rx="5.5" fill="rgba(255,255,255,0.07)" />
          <rect x="83" y="50" width="11" height="52" rx="5.5" fill="rgba(255,255,255,0.07)" />
          <rect x="44" y="114" width="14" height="72" rx="7" fill="rgba(255,255,255,0.07)" />
          <rect x="62" y="114" width="14" height="72" rx="7" fill="rgba(255,255,255,0.07)" />
          {activePos && (
            <circle
              cx={activePos.x}
              cy={activePos.y}
              r="7"
              fill="rgba(52,211,153,0.9)"
              className="animate-pulse"
            />
          )}
        </svg>

        <div className="min-w-0 flex-1">
          <p className="text-[10px] tracking-widest text-white/35 uppercase">
            {allScanned ? "扫描完成" : `${index + 1} / ${PARTS.length} · 停留约 10 秒`}
          </p>
          <h3 className="mt-1 font-display text-base text-white">
            {allScanned ? "让全身一起安静下来" : (part ?? "")}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-white/45">
            {allScanned
              ? "从头到脚感受整体。接下来的时间里，不需要完成任何事。"
              : `将注意力带到${part}，观察这个部位的感觉，不需要改变什么。`}
          </p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/8">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-[width] duration-500"
              style={{ width: `${(Math.min(index + 1, PARTS.length) / PARTS.length) * 100}%` }}
            />
          </div>
          <div className="mt-3 flex gap-2">
            <QuietButton onClick={finish}>结束扫描</QuietButton>
            <PrimaryButton onClick={() => setIndex((i) => i + 1)} disabled={allScanned}>
              跳过到下一个部位
            </PrimaryButton>
          </div>
        </div>
      </div>

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
