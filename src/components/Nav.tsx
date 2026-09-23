import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { useEffect, useState } from "react";
import { useFps } from "../hooks/useFps";
import { exportAll, pickBackupFile } from "../lib/backup";
import { navigate, ROUTE_LINKS, useHashRoute } from "../lib/router";
import { useSettings } from "../lib/settings";

function FpsPill() {
  const fps = useFps();
  const color =
    fps >= 50 ? "bg-emerald-400" : fps >= 30 ? "bg-amber-400" : "bg-rose-400";
  const glow =
    fps >= 50
      ? "shadow-[0_0_10px_2px_rgba(52,211,153,0.7)]"
      : fps >= 30
        ? "shadow-[0_0_10px_2px_rgba(251,191,36,0.7)]"
        : "shadow-[0_0_10px_2px_rgba(251,113,133,0.7)]";

  return (
    <div
      className="glass hidden items-center gap-2 rounded-xl px-3 py-2 lg:flex"
      title="实时渲染帧率"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${color} ${glow}`} />
      <span className="text-xs font-medium tabular-nums text-white/70">
        {fps} <span className="text-white/35">FPS</span>
      </span>
    </div>
  );
}

function MotionToggle() {
  const { motionOn, toggleMotion } = useSettings();
  return (
    <button
      onClick={toggleMotion}
      title={motionOn ? "暂停全部动画" : "恢复全部动画"}
      aria-label="切换动画"
      className={`glass flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 hover:border-white/30 ${
        motionOn ? "text-cyan-300" : "text-white/40"
      }`}
    >
      {motionOn ? (
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 12h3l3-8 4 16 3-8h3" />
          <circle cx="21" cy="12" r="1" fill="currentColor" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
        >
          <path d="M9 5v14M15 5v14" />
        </svg>
      )}
    </button>
  );
}

function BackupMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-backup]")) setOpen(false);
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [open]);

  return (
    <div data-backup className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title="数据备份"
        aria-label="数据备份"
        className={`glass flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 hover:border-white/30 ${
          open ? "text-cyan-300" : "text-white/60"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="glass absolute right-0 top-11 z-50 w-44 rounded-2xl p-2"
          >
            <button
              onClick={() => {
                exportAll();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-white/70 transition-colors hover:bg-white/8 hover:text-white"
            >
              <span className="text-cyan-300">↓</span> 导出备份
            </button>
            <button
              onClick={() => {
                void pickBackupFile();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-white/70 transition-colors hover:bg-white/8 hover:text-white"
            >
              <span className="text-fuchsia-300">↑</span> 导入备份
            </button>
            <p className="px-3 pt-1.5 pb-1 text-[10px] leading-relaxed text-white/30">
              备份包含打卡、想法、待办、信件与年度进度
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Nav() {
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });
  const route = useHashRoute();

  return (
    <>
      <motion.div
        style={{ scaleX: bar }}
        className="fixed left-0 top-0 z-50 h-[3px] w-full origin-left bg-gradient-to-r from-violet-500 via-cyan-400 to-pink-400"
      />
      <motion.nav
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="fixed left-1/2 top-5 z-40 w-[min(94%,68rem)] -translate-x-1/2"
      >
        <div className="glass flex items-center justify-between rounded-2xl px-4 py-3 sm:px-5">
          <button
            onClick={() => navigate("home")}
            className="group flex items-center gap-2.5"
          >
            <svg
              viewBox="0 0 64 64"
              className="h-8 w-8 rounded-xl transition-transform duration-500 group-hover:scale-110"
            >
              <defs>
                <linearGradient id="nav-moon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#a78bfa" />
                  <stop offset=".5" stopColor="#22d3ee" />
                  <stop offset="1" stopColor="#f472b6" />
                </linearGradient>
              </defs>
              <rect
                width="64"
                height="64"
                rx="14"
                fill="#0a0a16"
                stroke="rgba(255,255,255,0.12)"
              />
              <path
                d="M40 12 a22 22 0 1 0 0 40 a17 17 0 1 1 0 -40 Z"
                fill="url(#nav-moon)"
              />
              <path
                d="M42 26 C43.5 31 45 32.5 50 34 C45 35.5 43.5 37 42 42 C40.5 37 39 35.5 34 34 C39 32.5 40.5 31 42 26 Z"
                fill="#fff"
              />
            </svg>
            <span className="hidden text-sm font-semibold tracking-wide text-white sm:block">
              拾光<span className="ml-1 text-[10px] font-normal tracking-[0.3em] text-white/35">SHIGUANG</span>
            </span>
          </button>

          <div className="flex items-center gap-1">
            {ROUTE_LINKS.map((l) => {
              const active = route === l.route;
              return (
                <button
                  key={l.route}
                  onClick={() => navigate(l.route)}
                  className="relative rounded-lg px-2.5 py-2 text-xs text-white/60 transition-colors hover:text-white sm:px-4 sm:text-sm"
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white/10 ring-1 ring-white/15"
                    />
                  )}
                  <span
                    className={`relative ${active ? "font-medium text-white" : ""}`}
                  >
                    {l.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => window.dispatchEvent(new Event("open-palette"))}
              aria-label="打开快捷面板"
              title="快捷面板（Ctrl/⌘ + K）"
              className="glass hidden h-9 items-center gap-2 rounded-xl px-3 text-xs text-white/45 transition-all hover:border-white/30 hover:text-white lg:flex"
            >
              ⌕ <kbd className="rounded bg-white/8 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
            </button>
            <FpsPill />
            <MotionToggle />
            <BackupMenu />
          </div>
        </div>
      </motion.nav>
    </>
  );
}
