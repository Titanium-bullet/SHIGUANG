import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { toast } from "../../lib/toast";
import { uid, usePersisted } from "../../lib/storage";
import { daysUntil } from "../../lib/lab";
import { useMember } from "../../lib/membership";
import { useToday } from "../../hooks/useToday";
import { keyToDate } from "../../lib/time";

type Goal = {
  id: string;
  title: string;
  progress: number; // 0-100
  deadline: string; // "YYYY-MM-DD"，可为空串
  createdAt: number;
};

const PALETTE = ["#a78bfa", "#22d3ee", "#f472b6", "#34d399", "#fbbf24", "#818cf8"];
const ORBIT_DURATIONS = [16, 24, 34, 46, 60, 76]; // 秒/圈，外圈更慢
const MAX_GOALS = 6;

function deadlineLabel(key: string) {
  if (!key) return "无限期";
  const n = daysUntil(key);
  if (n < 0) return "已到期";
  if (n === 0) return "今天";
  if (n <= 31) return `${n} 天后`;
  return `${Math.round(n / 30)} 个月后`;
}

export default function Goals() {
  const { isPlus } = useMember();
  const today = useToday();
  const [goals, setGoals] = usePersisted<Goal[]>("aurora-goals-v1", []);
  const [draft, setDraft] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // 轨道分配：截止越近轨道越靠内；无截止的排最外。
  // daysUntil 显式传入 today 的零点：today 跨零点滚动后排序自动重算
  const ordered = useMemo(
    () =>
      [...goals].sort((a, b) => {
        const now = keyToDate(today);
        const da = a.deadline ? daysUntil(a.deadline, now) : Infinity;
        const db = b.deadline ? daysUntil(b.deadline, now) : Infinity;
        return da - db;
      }),
    [goals, today]
  );

  const selected = goals.find((g) => g.id === selectedId) ?? null;
  const avg = goals.length
    ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length)
    : 0;
  const doneCount = goals.filter((g) => g.progress >= 100).length;

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    if (!isPlus) {
      toast("目标星系是拾光Plus 权益，看看能解锁什么 ↓");
      window.setTimeout(() => {
        document
          .getElementById("member-card")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
      return;
    }
    if (goals.length >= MAX_GOALS) {
      toast(`星系已满（${MAX_GOALS} 颗），先实现一个吧`);
      return;
    }
    setGoals((prev) => [
      ...prev,
      { id: uid(), title: t, progress: 0, deadline: draftDate, createdAt: Date.now() },
    ]);
    setDraft("");
    setDraftDate("");
    toast(`「${t}」进入绕行轨道 ✧`);
  };

  const patch = (id: string, p: Partial<Goal>) =>
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, ...p } : g)));

  const remove = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setSelectedId(null);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      {/* 星系 */}
      <div className="glass noise relative flex items-center justify-center overflow-hidden rounded-[2rem] p-6 sm:p-8">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/15 blur-[90px]" />

        <div className="relative aspect-square w-[min(84vw,30rem)]">
          {/* 轨道环 + 行星 */}
          {ordered.map((g, i) => {
            const color = PALETTE[i % PALETTE.length];
            const size = 15 + (g.progress / 100) * 15;
            const dur = ORBIT_DURATIONS[i % ORBIT_DURATIONS.length];
            const reverse = i % 2 === 1;
            const isSelected = g.id === selectedId;
            return (
              <div key={g.id}>
                {/* 轨道虚线 */}
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/7"
                  style={{ width: 96 + i * 62, height: 96 + i * 62 }}
                />
                {/* 旋转层（pointer-events 穿透，只有行星可点） */}
                <div
                  className="orbit pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    width: 96 + i * 62,
                    height: 96 + i * 62,
                    animation: `spin-slow ${dur}s linear infinite${reverse ? " reverse" : ""}`,
                  }}
                >
                  {/* 行星（反向旋转保持文字端正；悬停暂停） */}
                  <div
                    className="planet-wrap pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2"
                    style={{
                      animation: `spin-slow ${dur}s linear infinite${reverse ? "" : " reverse"}`,
                    }}
                  >
                    <button
                      onClick={() => setSelectedId(isSelected ? null : g.id)}
                      title={`${g.title} · ${g.progress}% · ${deadlineLabel(g.deadline)}`}
                      aria-label={`目标 ${g.title}`}
                      className="pointer-events-auto block cursor-pointer rounded-full transition-transform duration-300 hover:scale-125"
                      style={{
                        width: size,
                        height: size,
                        backgroundColor: `${color}${g.progress >= 100 ? "" : "55"}`,
                        boxShadow: `0 0 ${(4 + g.progress / 100 * 16).toFixed(0)}px ${color}${
                          g.progress >= 100 ? "cc" : "66"
                        }`,
                        border: `1px solid ${color}`,
                        outline: isSelected ? "2px solid rgba(255,255,255,0.7)" : undefined,
                        outlineOffset: 3,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}

          {/* 恒星 */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div
              className="animate-gradient h-14 w-14 rounded-full bg-gradient-to-br from-amber-300 via-fuchsia-400 to-violet-500"
              style={{ boxShadow: "0 0 40px rgba(232,121,249,0.55)" }}
            />
          </div>

          {goals.length === 0 && (
            <div className="absolute inset-x-0 bottom-2 flex justify-center">
              <p className="rounded-full bg-black/40 px-4 py-2 text-center text-xs text-white/50 backdrop-blur-sm">
                星系空空如也。在右边添加第一个目标 ✧
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 控制台 */}
      <div className="flex flex-col gap-6">
        <div className="glass relative overflow-hidden rounded-[2rem] p-6">
          <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-fuchsia-500/12 blur-[60px]" />
          <p className="relative mb-4 text-xs tracking-[0.25em] text-white/35 uppercase">
            Launch Pad
          </p>
          <div className="relative space-y-3">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="想完成什么？"
              className="h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3.5 text-sm text-white/85 placeholder:text-white/25 focus:border-fuchsia-400/50 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={draftDate}
                min={today}
                onChange={(e) => setDraftDate(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-white/70 [color-scheme:dark] focus:border-fuchsia-400/50 focus:outline-none"
              />
              <button
                onClick={add}
                disabled={!draft.trim()}
                className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 px-4 text-sm font-medium text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
              >
                发射
              </button>
            </div>
            <p className="text-[11px] text-white/30">
              截止越近，轨道越靠内 · 最多 {MAX_GOALS} 颗
            </p>
          </div>

          <div className="relative mt-6 flex gap-4 border-t border-white/8 pt-4 text-center">
            <div className="flex-1">
              <p className="text-xl font-semibold text-white tabular-nums">
                {goals.length}
              </p>
              <p className="mt-0.5 text-[10px] text-white/35">在轨</p>
            </div>
            <div className="flex-1">
              <p className="text-xl font-semibold text-white tabular-nums">{avg}%</p>
              <p className="mt-0.5 text-[10px] text-white/35">平均进度</p>
            </div>
            <div className="flex-1">
              <p className="text-xl font-semibold text-emerald-300 tabular-nums">
                {doneCount}
              </p>
              <p className="mt-0.5 text-[10px] text-white/35">已点亮</p>
            </div>
          </div>
        </div>

        {/* 选中行星的编辑面板 */}
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="glass relative overflow-hidden rounded-[2rem] p-6"
            >
              <p className="mb-1 text-xs tracking-[0.25em] text-white/35 uppercase">
                Orbit Control
              </p>
              <h3 className="mb-5 text-lg font-semibold text-white">
                {selected.title}
              </h3>

              <label className="block text-xs text-white/40">
                进度 · {selected.progress}%
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={selected.progress}
                  onChange={(e) =>
                    patch(selected.id, { progress: Number(e.target.value) })
                  }
                  className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-fuchsia-400"
                  style={{
                    background: `linear-gradient(90deg, #e879f9 ${selected.progress}%, rgba(255,255,255,0.1) ${selected.progress}%)`,
                  }}
                />
              </label>

              <label className="mt-5 block text-xs text-white/40">
                截止日期 · {deadlineLabel(selected.deadline)}
                <input
                  type="date"
                  value={selected.deadline}
                  min={today}
                  onChange={(e) =>
                    patch(selected.id, { deadline: e.target.value })
                  }
                  className="mt-2 block h-10 w-full rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white/80 [color-scheme:dark] focus:border-fuchsia-400/50 focus:outline-none"
                />
              </label>

              <button
                onClick={() => remove(selected.id)}
                className="mt-5 text-[11px] text-white/30 transition-colors hover:text-rose-300"
              >
                移出星系
              </button>
            </motion.div>
          ) : (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="px-2 text-xs leading-relaxed text-white/30"
            >
              点击任意行星，调整它的进度与轨道。
              推进越多，行星越大越亮；进度拉满的那一刻，它会完全点亮。
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
