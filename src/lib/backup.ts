import { downloadDir } from "@tauri-apps/api/path";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { askConfirm } from "./confirm";
import { isDataKey, isExportedKey, KEYS } from "./keys";
import { kv } from "./store";
import { isTauri } from "./tauri";
import { safeWrite } from "./storage";
import { toast } from "./toast";

const PREFIX = "aurora-";
const LAST_BACKUP_KEY = KEYS.lastBackup.key;
const BACKUP_SNOOZE_KEY = KEYS.backupSnooze.key;
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const YEAR_MS = 365 * DAY_MS;
/**
 * 备份提醒节奏（按平台区分，用户确认于 2026-09）：
 * - 网页版 7 天：localStorage 脆弱，清站点数据即「失忆」，勤提醒是安全网；
 * - App 每年一次：数据文件本身已被时间机器 / iCloud 持续备份，
 *   应用内导出只是额外的异地副本，按用户要求不频繁打扰。
 * 导出动作本身只是写一个小 JSON 文件，与性能无关。
 */
export const REMIND_INTERVAL_MS = isTauri ? YEAR_MS : WEEK_MS;
export const REMIND_INTERVAL_LABEL = isTauri ? "一年" : "7 天";

function markBackedUp() {
  safeWrite(LAST_BACKUP_KEY, String(Date.now()));
}

/**
 * 是否存在任何用户真实数据（配置类 key 不算，空白时用于弹出恢复引导）。
 * 注意不能只看 key 是否存在：usePersisted 首次挂载就会把空数组/空对象写进去，
 * 所以「有数据」必须是一条非空的数据结构。
 */
export function hasRealData() {
  for (const k of kv.keys()) {
    if (!k.startsWith(PREFIX)) continue;
    if (!isDataKey(k)) continue;
    try {
      const v = JSON.parse(kv.get(k) ?? "null");
      if (v == null) continue;
      if (Array.isArray(v)) {
        if (v.length > 0) return true;
      } else if (typeof v === "object") {
        if (Object.keys(v).length > 0) return true;
      } else {
        return true;
      }
    } catch {
      return true; // 解析不了的残留数据也按有数据处理，宁可少弹不多弹
    }
  }
  return false;
}

/** 是否该弹备份提醒：超过提醒间隔没备份过（或从没备份但有数据）且最近没被暂停 */
export function shouldRemindBackup(): boolean {
  try {
    const snoozedAt = kv.get(BACKUP_SNOOZE_KEY);
    if (snoozedAt && Date.now() - Number(snoozedAt) < REMIND_INTERVAL_MS) return false;
    const last = kv.get(LAST_BACKUP_KEY);
    if (!last) return hasRealData();
    return Date.now() - Number(last) > REMIND_INTERVAL_MS;
  } catch {
    return false;
  }
}

/** 「7 天内不再提醒」 */
export function snoozeBackupReminder() {
  safeWrite(BACKUP_SNOOZE_KEY, String(Date.now()));
}

/** 距上次备份的天数；从没备份过（或记录无效）返回 null */
export function daysSinceBackup(): number | null {
  const last = kv.get(LAST_BACKUP_KEY);
  if (!last) return null;
  const n = Number(last);
  return Number.isFinite(n) ? Math.floor((Date.now() - n) / 86_400_000) : null;
}

type BackupFile = {
  app: "aurora-backup";
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
};

