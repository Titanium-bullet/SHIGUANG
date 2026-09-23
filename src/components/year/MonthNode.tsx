import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { MONTH_NAMES, useYear } from "../../lib/year";

const NUM = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];

type Props = {
  month: number;
  isCurrent: boolean;
  isFuture: boolean;
};

function Orb({
  hasEntries,
  isCurrent,
  isFuture,
}: {
  hasEntries: boolean;
  isCurrent: boolean;
  isFuture: boolean;
}) {
  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      whileInView={{ scale: 1, opacity: 1 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      className="relative flex h-5 w-5 items-center justify-center"
    >
      {/* 光晕 */}
      {hasEntries && !isFuture && (
        <span
          className="absolute h-10 w-10 rounded-full"
          style={{
            background:
                  "radial-gradient(circle, rgba(232,121,249,0.35), rgba(34,211,238,0.12) 55%, transparent 75%)",
          }}
        />
      )}
      {isCurrent && (
        <span
          className="absolute inset-[-10px] rounded-full border border-cyan-300/50"
          style={{ animation: "pulse-ring 2.4s ease-out infinite" }}
        />
      )}
      <span
        className={`relative h-3.5 w-3.5 rounded-full ${
          isFuture
            ? "border border-dashed border-white/25 bg-transparent"
            : hasEntries
              ? "bg-gradient-to-br from-fuchsia-400 to-violet-300 shadow-[0_0_16px_rgba(232,121,249,0.8)]"
              : "bg-white/25"
        }`}
      />
    </motion.div>
  );
}

export default function MonthNode({ month, isCurrent, isFuture }: Props) {
  const { entriesOf, addEntry, removeEntry } = useYear();
  const entries = entriesOf(month);
  const side = month % 2 === 1 ? "left" : "right";
  const [draft, setDraft] = useState("");

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    addEntry(month, t);
    setDraft("");
  };

  return (
    <div className="grid grid-cols-[2.5rem_1fr] items-start gap-x-4 md:grid-cols-[1fr_5rem_1fr] md:gap-x-0">
      {/* 节点：移动端第一列，桌面居中列 */}
      <div className="relative z-10 col-start-1 row-start-1 flex justify-center pt-2.5 md:col-start-2 md:pt-3">
        <Orb
          hasEntries={entries.length > 0}
          isCurrent={isCurrent}
          isFuture={isFuture}
        />
      </div>

      {/* 内容：移动端第二列，桌面左右交替（无边框纯排版） */}
      <div
        className={`relative col-start-2 row-start-1 md:col-start-1 ${
          side === "right" ? "md:col-start-3" : ""
        }`}
      >
        {/* 连向主干的分支线 */}
        <motion.span
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={`absolute top-[27px] z-0 h-px w-4 bg-gradient-to-r from-white/30 to-white/5 max-md:-left-4 ${
            side === "left"
              ? "md:-right-10 md:w-10 md:bg-gradient-to-l"
              : "md:-left-10 md:w-10"
          } ${side === "left" ? "md:origin-right" : "md:origin-left"}`}
        />

        {/* 幽灵数字水印 */}
        <motion.span
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2 }}
          aria-hidden
          className={`pointer-events-none absolute -top-9 select-none text-[7rem] leading-none font-bold tracking-tighter text-white/[0.05] md:-top-12 md:text-[9rem] ${
            side === "left" ? "-right-2 md:right-2" : "-left-1 md:left-2"
          }`}
        >
          {NUM[month - 1]}
        </motion.span>

        <motion.div
          initial={{ opacity: 0, y: 28, x: side === "left" ? 28 : -28 }}
          whileInView={{ opacity: 1, y: 0, x: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className={`relative ${isFuture ? "opacity-40" : ""}`}
        >
          {/* 右侧（双数月）内容镜像右对齐，避免标题压在左侧幽灵数字上 */}
          <div
            className={`mb-4 flex items-baseline gap-3 ${
              side === "right" ? "flex-row-reverse" : ""
            }`}
          >
            <h4 className="font-display text-2xl font-bold text-white">
              {MONTH_NAMES[month - 1]}
            </h4>
            {isCurrent && (
              <span className="rounded-full bg-cyan-300/15 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                本月
              </span>
            )}
            {entries.length > 0 && (
              <span className="text-[11px] text-white/30">{entries.length} 条</span>
            )}
          </div>

          {isFuture ? (
            <p
              className={`py-1 text-sm text-white/35 ${
                side === "right" ? "text-right" : ""
              }`}
            >
              还未到来 ✧ 走到这里的那个月，它会亮起来
            </p>
          ) : (
            <>
              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {entries.map((e, i) => (
                    <motion.div
                      key={e.id}
                      layout
                      initial={{ opacity: 0, x: side === "left" ? -16 : 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                      transition={{
                        duration: 0.4,
                        delay: i * 0.05,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className={`group flex items-start gap-3 ${
                        side === "right" ? "flex-row-reverse" : ""
                      }`}
                    >
                      <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-gradient-to-r from-fuchsia-300 to-cyan-300" />
                      <p
                        className={`flex-1 text-[15px] leading-relaxed break-words text-white/70 ${
                          side === "right" ? "text-right" : ""
                        }`}
                      >
                        {e.text}
                      </p>
                      <button
                        onClick={() => removeEntry(month, e.id)}
                        aria-label="删除这条进展"
                        className="shrink-0 pt-0.5 text-[10px] text-white/20 transition-colors group-hover:text-white/45 hover:text-rose-300!"
                      >
                        ✕
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {entries.length === 0 && (
                  <p
                    className={`py-1 text-sm text-white/25 ${
                      side === "right" ? "text-right" : ""
                    }`}
                  >
                    {isCurrent ? "这个月还没记下进展。写第一条吧 ↓" : "这个月没有留下记录。"}
                  </p>
                )}
              </div>

              {!isFuture && (
                <div
                  className={`mt-5 flex items-center gap-2 ${
                    side === "right" ? "flex-row-reverse" : ""
                  }`}
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && add()}
                    placeholder="记下这个月的重要进展…"
                    className={`h-8 flex-1 border-b border-dashed border-white/15 bg-transparent px-0.5 text-sm text-white/85 placeholder:text-white/25 focus:border-fuchsia-400/60 focus:outline-none ${
                      side === "right" ? "text-right" : ""
                    }`}
                  />
                  <button
                    onClick={add}
                    disabled={!draft.trim()}
                    aria-label="添加进展"
                    className="shrink-0 text-xs text-white/40 transition-colors hover:text-white disabled:opacity-0"
                  >
                    记下 ↵
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
