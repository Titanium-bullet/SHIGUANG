import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  daysSinceBackup,
  exportAll,
  REMIND_INTERVAL_LABEL,
  shouldRemindBackup,
  snoozeBackupReminder,
} from "../lib/backup";
import { isTauri } from "../lib/tauri";

/**
 * 备份提醒：超过提醒间隔没导出备份（或从没备份但有数据）时，
 * 左下角温和提醒一次。间隔按平台区分：网页版 7 天，App 每年一次
 * （App 的数据文件本身已被时间机器 / iCloud 持续备份，见 lib/backup.ts）。
 * 导出或点「不再提醒」后一个间隔内不再出现。
 */
export default function BackupReminder() {
  const [shown, setShown] = useState(false);
  const [days, setDays] = useState<number | null>(null);

  useEffect(() => {
    // 等首屏动画安定之后再检查，不和页面开场抢戏
    const t = window.setTimeout(() => {
      if (!shouldRemindBackup()) return;
      setDays(daysSinceBackup());
      setShown(true);
    }, 2500);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16, transition: { duration: 0.25 } }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-label="备份提醒"
          className="glass fixed bottom-6 left-6 z-40 max-w-xs rounded-2xl p-4"
        >
          <p className="text-xs leading-relaxed text-white/70">
            🌙 {days === null ? "还没有备份过数据" : `已有 ${days} 天没备份数据了`}
            。
            {isTauri
              ? "拾光的一切都保存在这台电脑的数据文件里（时间机器 / iCloud 也在持续备份它）；每年导出一份存到别处，多一道保险。"
              : "拾光的一切都存在这台浏览器里，清除网站数据就会消失——建议导出一份存好。"}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                exportAll();
                setShown(false);
              }}
              className="h-8 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-3 text-[11px] font-medium text-black transition-all hover:opacity-90"
            >
              立即导出
            </button>
            <button
              onClick={() => {
                snoozeBackupReminder();
                setShown(false);
              }}
              className="h-8 rounded-xl bg-white/5 px-3 text-[11px] text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              {REMIND_INTERVAL_LABEL}内不再提醒
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
