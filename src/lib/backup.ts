import { downloadDir } from "@tauri-apps/api/path";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { askConfirm } from "./confirm";
import { kv } from "./store";
import { isTauri } from "./tauri";
import { safeWrite } from "./storage";
import { toast } from "./toast";

const PREFIX = "aurora-";
const LAST_BACKUP_KEY = "aurora-last-backup-v1";
const BACKUP_SNOOZE_KEY = "aurora-backup-remind-snooze-v1";
const WEEK_MS = 7 * 86_400_000;

/** 真实用户数据的 key（精确匹配；配置与元信息 key 不算数，不触发备份提醒） */
const DATA_KEYS = new Set([
  "aurora-habits-v1",
  "aurora-habits-custom-v1",
  "aurora-todos-v1",
  "aurora-ideas-v1",
  "aurora-letters-v1",
  "aurora-moods-v1",
  "aurora-reviews-v1",
  "aurora-wishes-v1",
  "aurora-daylog-v1",
  "aurora-daynotes-v1",
  "aurora-cal-v1",
  "aurora-goals-v1",
  "aurora-focus-v1",
  "aurora-tree-habits-v1",
  "aurora-tree-log-v1",
  "aurora-tree-water-v1",
]);
/** 按年分 key 的真实数据（前缀匹配） */
const DATA_KEY_PREFIXES = ["aurora-year-"];

/** 不随备份导出的本地元信息（备份节奏 / 提醒暂停 / 一次性迁移 flag） */
const META_KEYS = new Set([
  "aurora-last-backup-v1",
  "aurora-backup-remind-snooze-v1",
  "aurora-restore-dismissed",
  "aurora-focus-presets-migrated",
]);

function isDataKey(k: string): boolean {
  if (DATA_KEYS.has(k)) return true;
  return DATA_KEY_PREFIXES.some((p) => k.startsWith(p));
}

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

/** 是否该弹备份提醒：7 天内没备份过（或从没备份但有数据）且最近没被暂停 */
export function shouldRemindBackup(): boolean {
  try {
    const snoozedAt = kv.get(BACKUP_SNOOZE_KEY);
    if (snoozedAt && Date.now() - Number(snoozedAt) < WEEK_MS) return false;
    const last = kv.get(LAST_BACKUP_KEY);
    if (!last) return hasRealData();
    return Date.now() - Number(last) > WEEK_MS;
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
    if (META_KEYS.has(k)) continue;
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
