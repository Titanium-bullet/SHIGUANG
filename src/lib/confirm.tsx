import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

type Ask = (message: string) => Promise<boolean>;

let ask: Ask | null = null;

/**
 * 应用内确认对话框（替代 window.confirm）。
 * WKWebView 里 JS 原生 confirm 不可靠，且应用内样式更统一。
 * Host 未挂载时兜底回 window.confirm。
 */
export function askConfirm(message: string): Promise<boolean> {
  if (ask) return ask(message);
  return Promise.resolve(window.confirm(message));
}

export function registerConfirmHost(fn: Ask) {
  ask = fn;
}

/** 挂在 App 根部的确认对话框宿主，配合 askConfirm 使用 */
export default function ConfirmHost() {
  const [state, setState] = useState<{
    message: string;
    resolve: (ok: boolean) => void;
  } | null>(null);

  useEffect(() => {
    registerConfirmHost(
      (message) =>
        new Promise<boolean>((resolve) => setState({ message, resolve })),
    );
    return () => registerConfirmHost(null as unknown as Ask);
  }, []);

  const answer = (ok: boolean) => {
    state?.resolve(ok);
    setState(null);
  };

  // 弹窗开着时 Escape = 取消。确认框多用于「覆盖导入」这类不可逆操作，
  // 默认焦点也放在「取消」上，误按回车不会直接执行
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      state.resolve(false);
      setState(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  return (
    <AnimatePresence>
      {state && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="确认操作"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="glass w-full max-w-xs rounded-3xl bg-[#0c0c16]/95 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
          >
            <p className="text-xs leading-relaxed text-white/80">
              {state.message}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => answer(false)}
                autoFocus
                className="h-8 rounded-xl bg-white/5 px-4 text-[11px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                取消
              </button>
              <button
                onClick={() => answer(true)}
                className="h-8 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 text-[11px] font-medium text-black transition-all hover:opacity-90"
              >
                确定导入
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
