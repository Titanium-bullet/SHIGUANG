import { useEffect, useRef, useState } from "react";
import { kv } from "./store";
import { toast } from "./toast";

let lastWriteWarnTs = 0;

function warnWriteFailure() {
  // 30 秒冷却，避免连续操作时刷屏
  if (Date.now() - lastWriteWarnTs < 30_000) return;
  lastWriteWarnTs = Date.now();
  toast("⚠️ 数据没能写入浏览器（空间已满或被禁用），请尽快导出备份");
}

const corruptWarned = new Set<string>();

function warnCorrupt(key: string) {
  if (corruptWarned.has(key)) return;
  corruptWarned.add(key);
  toast("⚠️ 检测到一组本地数据损坏，已暂停该组写入以防覆盖，请先导出备份");
}

/** 带失败警告的安全写入，供手动操作 localStorage 的模块复用 */
export function safeWrite(key: string, value: string) {
  try {
    kv.set(key, value);
    return true;
  } catch {
    warnWriteFailure();
    return false;
  }
}

/**
 * localStorage 持久化的 state。
 * - 读取失败（隐私模式/损坏数据）时回退到初始值；
 *   但若是数据损坏，会保留磁盘原始内容不被空值覆盖，直到用户真正改动。
 * - 写入失败（配额满/被禁用）时弹出警告。
 * - 其他标签页写入同名 key 时自动同步到本页。
 */
export function usePersisted<T>(key: string, initial: T) {
  const corruptedRef = useRef(false);
  const initialRef = useRef(initial);
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = kv.get(key);
      if (raw == null) return initial;
      return JSON.parse(raw) as T;
    } catch {
      corruptedRef.current = true;
      return initial;
    }
  });

  useEffect(() => {
    if (corruptedRef.current) {
      // 用户还没动过这组数据时，绝不用空值覆盖磁盘上的坏数据
      if (value === initialRef.current) {
        warnCorrupt(key);
        return;
      }
      corruptedRef.current = false;
    }
    safeWrite(key, JSON.stringify(value));
  }, [key, value]);

  // 其他标签页写入时同步到本页（storage 事件只在本标签页之外触发）
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key || e.newValue == null) return;
      try {
        const next = JSON.parse(e.newValue) as T;
        corruptedRef.current = false;
        setValue(next);
      } catch {
        /* 忽略损坏的跨页数据 */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  return [value, setValue] as const;
}

export function uid() {
  return crypto.randomUUID();
}
