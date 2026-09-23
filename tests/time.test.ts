import { describe, expect, it } from "vitest";
import { addDays, keyToDate, lastNDays, todayKey } from "../src/lib/time";

describe("todayKey", () => {
  it("输出本地时区的 YYYY-MM-DD 并补零", () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(todayKey(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("addDays", () => {
  it("跨月/跨年正确", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("跨夏令时切换不偏移（裸毫秒加法会差一小时导致日期倒退）", () => {
    // America/New_York 于 2026-03-08 凌晨 2 点进入夏令时
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(addDays("2026-03-08", -1)).toBe("2026-03-07");
    // 秋季回拨边界
    expect(addDays("2026-11-01", -1)).toBe("2026-10-31");
  });
});

describe("lastNDays", () => {
  it("返回升序且含今天的 n 天", () => {
    const days = lastNDays(7, "2026-09-23");
    expect(days).toHaveLength(7);
    expect(days[6]).toBe("2026-09-23");
    expect(days[0]).toBe("2026-09-17");
    expect(days[5]).toBe("2026-09-22");
  });
});

describe("keyToDate", () => {
  it("还原当地零点", () => {
    const d = keyToDate("2026-09-23");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 8, 23]);
    expect(d.getHours()).toBe(0);
  });
});