function dateStamp() {
  const p = (n: number) => String(n).padStart(2, "0");
  const d = new Date();
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

function timeStamp() {
  const p = (n: number) => String(n).padStart(2, "0");
  const d = new Date();
  return `${p(d.getHours())}${p(d.getMinutes())}`;
}

function collectData() {
  const data: Record<string, unknown> = {};
  let count = 0;
  for (const k of kv.keys()) {
    if (!k.startsWith(PREFIX)) continue;
    if (!isExportedKey(k)) continue;
    try {
      data[k] = JSON.parse(kv.get(k) ?? "null");
      count++;
    } catch {
      /* skip broken entries */
    }
  }
  return { data, count };
}

/** 把导出内容落到用户拿得到的地方：App 直接写下载文件夹，网页走浏览器下载 */
async function saveExportFile(filename: string, content: string): Promise<string> {
  if (isTauri) {
    const dir = await downloadDir();
    const full = dir.endsWith("/") ? `${dir}${filename}` : `${dir}/${filename}`;
    await writeTextFile(full, content, { create: true });
    return full;
  }
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return "";
}

export async function exportAll() {
  const { data, count } = collectData();
  if (count === 0) {
    toast("还没有可备份的数据");
    return;
  }
  const backup: BackupFile = {
    app: "aurora-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  try {
    const dest = await saveExportFile(
      `aurora-backup-${dateStamp()}.json`,
      JSON.stringify(backup, null, 2)
    );
    markBackedUp();
    toast(isTauri ? `已导出 ${count} 组数据到 ${dest}` : `已导出 ${count} 组数据`);
  } catch (e) {
    console.error("导出失败", e);
    toast("⚠️ 导出失败，请重试");
  }
}

/** 覆盖导入前把现有数据自动存一份，防手滑（安全快照，不计入正式备份节奏） */
async function snapshotCurrent() {
  const { data, count } = collectData();
  if (count === 0) return;
  const backup: BackupFile = {
    app: "aurora-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  try {
    const dest = await saveExportFile(
      `aurora-snapshot-${dateStamp()}-${timeStamp()}.json`,
      JSON.stringify(backup, null, 2)
    );
    toast(isTauri ? `已把当前数据快照存到 ${dest}` : "已自动下载当前数据的快照，覆盖错了也导得回来");
  } catch (e) {
    console.error("快照保存失败", e);
    toast("⚠️ 当前数据快照没能保存，已中止导入以防丢失");
    throw e;
  }
}

export async function importAll(file: File) {
  let text: string;
  try {
    text = await file.text();
  } catch {
    toast("文件读取失败，导入取消");
    return;
  }
  await importFromText(text);
}

export async function importFromText(text: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    toast("文件不是有效的 JSON，导入失败");
    return;
  }

  const b = parsed as BackupFile;
  if (
    b?.app !== "aurora-backup" ||
    typeof b.data !== "object" ||
    b.data === null
  ) {
    toast("这不是本站的备份文件，导入取消");
    return;
  }

  const keys = Object.keys(b.data).filter((k) => k.startsWith(PREFIX));
  if (keys.length === 0) {
    toast("备份文件里没有数据，导入取消");
    return;
  }

  const blank = !hasRealData();
  const ok = await askConfirm(
    blank
      ? `将写入 ${keys.length} 组数据（打卡 / 想法 / 待办 / 信件 / 年度进度），当前还是空白，不会覆盖任何数据。确定导入吗？`
      : `将写入 ${keys.length} 组数据（打卡 / 想法 / 待办 / 信件 / 年度进度），当前数据会被覆盖（覆盖前自动保存一份快照）。确定导入吗？`
  );
  if (!ok) return;

  if (!blank) await snapshotCurrent();

  let failed = 0;
  for (const k of keys) {
    try {
      kv.set(k, JSON.stringify(b.data[k]));
    } catch {
      failed++;
    }
  }
  if (failed > 0) {
    toast(`⚠️ 有 ${failed} 组数据写入失败（空间已满或被禁用），请清理后再试`);
    return;
  }
  markBackedUp();
  toast("导入成功，页面即将刷新");
  setTimeout(() => window.location.reload(), 800);
}

/** 选择备份文件并导入：App 走原生文件对话框，网页用隐藏 input */
export async function pickBackupFile() {
  if (isTauri) {
    try {
      const path = await openDialog({
        multiple: false,
        filters: [{ name: "拾光备份", extensions: ["json"] }],
      });
      if (typeof path !== "string") return;
      await importFromText(await readTextFile(path));
    } catch (e) {
      console.error("读取备份文件失败", e);
      toast("读取备份文件失败");
    }
    return;
  }
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.onchange = () => {
    const f = input.files?.[0];
    if (f) void importAll(f);
  };
  input.click();
}
