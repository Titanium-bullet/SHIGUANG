import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { exportAll, pickBackupFile } from "../lib/backup";
import { navigate } from "../lib/router";

type Item = {
  id: string;
  icon: string;
  label: string;
  hint: string;
  run: () => void;
};

function goAndScroll(route: "home" | "lab" | "year" | "new", anchor?: string) {
  navigate(route);
  if (!anchor) return;
  window.setTimeout(() => {
    document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" });
  }, 480);
}

const ITEMS: Item[] = [
  { id: "home", icon: "⌂", label: "前往首页", hint: "打卡 · 打分 · 结束这一天", run: () => navigate("home") },
  { id: "lab", icon: "⌬", label: "前往实验室", hint: "想法 · 待办 · 信件", run: () => navigate("lab") },
  { id: "year", icon: "◔", label: "前往年度进度", hint: "时间树 · 月历", run: () => navigate("year") },
  { id: "plus", icon: "✦", label: "前往拾光Plus", hint: "会员功能", run: () => navigate("new") },
  {
    id: "daily",
    icon: "✓",
    label: "开始今日打卡",
    hint: "跳到六件事",
    run: () => goAndScroll("home", "daily"),
  },
  {
    id: "debrief",
    icon: "☾",
    label: "给今天打个分",
    hint: "打分 · 总结 · 结束这一天",
    run: () => goAndScroll("home", "debrief"),
  },
  {
    id: "focus",
    icon: "✧",
    label: "开始专注",
    hint: "专注星核",
    run: () => goAndScroll("new", "focus-section"),
  },
  { id: "backup", icon: "⇩", label: "导出数据备份", hint: "全部本地数据", run: () => exportAll() },
  {
    id: "restore",
    icon: "⇧",
    label: "导入数据备份",
    hint: "从备份 json 恢复全部数据",
    run: () => void pickBackupFile(),
  },
];

/** Ctrl/⌘ + K 快捷面板：跳转与常用动作 */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-palette", onOpen);
    };
  }, []);

  // 打开时聚焦输入框（重置逻辑在 close() 里：关闭即清空，下次打开必然干净）
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setCursor(0);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter((it) =>
      (it.label + it.hint).toLowerCase().includes(q)
    );
  }, [query]);

  const fire = (it: Item) => {
    close();
    it.run();
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % Math.max(1, filtered.length));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c - 1 + filtered.length) % Math.max(1, filtered.length));
    }
    if (e.key === "Enter" && filtered[cursor]) {
      e.preventDefault();
      fire(filtered[cursor]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={close}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/60 p-4 pt-[16vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full max-w-md overflow-hidden rounded-3xl bg-[#0c0c16]/95 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center gap-3 border-b border-white/8 px-5 py-4">
              <span className="text-white/40">⌕</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0); // 输入变化后高亮回到第一项
                }}
                onKeyDown={onInputKey}
                placeholder="搜索页面或动作…"
                className="flex-1 bg-transparent text-sm text-white/90 placeholder:text-white/30 focus:outline-none"
              />
              <kbd className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-white/40">
                ESC
              </kbd>
            </div>
            <div className="max-h-[46vh] overflow-y-auto p-2">
              {filtered.map((it, i) => (
                <button
                  key={it.id}
                  onClick={() => fire(it)}
                  onMouseEnter={() => setCursor(i)}
                  className={`flex w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition-colors ${
                    i === cursor ? "bg-white/10" : "hover:bg-white/5"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm ${
                      i === cursor
                        ? "bg-gradient-to-br from-violet-500 to-cyan-400 text-white"
                        : "bg-white/6 text-white/50"
                    }`}
                  >
                    {it.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-white/85">{it.label}</span>
                    <span className="block truncate text-[11px] text-white/35">{it.hint}</span>
                  </span>
                  {i === cursor && (
                    <kbd className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-white/40">
                      ↵
                    </kbd>
                  )}
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-white/30">
                  没有匹配的动作
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
