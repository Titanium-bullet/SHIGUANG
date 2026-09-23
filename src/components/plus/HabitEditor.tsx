import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { HABITS, useHabits, type HabitOverride } from "../../lib/habits";
import { toast } from "../../lib/toast";

type Draft = Record<string, Required<HabitOverride>>;

/** Plus 权益：客制化六件事的标题/描述/意义 */
export default function HabitEditor({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { overrides, saveOverrides, resetOverrides } = useHabits();
  const [draft, setDraft] = useState<Draft>({});

  useEffect(() => {
    if (open) {
      const d: Draft = {};
      for (const h of HABITS) {
        const o = overrides[h.id] ?? {};
        d[h.id] = {
          title: o.title ?? h.title,
          desc: o.desc ?? h.desc,
          why: o.why ?? h.why,
        };
      }
      // 每次打开按当前 overrides 重建草稿（打开/关闭间 overrides 可能被别处改动）
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(d);
    }
  }, [open, overrides]);

  const set = (id: string, patch: Partial<Required<HabitOverride>>) =>
    setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const save = () => {
    const next: Record<string, HabitOverride> = {};
    for (const h of HABITS) {
      const d = draft[h.id];
      const o: HabitOverride = {};
      if (d.title !== h.title) o.title = d.title;
      if (d.desc !== h.desc) o.desc = d.desc;
      if (d.why !== h.why) o.why = d.why;
      if (Object.keys(o).length > 0) next[h.id] = o;
    }
    saveOverrides(next);
    toast("六件事已更新 ✎");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 34, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-white/12 bg-[#0b0b16]/95 p-6 sm:p-8"
          >
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-56 w-56"
              style={{
                background:
                  "radial-gradient(circle, rgba(124,58,237,0.18), transparent 70%)",
              }}
            />

            <div className="relative mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.3em] text-violet-300/60 uppercase">
                  Plus · 客制化
                </p>
                <h3 className="font-display mt-2 text-2xl font-bold text-white">
                  编辑你的六件事
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/40">
                  标题、描述和一句话意义都可以改；图标与主题色保持不变。留空则回到默认。
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="关闭"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-white/50 transition-all hover:rotate-90 hover:bg-white/15 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="relative space-y-4">
              {HABITS.map((h) => (
                <div
                  key={h.id}
                  className="rounded-2xl border border-white/8 bg-white/[0.02] p-4"
                >
                  <div className="mb-3 flex items-center gap-2.5">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-sm"
                      style={{ color: h.glow, backgroundColor: `${h.glow}1a` }}
                    >
                      {h.icon}
                    </span>
                    <span className="text-xs text-white/35">
                      0{HABITS.indexOf(h) + 1}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-[11px] text-white/40">标题</span>
                      <input
                        value={draft[h.id]?.title ?? ""}
                        onChange={(e) => set(h.id, { title: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white/85 focus:border-violet-400/50 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-white/40">一句话意义</span>
                      <input
                        value={draft[h.id]?.why ?? ""}
                        onChange={(e) => set(h.id, { why: e.target.value })}
                        className="mt-1 h-9 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white/85 focus:border-violet-400/50 focus:outline-none"
                      />
                    </label>
                  </div>
                  <label className="mt-3 block">
                    <span className="text-[11px] text-white/40">描述</span>
                    <input
                      value={draft[h.id]?.desc ?? ""}
                      onChange={(e) => set(h.id, { desc: e.target.value })}
                      className="mt-1 h-9 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white/85 focus:border-violet-400/50 focus:outline-none"
                    />
                  </label>
                </div>
              ))}
            </div>

            <div className="relative mt-7 flex items-center justify-between gap-4">
              <button
                onClick={() => {
                  resetOverrides();
                  toast("已恢复默认六件事");
                  onClose();
                }}
                className="text-xs text-white/30 transition-colors hover:text-rose-300"
              >
                恢复默认
              </button>
              <button
                onClick={save}
                className="animate-gradient rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-8 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(124,58,237,0.4)] transition-transform duration-300 hover:scale-105"
              >
                保存
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
