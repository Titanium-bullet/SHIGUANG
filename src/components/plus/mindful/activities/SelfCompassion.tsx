import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "练习基于 Kristin Neff 提出的正念、共同人性与自我友善三个自我关怀成分。";

const STEPS = [
  { title: "这是一个痛苦的时刻。", prompt: "此刻，我正在经历什么？承认这个时刻的困难。", key: "正念" },
  { title: "痛苦是生活的一部分。", prompt: "我不是一个人。所有人都会经历困难。", key: "共同人性" },
  { title: "愿我对自己友善。", prompt: "如果朋友遇到同样的事，我会对他说什么？现在对自己说同样的话。", key: "自我友善" },
];

export default function SelfCompassion({
  durationSec,
  startedAt,
  onComplete,
  onSaveCompassion,
}: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [index, setIndex] = useState(0);
  const [entry, setEntry] = useState("");
  const allDone = index >= STEPS.length;
  const stepDuration = Math.min(40_000, Math.floor((durationSec * 1000) / 3));

  // 每步自动推进（进入下一步前保存可选的书写内容）
  const advanceRef = useRef(() => {});
  advanceRef.current = () => {
    const text = entry.trim();
    if (text) onSaveCompassion(text, STEPS[index]?.key ?? "");
    setEntry("");
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    if (allDone || finishedRef.current) return;
    if (Date.now() >= endsAt) return finish();
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      advanceRef.current();
    }, stepDuration);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const step = allDone ? null : STEPS[index];

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-6 -z-10 rounded-full bg-fuchsia-400/8 blur-2xl" />
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>{allDone ? "自我关怀休息" : `自我关怀 · ${step?.key}`}</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      {allDone ? (
        <div className="py-8 text-center">
          <h3 className="font-display text-lg leading-relaxed text-white">
            愿我平安，愿我平静，
            <br />
            愿我善待自己。
          </h3>
          <p className="mt-2 text-xs text-white/45">你不需要先变得更好，才值得被好好对待。</p>
          <div className="mt-5 flex justify-center">
            <PrimaryButton onClick={finish}>继续安静休息</PrimaryButton>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[10px] tracking-widest text-white/35 uppercase">
            第 {index + 1} / 3 步 · 自动推进
          </p>
          <h3 className="mt-1 font-display text-base text-white">{step?.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/45">{step?.prompt}</p>
          <textarea
            rows={2}
            maxLength={160}
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
            placeholder="可选：写下此刻的感受或想对自己说的话"
            className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-white/85 placeholder:text-white/25 focus:border-fuchsia-300/50 focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <QuietButton onClick={finish}>结束练习</QuietButton>
            <PrimaryButton onClick={() => advanceRef.current()}>
              {index === 2 ? "完成练习" : "继续"}
            </PrimaryButton>
          </div>
        </>
      )}

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
