import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useLab } from "../../lib/lab";
import { formatDate } from "../../lib/time";

const FIELDS = [
  { key: "good", label: "今天哪里做得好", ph: "哪怕很小的一件事…" },
  { key: "better", label: "哪里可以更好", ph: "不用自责，只是观察…" },
  { key: "first", label: "明天第一件事", ph: "醒来就去做的那个…" },
] as const;

export default function ReviewPanel() {
  const { reviews, saveReview, removeReview } = useLab();
  const [draft, setDraft] = useState({ good: "", better: "", first: "" });

  const canSave = Object.values(draft).some((v) => v.trim());

  const save = () => {
    if (!canSave) return;
    saveReview(draft.good, draft.better, draft.first);
    setDraft({ good: "", better: "", first: "" });
  };

  return (
    <div className="relative flex flex-col">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">今日复盘</h3>
          <p className="mt-0.5 text-xs text-white/40">三个问题，给今天画个句号</p>
        </div>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/45">
          {reviews.length} 天
        </span>
      </div>

      <div className="mb-5 space-y-4">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="text-xs text-white/40">{f.label}</span>
            <input
              value={draft[f.key]}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder={f.ph}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3.5 text-sm text-white/85 placeholder:text-white/25 focus:border-violet-400/50 focus:outline-none"
            />
          </label>
        ))}
      </div>

      <button
        onClick={save}
        disabled={!canSave}
        className="mb-6 h-10 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-400 text-sm font-medium text-black transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
      >
        保存今日复盘（每天覆盖一篇）
      </button>

      <div className="-mr-2 max-h-72 space-y-3 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {reviews.map((r) => (
            <motion.div
              key={r.id}
              layout
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="group relative rounded-xl border border-white/6 bg-white/[0.03] px-4 py-3.5"
            >
              <p className="mb-2 text-[11px] tracking-widest text-white/35">
                {formatDate(r.createdAt)}
              </p>
              <dl className="space-y-1.5">
                {FIELDS.map((f) =>
                  r[f.key] ? (
                    <div key={f.key} className="flex gap-2.5 text-sm">
                      <dt className="shrink-0 text-white/25">{f.label.slice(2)}</dt>
                      <dd className="text-white/75">{r[f.key]}</dd>
                    </div>
                  ) : null
                )}
              </dl>
              <button
                onClick={() => removeReview(r.id)}
                aria-label="删除这篇复盘"
                className="absolute right-3 top-3 text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
              >
                ✕
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {reviews.length === 0 && (
          <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 text-center">
            <span className="text-xl opacity-30">🌗</span>
            <p className="text-xs text-white/30">还没写过复盘。睡前两分钟就够了。</p>
          </div>
        )}
      </div>
    </div>
  );
}
