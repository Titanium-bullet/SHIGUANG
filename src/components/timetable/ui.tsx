import { useEffect, type CSSProperties, type ReactNode } from "react";

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        className={`glass pop-in relative z-10 max-h-[92vh] w-full ${width} overflow-y-auto rounded-t-3xl p-5 shadow-2xl slim-scroll sm:rounded-3xl`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs text-slate-400">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
            aria-label="关闭"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confetti({ emojis }: { emojis: string[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {emojis.map((emoji, i) => (
        <span
          key={`${emoji}-${i}`}
          className="confetti-piece absolute text-2xl"
          style={
            {
              left: `${8 + ((i * 37) % 84)}%`,
              top: `${45 + ((i * 13) % 30)}%`,
              animationDelay: `${(i % 7) * 90}ms`,
              "--dx": `${((i % 5) - 2) * 26}px`,
              "--rot": `${((i % 4) - 1.5) * 40}deg`,
            } as CSSProperties
          }
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}

export function Pill({
  children,
  color,
  className = "",
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${className}`}
      style={color ? { background: `${color}22`, color, border: `1px solid ${color}55` } : undefined}
    >
      {children}
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-2 text-xs font-medium text-slate-300">
        {label}
        {hint ? <span className="text-[11px] font-normal text-slate-500">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:bg-white/10";
