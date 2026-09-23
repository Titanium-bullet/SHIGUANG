import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { daysUntil, useLab, type Letter } from "../../lib/lab";
import { formatDate, formatDateKey } from "../../lib/time";

function isoDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function countdown(l: Letter): string {
  const n = daysUntil(l.unlockAt);
  if (n > 1) return `${n} 天后开启`;
  if (n === 1) return "明天开启";
  return "今天开启";
}

function LetterCard({ letter }: { letter: Letter }) {
  const { openLetter, removeLetter } = useLab();
  const days = daysUntil(letter.unlockAt);
  const opened = letter.openedAt !== null;
  const ready = !opened && days <= 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`group relative overflow-hidden rounded-[1.5rem] border p-6 ${
        ready
          ? "border-cyan-300/40 shadow-[0_0_32px_rgba(34,211,238,0.18)]"
          : opened
            ? "border-white/12 bg-white/[0.03]"
            : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-fuchsia-500/10 blur-[60px]" />

      <div className="relative mb-4 flex items-center justify-between">
        <span className="text-[11px] tracking-widest text-white/35">
          写于 {formatDate(letter.createdAt)}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
              opened
                ? "bg-white/8 text-white/50"
                : ready
                  ? "animate-gradient bg-gradient-to-r from-violet-500 to-cyan-400 text-white"
                  : "bg-violet-500/15 text-violet-200/80"
            }`}
          >
            {opened ? "已开启" : countdown(letter)}
          </span>
          <button
            onClick={() => removeLetter(letter.id)}
            aria-label="烧掉这封信"
            className="text-xs text-white/25 transition-colors group-hover:text-white/50 hover:text-rose-300!"
          >
            ✕
          </button>
        </div>
      </div>

      {opened ? (
        <motion.div
          initial={{ filter: "blur(10px)", opacity: 0 }}
          animate={{ filter: "blur(0px)", opacity: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="relative"
        >
          <p className="text-sm leading-loose break-words whitespace-pre-wrap text-white/80">
            {letter.text}
          </p>
          <p className="mt-5 text-right text-xs text-white/40">
            —— 来自 {formatDate(letter.createdAt)} 的你
            <span className="ml-2 text-white/25">
              于 {formatDate(letter.openedAt!)} 开启
            </span>
          </p>
        </motion.div>
      ) : ready ? (
        <div className="relative flex flex-col items-center justify-center gap-4 py-8">
          <motion.span
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            className="text-3xl"
          >
            ✉
          </motion.span>
          <p className="text-xs text-white/50">
            这封信已经到了开启的日子（{formatDateKey(letter.unlockAt)}）
          </p>
          <button
            onClick={() => openLetter(letter.id)}
            className="animate-gradient rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-6 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(124,58,237,0.4)] transition-transform duration-300 hover:scale-105"
          >
            开启信件
          </button>
        </div>
      ) : (
        <div className="relative select-none py-6">
          <p className="pointer-events-none blur-[6px] text-sm leading-loose text-white/60">
            {letter.text}
          </p>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="glass rounded-full px-4 py-2 text-xs text-white/60">
              🔒 {countdown(letter)}
            </span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default function LettersPanel({ embedded = false }: { embedded?: boolean }) {
  const { letters, addLetter } = useLab();
  const [draft, setDraft] = useState("");
  const [unlockAt, setUnlockAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return isoDate(d);
  });

  const tomorrow = isoDate(new Date(Date.now() + 86_400_000));

  const sorted = [...letters].sort((a, b) => {
    const aOpen = a.openedAt !== null;
    const bOpen = b.openedAt !== null;
    if (aOpen !== bOpen) return aOpen ? 1 : -1;
    if (!aOpen) return a.unlockAt.localeCompare(b.unlockAt);
    return b.createdAt - a.createdAt;
  });

  const send = () => {
    const t = draft.trim();
    if (!t) return;
    addLetter(t, unlockAt);
    setDraft("");
  };

  return (
    <div
      className={
        embedded
          ? "relative"
          : "glass noise relative overflow-hidden rounded-[2rem] p-6 sm:p-8"
      }
    >
      <div className="pointer-events-none absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-fuchsia-500/12 blur-[80px]" />

      <div className="relative mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400/30 to-rose-500/10 text-lg">
            ✉
          </span>
          <div>
            <h3 className="text-lg font-semibold text-white">给未来的自己</h3>
            <p className="mt-0.5 text-xs text-white/40">
              写一封信，定个日子，到时候才能拆开
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/45">
          {letters.length} 封信
        </span>
      </div>

      <div className="relative mb-8 grid gap-3 rounded-[1.5rem] border border-white/10 bg-black/20 p-5 lg:grid-cols-[1fr_auto_auto]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          placeholder="对未来的自己说点什么…（此刻的烦恼、期待、或者一个约定）"
          className="min-h-[72px] flex-1 resize-none rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm leading-relaxed text-white/85 placeholder:text-white/25 focus:border-fuchsia-400/50 focus:outline-none"
        />
        <div className="flex flex-col gap-3">
          <label className="text-[11px] text-white/35">
            开启日期
            <input
              type="date"
              value={unlockAt}
              min={tomorrow}
              onChange={(e) => setUnlockAt(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm text-white/85 [color-scheme:dark] focus:border-fuchsia-400/50 focus:outline-none"
            />
          </label>
          <button
            onClick={send}
            disabled={!draft.trim()}
            className="animate-gradient rounded-xl bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-6 py-2.5 text-sm font-semibold text-white transition-transform duration-300 hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:scale-100"
          >
            寄往未来 →
          </button>
        </div>
      </div>

      <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence initial={false}>
          {sorted.map((l) => (
            <LetterCard key={l.id} letter={l} />
          ))}
        </AnimatePresence>

        {letters.length === 0 && (
          <div className="flex h-44 flex-col items-center justify-center gap-3 rounded-[1.5rem] border border-dashed border-white/10 text-center sm:col-span-2 lg:col-span-3">
            <motion.span
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              className="text-2xl opacity-40"
            >
              ✉
            </motion.span>
            <p className="max-w-xs text-xs leading-relaxed text-white/30">
              还没有信。写一封给三个月后的自己——那时的你打开它，会感谢现在落笔的这分钟。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
