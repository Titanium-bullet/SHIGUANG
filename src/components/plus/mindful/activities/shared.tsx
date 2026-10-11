import { useEffect, useState } from "react";

/** 各练习共用的零散部件：剩余时间钟、研究注脚、结束按钮。 */

/** 「剩余 N 秒」 ticker：时间到时触发 onExpire（只触发一次）。自己持有 interval，避免上层重渲。 */
export function ActivityClock({ endsAt, onExpire }: { endsAt: number; onExpire: () => void }) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));

  useEffect(() => {
    let expired = false;
    const id = window.setInterval(() => {
      const rest = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSeconds(rest);
      if (rest <= 0 && !expired) {
        expired = true;
        window.clearInterval(id);
        onExpire();
      }
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);

  return <span>剩余 {seconds} 秒</span>;
}

export function ScienceNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-5 border-l border-white/10 pl-3 text-[10px] leading-relaxed text-white/25">
      {children}
    </p>
  );
}

export function QuietButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl bg-white/5 px-3.5 py-2 text-xs text-white/55 transition-colors hover:bg-white/10 hover:text-white/85 disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

export function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-medium text-black transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}
