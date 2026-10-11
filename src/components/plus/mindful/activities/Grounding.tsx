import { useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, PrimaryButton, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "一项小型前后测研究中，五感接地教学后学生的高考试焦虑比例从 23% 降至 4%。";

const STEPS = [
  { count: 5, sense: "看到", prompt: "说出 5 个你能看到的东西。", why: "焦虑常常关于未来，而视觉细节把你拉回此刻。" },
  { count: 4, sense: "触摸", prompt: "注意 4 个你能触摸到的东西。", why: "触觉提供具体、稳定的当下线索。" },
  { count: 3, sense: "听到", prompt: "识别 3 个你能听到的声音。", why: "声音不断出现，提醒你此刻正在这里。" },
  { count: 2, sense: "闻到", prompt: "留意 2 个你能闻到的气味。", why: "嗅觉能让注意力慢下来，回到身体周围。" },
  { count: 1, sense: "尝到", prompt: "找到 1 个你能尝到的味道。", why: "最后用一个细微感受，完成对当下的确认。" },
];

export default function Grounding({ durationSec, startedAt, onComplete }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [index, setIndex] = useState(0);
  const allDone = index >= STEPS.length;

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>5-4-3-2-1 接地</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      {allDone ? (
        <div className="py-8 text-center">
          <p className="font-display text-4xl font-black text-emerald-300">完成</p>
          <h3 className="mt-3 font-display text-lg text-white">你已经把注意力带回了当下。</h3>
          <p className="mt-2 text-xs text-white/45">数字只是框架，不是任务。带着一点空间，回到你的休息里。</p>
          <div className="mt-5 flex justify-center">
            <PrimaryButton onClick={finish}>继续安静休息</PrimaryButton>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-white/8 bg-black/25 p-5">
          <div className="flex items-start gap-4">
            <div className="font-display text-5xl font-black text-emerald-300/90">{STEPS[index].count}</div>
            <div className="min-w-0">
              <p className="text-[10px] tracking-widest text-white/35 uppercase">
                第 {index + 1} / 5 步 · {STEPS[index].sense}
              </p>
              <h3 className="mt-1 font-display text-base text-white">{STEPS[index].prompt}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/40">{STEPS[index].why}</p>
            </div>
          </div>
          <input
            maxLength={100}
            placeholder="写下几个词，或直接跳过"
            autoComplete="off"
            className="mt-4 h-9 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-white/85 placeholder:text-white/25 focus:border-emerald-300/50 focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <QuietButton onClick={finish}>结束练习</QuietButton>
            <PrimaryButton onClick={() => setIndex((i) => i + 1)}>
              {index === STEPS.length - 1 ? "完成接地" : "下一步"}
            </PrimaryButton>
          </div>
        </div>
      )}

      <p className="mt-4 text-center text-[10px] text-white/25">数字只是框架，不是任务。</p>
      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
