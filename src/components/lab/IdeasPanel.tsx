import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLab } from "../../lib/lab";
import { relTime } from "../../lib/time";

export default function IdeasPanel({ embedded = false }: { embedded?: boolean }) {
  const { ideas, addIdea, removeIdea } = useLab();
  const [draft, setDraft] = useState("");

  const save = () => {
    const t = draft.trim();
    if (!t) return;
    addIdea(t);
    setDraft("");
  };

  return (
    <div
      className={
        embedded
          ? "relative flex flex-col"
          : "glass noise relative flex h-full flex-col overflow-hidden rounded-[2rem] p-6 sm:p-8"
      }
    >
      <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-500/15 blur-[70px]" />

      <div className="relative mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-fuchsia-500/10 text-lg">
            ✧
          </span>
          <div>
            <h3 className="text-lg font-semibold text-white">记录想法</h3>
            <p className="mt-0.5 text-xs text-white/40">闪过的念头，都值得留下来</p>
          </div>
        </div>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/45">
          {ideas.length} 条
        </span>
      </div>

      <div className="relative mb-6 flex items-end gap-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              save();
            }
          }}
          rows={2}
          placeholder="想到什么，写下来…（Enter 保存）"
          className="min-h-[64px] flex-1 resize-none rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm leading-relaxed text-white/85 placeholder:text-white/25 focus:border-violet-400/50 focus:outline-none"
        />
        <button
          onClick={save}
          disabled={!draft.trim()}
          className="h-11 shrink-0 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 text-sm font-medium text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
        >
          记下
        </button>
      </div>

      <div className="relative -mr-2 max-h-80 flex-1 space-y-3 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {ideas.map((idea) => (
            <motion.div
              key={idea.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="group relative rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3.5"
            >
              <p className="pr-7 text-sm leading-relaxed break-words whitespace-pre-wrap text-white/80">
                {idea.text}
              </p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] text-white/30">{relTime(idea.createdAt)}</span>
                <button
                  onClick={() => removeIdea(idea.id)}
                  aria-label="删除这条想法"
                  className="text-[11px] text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
                >
                  删除
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {ideas.length === 0 && (
          <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 text-center">
            <span className="text-xl opacity-30">✧</span>
            <p className="text-xs text-white/30">
              还没有想法。第一个念头，往往最珍贵。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
