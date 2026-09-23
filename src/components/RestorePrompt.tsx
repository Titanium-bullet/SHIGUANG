import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { hasRealData, importAll, pickBackupFile } from "../lib/backup";
import { isTauri } from "../lib/tauri";
import { KEYS } from "../lib/keys";

const DISMISS_KEY = KEYS.restoreDismissed.key;

function dismissedThisSession() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * 空白恢复引导：这台设备上还没有任何记录时，主动提示可以从备份文件恢复，
 * 「失忆」之后的第一屏就能把数据找回来。可关闭，本次会话不再弹。
 * 同时挂全页拖拽导入：把备份 json 拖进页面任意位置即可导入（有无数据都可用）。
 */
export default function RestorePrompt() {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // 等首屏动画安定之后再检查，不和页面开场抢戏
    const t = window.setTimeout(() => {
      if (hasRealData()) return;
      if (dismissedThisSession()) return;
      setShown(true);
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  // 全页拖拽导入：importAll 自带格式校验和覆盖确认，误拖普通文件不会有副作用
  useEffect(() => {
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      const isJson =
        f.type === "application/json" || f.name.toLowerCase().endsWith(".json");
      if (!isJson) return;
      void importAll(f);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* 记不住就下次会话再弹一次，无碍 */
    }
    setShown(false);
  };

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16, transition: { duration: 0.25 } }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-label="恢复引导"
          className="glass fixed bottom-6 left-6 z-40 max-w-xs rounded-2xl p-4"
        >
          <p className="text-xs leading-relaxed text-white/70">
            🌌 {isTauri ? "这台电脑上" : "这台浏览器里"}
            还没有拾光的记录。如果有备份文件（aurora-backup-*.json），一键就能把想法、待办、打卡全部找回来。
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => void pickBackupFile()}
              className="h-8 rounded-xl bg-gradient-to-r from-fuchsia-400 to-violet-500 px-3 text-[11px] font-medium text-black transition-all hover:opacity-90"
            >
              选择备份文件恢复
            </button>
            <button
              onClick={dismiss}
              className="h-8 rounded-xl bg-white/5 px-3 text-[11px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              先空白着
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/30">
            也可以把备份 json 文件直接拖进页面任意位置。
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
