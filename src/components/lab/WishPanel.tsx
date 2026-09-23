import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLab } from "../../lib/lab";

export default function WishPanel() {
  const { wishes, addWish, toggleWish, removeWish } = useLab();
  const [draft, setDraft] = useState("");

  const done = wishes.filter((w) => w.done).length;

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    addWish(t);
    setDraft("");
  };

  return (
    <div className="relative flex flex-col">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">愿望清单</h3>
          <p className="mt-0.5 text-xs text-white/40">把想要的都种下，一个个兑现</p>
        </div>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/45">
          {wishes.length === 0 ? "0 个" : `已实现 ${done}/${wishes.length}`}
        </span>
      </div>

      <div className="mb-6 flex gap-3">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="想要什么？大到一台相机，小到一顿火锅…"
          className="h-10 flex-1 rounded-xl border border-white/10 bg-black/25 px-3.5 text-sm text-white/85 placeholder:text-white/25 focus:border-amber-300/50 focus:outline-none"
        />
        <button
          onClick={add}
          disabled={!draft.trim()}
          className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 text-sm font-medium text-black transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
        >
          种下
        </button>
      </div>

      <div className="-mr-2 max-h-72 space-y-2 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {wishes.map((w) => (
            <motion.div
              key={w.id}
              layout
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="group flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.03] px-4 py-3"
            >
              <button
                onClick={() => toggleWish(w.id)}
                aria-label={w.done ? "标记为未实现" : "标记为已实现"}
                aria-pressed={w.done}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                  w.done
                    ? "border-amber-300 bg-amber-300 text-black"
                    : "border-white/20 text-transparent hover:border-amber-300/70"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </button>
              <p
                className={`flex-1 text-sm transition-all duration-300 ${
                  w.done
                    ? "text-white/30 line-through decoration-white/20"
                    : "text-white/85"
                }`}
              >
                {w.text}
              </p>
              <button
                onClick={() => removeWish(w.id)}
                aria-label="删除这个愿望"
                className="shrink-0 text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {wishes.length === 0 && (
          <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 text-center">
            <span className="text-xl opacity-30">🌱</span>
            <p className="text-xs text-white/30">清单是空的。第一个愿望是什么？</p>
          </div>
        )}
      </div>
    </div>
  );
}
