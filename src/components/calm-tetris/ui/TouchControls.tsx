import { useEffect, useRef } from "react";
import type { Action } from "../game/useTetris";

interface Props {
  act: (a: Action) => void;
  disabled?: boolean;
}

function HoldButton({
  onFire,
  repeat,
  label,
  hint,
  disabled,
  wide,
}: {
  onFire: () => void;
  repeat?: boolean;
  label: React.ReactNode;
  hint?: string;
  disabled?: boolean;
  wide?: boolean;
}) {
  const timers = useRef<number[]>([]);

  const stop = () => {
    timers.current.forEach((t) => {
      window.clearTimeout(t);
      window.clearInterval(t);
    });
    timers.current = [];
  };

  useEffect(() => stop, []);

  const start = (e: React.PointerEvent) => {
    e.preventDefault();
    if (disabled) return;
    onFire();
    if (!repeat) return;
    const delay = window.setTimeout(() => {
      timers.current.push(window.setInterval(onFire, 90));
    }, 190);
    timers.current.push(delay);
  };

  return (
    <button
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      disabled={disabled}
      className={`flex select-none flex-col items-center justify-center rounded-2xl bg-[#16201d]/72 py-3 text-stone-300/90 shadow-[0_12px_34px_-22px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition active:scale-[0.96] active:bg-white/12 disabled:opacity-40 ${
        wide ? "col-span-2" : ""
      }`}
    >
      <span className="text-lg leading-none">{label}</span>
      {hint && <span className="mt-1 text-[10px] tracking-wider text-stone-500">{hint}</span>}
    </button>
  );
}

export default function TouchControls({ act, disabled }: Props) {
  return (
    <div className="grid w-full max-w-[360px] grid-cols-4 gap-2 md:hidden">
      <HoldButton
        label="←"
        hint="左移"
        repeat
        disabled={disabled}
        onFire={() => act({ type: "move", dx: -1 })}
      />
      <HoldButton
        label="↓"
        hint="轻放"
        repeat
        disabled={disabled}
        onFire={() => act({ type: "softDrop" })}
      />
      <HoldButton
        label="→"
        hint="右移"
        repeat
        disabled={disabled}
        onFire={() => act({ type: "move", dx: 1 })}
      />
      <HoldButton
        label="⟳"
        hint="旋转"
        disabled={disabled}
        onFire={() => act({ type: "rotate", dir: 1 })}
      />
      <HoldButton
        label="⇩"
        hint="落下"
        wide
        disabled={disabled}
        onFire={() => act({ type: "hardDrop" })}
      />
      <HoldButton
        label="⇄"
        hint="暂存"
        wide
        disabled={disabled}
        onFire={() => act({ type: "hold" })}
      />
    </div>
  );
}
