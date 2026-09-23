import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLab } from "../../lib/lab";
import { relTime } from "../../lib/time";

const MOODS = [
  { emoji: "😄", label: "开心" },
  { emoji: "😌", label: "平静" },
  { emoji: "😐", label: "一般" },
  { emoji: "😔", label: "低落" },
  { emoji: "😖", label: "烦躁" },
  { emoji: "😪", label: "疲惫" },
];

export default function MoodPanel() {
  const { moods, addMood, removeMood } = useLab();
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const save = () => {
    if (!picked) return;
    addMood(picked, note);
    setPicked(null);
    setNote("");
  };

  return (
    <div className="relative flex flex-col">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">心情日记</h3>
          <p className="mt-0.5 text-xs text-white/40">今天的你，是什么颜色</p>
        </div>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/45">
          {moods.length} 条
        </span>
      </div>

      <div className="mb-4 flex flex-wrap gap-2.5">
        {MOODS.map((m) => {
          const active = picked === m.emoji;
          return (
            <button
              key={m.emoji}
              onClick={() => setPicked(active ? null : m.emoji)}
              aria-label={m.label}
              aria-pressed={active}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl border text-xl transition-all duration-300 ${
                active
                  ? "scale-110 border-fuchsia-300/60 bg-fuchsia-400/15 shadow-[0_0_20px_rgba(232,121,249,0.3)]"
                  : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
              }`}
            >
              {m.emoji}
            </button>
          );
        })}
      </div>

      <div className="mb-6 flex gap-3">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="为什么？（可留空）"
          className="h-10 flex-1 rounded-xl border border-white/10 bg-black/25 px-3.5 text-sm text-white/85 placeholder:text-white/25 focus:border-fuchsia-400/50 focus:outline-none"
        />
        <button
          onClick={save}
          disabled={!picked}
          className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-4 text-sm font-medium text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
        >
          记下
        </button>
      </div>

      <div className="-mr-2 max-h-72 space-y-2 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {moods.map((m) => (
            <motion.div
              key={m.id}
              layout
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="group flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.03] px-4 py-3"
            >
              <span className="text-xl">{m.emoji}</span>
              <div className="min-w-0 flex-1">
                {m.note ? (
                  <p className="truncate text-sm text-white/80">{m.note}</p>
                ) : (
                  <p className="text-sm text-white/30">—</p>
                )}
                <p className="mt-0.5 text-[10px] text-white/25">{relTime(m.createdAt)}</p>
              </div>
              <button
                onClick={() => removeMood(m.id)}
                aria-label="删除这条心情"
                className="shrink-0 text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {moods.length === 0 && (
          <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 text-center">
            <span className="text-xl opacity-30">🌈</span>
            <p className="text-xs text-white/30">还没有记录。给今天的心情拍张快照。</p>
          </div>
        )}
      </div>
    </div>
  );
}
