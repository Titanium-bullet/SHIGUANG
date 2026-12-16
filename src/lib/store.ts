import { appDataDir } from "@tauri-apps/api/path";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { mkdir, readTextFile, rename, writeTextFile } from "@tauri-apps/plugin-fs";
import { toast } from "./toast";
import { isTauri } from "./tauri";

// 注意：Tauri API 必须静态导入而非动态 import()。
// 网页版构建（vite-plugin-singlefile 会内联动态 import）下，动态加载会打乱
// 模块初始化顺序，引发 "Cannot access 'xx' before initialization"。
// 这些模块顶层无副作用，静态导入在纯浏览器环境同样安全（只有调用才需要
// Tauri 环境，而调用点全部被 fileMode / isTauri 守卫）。

const DATA_FILE = "shiguang-data.json";

/** Tauri v2 的 path API 返回不带末尾分隔符，拼接时必须自己补 */
function joinPath(base: string, name: string): string {
  return base.endsWith("/") ? `${base}${name}` : `${base}/${name}`;
}

let fileMode = false;
const mem = new Map<string, string>();
let dataDir = "";
let saving: Promise<void> | null = null;
let pendingRewrite = false;
// 高频写（打字每个字符、连续勾选）的落盘防抖：合并 300ms 内的写，
// 真正写入仍走 flush() 的原子写 + 并发合并；关窗/隐藏的立即 flush 不受影响
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const FLUSH_DEBOUNCE_MS = 300;

/** 应用启动时调用一次：网页端无操作；App 端读数据文件，失败则尝试从 webview 自带的 localStorage 迁移 */
export async function initStore(): Promise<void> {
  if (!isTauri) return;
  try {
    dataDir = await appDataDir();
    // 数据目录可能还不存在（首次运行），writeTextFile 不会自动建父目录
    await mkdir(dataDir, { recursive: true }).catch(() => {});
    let text: string | null = null;
    try {
      text = await readTextFile(joinPath(dataDir, DATA_FILE));
    } catch {
      // 数据文件还不存在（首次运行）：把 webview 里残留的 aurora 数据搬进来（升级路径）
      migrateFromNative();
    }
    if (text !== null) {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (parsed && typeof parsed === "object") {
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string") mem.set(k, v);
          }
        }
      } catch {
        // 数据文件损坏：原样另存一份，再从空数据（或 webview 残留）启动。
        // 不这样做的话，启动后的第一次写盘就会用空数据覆盖掉唯一还能抢救的原始文件
        await preserveCorruptFile(text);
        migrateFromNative();
      }
    }
    fileMode = true;

    // 兜底 flush：页面隐藏 / 窗口关闭请求时把内存写盘
    window.addEventListener("pagehide", () => void flush());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") void flush();
    });
    try {
      void getCurrentWindow().onCloseRequested(async (e) => {
        // 还有没落盘的改动（防抖窗口内，或正在写）：拦下关闭，写完再关。
        // 不拦的话窗口先被销毁，最后 300ms 内的改动会丢
        if (debounceTimer === null && saving === null) return;
        e.preventDefault();
        await flush();
        try {
          await getCurrentWindow().destroy();
        } catch {
          /* 销毁失败就留给系统按正常流程关闭 */
        }
      });
    } catch {
      /* 拿不到窗口句柄时靠 pagehide 兜底 */
    }
  } catch (e) {
    // 插件不可用等极端情况：退回原生 localStorage，保证应用仍可用
    console.error("数据文件存储初始化失败，退回浏览器存储", e);
    fileMode = false;
  }
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** 把读不懂的数据文件原样另存（文件名带时间），提示晚一点发：启动时 toast 宿主还没挂载 */
async function preserveCorruptFile(text: string) {
  const d = new Date();
  const name = `${DATA_FILE.replace(/\.json$/, "")}.corrupt-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.json`;
  console.error("数据文件损坏，已另存为", name);
  try {
    await writeTextFile(joinPath(dataDir, name), text, { create: true });
  } catch (e) {
    console.error("损坏的数据文件没能另存", e);
  }
  setTimeout(
    () => toast("⚠️ 数据文件损坏，原文件已另存为 " + name + "。可从备份恢复记录"),
    3000
  );
}

function migrateFromNative() {
  try {
    let moved = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith("aurora-")) continue;
      const v = localStorage.getItem(k);
      if (v != null) {
        mem.set(k, v);
        moved++;
      }
    }
    if (moved > 0) console.info(`已从浏览器存储迁移 ${moved} 组数据到数据文件`);
  } catch {
    /* 无原生存储可用就当没有 */
  }
}

function serialize(): string {
  return JSON.stringify(Object.fromEntries(mem), null, 1);
}

/** 把当前内存全量写入数据文件（tmp + rename 原子写）。并发调用自动合并。 */
export function flush(): Promise<void> {
  if (!fileMode) return Promise.resolve();
  // 立即落盘：取消挂起的防抖（防抖回调再调 flush 也无害）
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (saving) {
    pendingRewrite = true;
    return saving;
  }
  const payload = serialize();
  saving = (async () => {
    const tmp = joinPath(dataDir, `${DATA_FILE}.tmp`);
    try {
      await writeTextFile(tmp, payload, { create: true });
      await rename(tmp, joinPath(dataDir, DATA_FILE));
    } catch (e) {
      console.error("数据文件原子写入失败，补建目录后直接覆盖", e);
      try {
        await mkdir(dataDir, { recursive: true }).catch(() => {});
        await writeTextFile(joinPath(dataDir, DATA_FILE), payload, { create: true });
      } catch (e2) {
        console.error("数据文件写入彻底失败", e2);
        toast("⚠️ 数据没能写入数据文件，本次改动可能不会保存");
      }
    }
  })().finally(() => {
    saving = null;
    if (pendingRewrite) {
      pendingRewrite = false;
      void flush();
    }
  });
  return saving;
}

/** kv 写操作的高频入口：防抖后落盘（网页端 localStorage 是同步写，无需防抖） */
function scheduleFlush() {
  if (!fileMode) return;
  if (debounceTimer !== null) return;
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void flush();
  }, FLUSH_DEBOUNCE_MS);
}

/** 与 localStorage 同构的同步 kv 接口 */
export const kv = {
  get(key: string): string | null {
    return fileMode ? (mem.get(key) ?? null) : localStorage.getItem(key);
  },
  set(key: string, value: string): void {
    if (fileMode) {
      mem.set(key, value);
      scheduleFlush();
    } else {
      localStorage.setItem(key, value);
    }
  },
  remove(key: string): void {
    if (fileMode) {
      mem.delete(key);
      scheduleFlush();
    } else {
      localStorage.removeItem(key);
    }
  },
  keys(): string[] {
    return fileMode ? [...mem.keys()] : Object.keys(localStorage);
  },
};
