import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isDataKey, isExportedKey } from "../src/lib/keys";

/**
 * 用仓库根目录的真实备份文件（aurora-backup-*.json）做导入回归：
 * 1. 文件格式仍被 importFromText 接受（app 标记 + data 对象）；
 * 2. 备份里的每个 key 都能通过导出过滤器（老备份不会被新过滤规则丢数据）；
 * 3. 其中的用户数据 key 仍被 hasRealData 识别（导入后备份提醒行为正常）。
 * 文件被移走/删除时自动跳过（它不在 git 里，是本机数据）。
 */
const ROOT = process.cwd(); // vitest 以项目根为 cwd
const backupFiles = [
  "aurora-backup-20260828.json",
  // 之后的新备份文件可以继续加到这里，或改成目录扫描
];

for (const name of backupFiles) {
  const path = resolve(ROOT, name);
  describe.skipIf(!existsSync(path))(`导入回归：${name}`, () => {
    // skip 只跳过用例，这个函数体仍会执行，所以文件不存在时不能读（CI 上没有这个本机文件）
    const raw = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;

    it("是本应用导出的备份文件", () => {
      expect(raw.app).toBe("aurora-backup");
      expect(typeof raw.data).toBe("object");
    });

    it("所有 key 均为 aurora- 前缀且可通过导出过滤", () => {
      const keys = Object.keys(raw.data);
      expect(keys.length).toBeGreaterThan(0);
      for (const k of keys) {
        expect(k.startsWith("aurora-")).toBe(true);
        // 老备份即便混入后来的 meta key，重导出时被过滤是预期行为；
        // 但 data/config 类 key 必须原样通过
        if (k !== "aurora-last-backup-v1" && k !== "aurora-backup-remind-snooze-v1") {
          expect(isExportedKey(k)).toBe(true);
        }
      }
    });

    it("数据 key 仍被 hasRealData 白名单识别", () => {
      const dataKeys = Object.keys(raw.data).filter(isDataKey);
      expect(dataKeys.length).toBeGreaterThan(0);
    });
  });
}
