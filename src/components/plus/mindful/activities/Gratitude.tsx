import { useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "一项随机研究发现，短期感恩写作在一个月后与较低的压力和消极情绪有关。";

export default function Gratitude({
  durationSec,
  startedAt,
  onComplete,
  onSaveGratitude,
  gratitudeHistory,
}: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setMessage("写下几个字就可以，也可以选择结束。");
      return;
    }
    onSaveGratitude(trimmed);
    setSaved(true);
    setMessage("已保存。研究发现，感恩写作与较低的压力和消极情绪有关。");
    window.setTimeout(finish, 1500);
  };

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>感恩写作</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div className="mt-4 rounded-2xl border border-white/8 bg-black/25 p-5">
        <div className="flex items-start gap-3">
          <span className="font-display text-4xl font-black text-emerald-300/80">G</span>
          <div>
            <h3 className="font-display text-base text-white">此刻，有什么值得你感谢？</h3>
            <p className="mt-0.5 text-xs text-white/40">一句话就够。</p>
          </div>
        </div>
        <textarea
          rows={3}
          maxLength={100}
          value={text}
          disabled={saved}
          onChange={(e) => setText(e.target.value)}
          placeholder="不必完美，写下真实的一个片刻。"
          className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-white/85 placeholder:text-white/25 focus:border-emerald-300/50 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] tabular-nums text-white/30">{text.length} / 100</span>
          <button
            onClick={save}
            disabled={saved}
            className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-1.5 text-xs font-medium text-black transition-all hover:opacity-90 disabled:opacity-30"
          >
            保存这一刻
          </button>
        </div>
        {message && <p className="mt-2 text-[11px] text-emerald-200/70">{message}</p>}
      </div>

      {gratitudeHistory.length > 0 && (
        <details className="mt-3 rounded-xl bg-white/4 px-3 py-2">
          <summary className="cursor-pointer text-[11px] text-white/40">
            查看过去写下的 {Math.min(5, gratitudeHistory.length)} 条记录
          </summary>
          <ul className="mt-2 space-y-1.5">
            {gratitudeHistory.slice(0, 5).map((item) => (
              <li key={item.id} className="text-[11px] leading-relaxed text-white/55">
                · {item.text}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-3 flex justify-center">
        <QuietButton onClick={finish}>先不写了，继续休息</QuietButton>
      </div>
      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
