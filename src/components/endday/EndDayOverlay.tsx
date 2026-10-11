import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useHabits } from "../../lib/habits";
import { useSettings } from "../../lib/settings";
import { keyToDate } from "../../lib/time";
import { useToday } from "../../hooks/useToday";
import StarDust from "../StarDust";
import SunsetSerenade from "./SunsetSerenade";

const TRANSITION_MS = 7600;

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

/** 按今天的分数与完成数，说更贴身的话 */
function closingLines(
  score: number | null,
  done: number
): { l1: string; l2: string } {
  if (score !== null && score >= 9 && done === 6) {
    return {
      l1: "满分的一天，六件事全部达成。",
      l2: "今天的你无可挑剔——去睡个理直气壮的好觉。",
    };
  }

  let l1: string;
  if (score === null) l1 = "今天没有打分，也没关系。";
  else if (score >= 9) l1 = "今天是闪闪发光的一天。";
  else if (score >= 7) l1 = "状态在线的一天，稳稳地向前。";
  else if (score >= 4) l1 = "普通但真实的一天。";
  else l1 = "今天有点难，但已经撑过来了。";

  let l2: string;
  if (done === 6) l2 = "六件事全部拿下，问心无愧，安心睡吧。";
  else if (done >= 4) l2 = "大部分事情都被你拿下了，剩下的交给明天。";
  else if (done >= 1) l2 = "完成的事不算少，你一直在往前走。";
  else l2 = "今天没有勾掉任何事——休息本身，也是日程的一部分。";

  return { l1, l2 };
}

export default function EndDayOverlay({
  open,
  onClose,
  score,
  notesCount,
}: {
  open: boolean;
  onClose: () => void;
  /** 今天的评分与记事数由父组件（DayRating）从自己的状态直接传入 */
  score: number | null;
  notesCount: number;
}) {
  const { done , defs } = useHabits();
  const { motionOn } = useSettings();
  const [phase, setPhase] = useState<"play" | "message">("play");
  // 「再看一遍」时递增，驱动日落转场重播
  const [playId, setPlayId] = useState(0);
  // WebKit（WKWebView/Safari）在窗口跨桌面空间切换或被完全遮挡后，
  // fixed 浮层的合成层可能保留视觉但命中测试区域失效——看得见、点不着。
  // 重新可见/聚焦时递增 epoch 强制重建浮层子树，刷新合成与命中测试。
  const [focusEpoch, setFocusEpoch] = useState(0);

  // 打开时回到转场阶段（同步重置一次，代价一次额外渲染；关动画时直接进寄语）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 每次打开需把持久挂载的 overlay 拨回初始阶段
    if (open) setPhase(motionOn ? "play" : "message");
  }, [open, motionOn]);

  // 浮层打开期间，窗口焦点/可见性恢复时重建子树（修复跨空间切换后点不动的问题）
  useEffect(() => {
    if (!open) return;
    const refresh = () => {
      if (!document.hidden) setFocusEpoch((n) => n + 1);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [open]);

  // 转场时长后进入寄语阶段
  useEffect(() => {
    if (!open || phase !== "play" || !motionOn) return;
    const t = window.setTimeout(() => setPhase("message"), TRANSITION_MS);
    return () => window.clearTimeout(t);
  }, [open, phase, motionOn]);

  // 锁滚动 + Esc 关闭
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // 用跨零点滚动的 today：overlay 开着过午夜时，日期行不再显示昨天
  const today = useToday();
  const now = keyToDate(today);
  const dateLine = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · 星期${WEEKDAY[now.getDay()]}`;

  const statsLine =
    score !== null
      ? `今天的分数 ${score} 分 · 六件事完成 ${done.length}/${defs.length}` +
        (notesCount > 0 ? ` · 记事 ${notesCount} 条` : "")
      : `六件事完成 ${done.length}/${defs.length}`;

  const closing = closingLines(score, done.length);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={focusEpoch}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 z-[70] overflow-hidden bg-[#05050b]"
        >
          {/* 日落转场（key 仅在「再看一遍」时变化，避免重播） */}
          <AnimatePresence>
            {phase === "play" && (
              <motion.div
                key={`play-${playId}`}
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9 }}
                className="absolute inset-0"
              >
                <SunsetSerenade />
              </motion.div>
            )}
          </AnimatePresence>

          {/* 寄语阶段 */}
          <AnimatePresence>
            {phase === "message" && (
              <motion.div
                key={`msg-${playId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.2 }}
                className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
              >
                <div className="pointer-events-none absolute inset-0 opacity-30">
                  <StarDust />
                </div>
                <div className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[48rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-950/40 blur-[130px]" />

                <div className="relative flex flex-col items-center gap-5">
                  {[
                    <p key="d" className="text-xs tracking-[0.35em] text-white/40">
                      {dateLine}
                    </p>,
                    <p key="s" className="text-sm text-white/55">
                      {statsLine}
                    </p>,
                    <h2
                      key="t"
                      className="font-display mt-4 text-4xl font-black tracking-tight text-white sm:text-6xl"
                    >
                      这一天，正式
                      <span className="text-gradient animate-gradient">落幕</span>
                    </h2>,
                    <p key="c1" className="mt-2 max-w-md text-sm leading-relaxed text-white/60">
                      {closing.l1}
                    </p>,
                    <p key="c2" className="max-w-md text-sm leading-relaxed text-white/45">
                      {closing.l2}
                    </p>,
                    <p key="n" className="font-display mt-6 text-2xl font-bold text-white/85 sm:text-3xl">
                      晚安 🌙 希望你永远快乐
                    </p>,
                  ].map((node, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.9, delay: 0.3 + i * 0.55 }}
                      className="flex justify-center"
                    >
                      {node}
                    </motion.div>
                  ))}

                  {/* 按钮行不做延迟入场：动画重播/子树重建期间也始终可见可点 */}
                  <div className="mt-10 flex items-center gap-4">
                    <button
                      onClick={onClose}
                      className="animate-gradient rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-8 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(124,58,237,0.4)] transition-transform duration-300 hover:scale-105"
                    >
                      明天见
                    </button>
                    {motionOn && (
                      <button
                        onClick={() => {
                          setPhase("play");
                          setPlayId((n) => n + 1);
                        }}
                        className="glass rounded-full px-6 py-3 text-sm text-white/70 transition-all hover:border-white/30 hover:text-white"
                      >
                        再看一遍
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 关闭 */}
          <button
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-white/50 backdrop-blur-sm transition-all hover:rotate-90 hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
