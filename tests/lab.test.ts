import { describe, expect, it } from "vitest";
import { daysBetween, daysUntil, nextRepeatKey } from "../src/lib/lab";

describe("daysUntil", () => {
  it("未来为正、过去为负、当天为 0", () => {
    const now = new Date(2026, 8, 23);
    expect(daysUntil("2026-09-24", now)).toBe(1);
    expect(daysUntil("2026-09-22", now)).toBe(-1);
    expect(daysUntil("2026-09-23", now)).toBe(0);
    expect(daysUntil("2026-10-01", now)).toBe(8);
  });
});

describe("daysBetween", () => {
  it("b - a 的天数差，跨月正确", () => {
    expect(daysBetween("2026-09-23", "2026-09-30")).toBe(7);
    expect(daysBetween("2026-09-30", "2026-09-23")).toBe(-7);
    expect(daysBetween("2026-09-30", "2026-10-01")).toBe(1);
  });
});

describe("nextRepeatKey", () => {
  const from = "2026-09-23"; // 周三

  it("day：严格顺延一天", () => {
    expect(nextRepeatKey(from, { unit: "day" })).toBe("2026-09-24");
  });

  it("day：跨夏令时不落在同一天", () => {
    expect(nextRepeatKey("2026-03-07", { unit: "day" })).toBe("2026-03-08");
  });

  it("week：取下一个选中的星期几", () => {
    // 下一个周五（2026-09-25）
    expect(nextRepeatKey(from, { unit: "week", weekdays: [5] })).toBe(
      "2026-09-25"
    );
    // 下一个周三（顺延整整一周）
    expect(nextRepeatKey(from, { unit: "week", weekdays: [3] })).toBe(
      "2026-09-30"
    );
  });

  it("week：未选星期几则一周后", () => {
    expect(nextRepeatKey(from, { unit: "week", weekdays: [] })).toBe(
      "2026-09-30"
    );
    expect(nextRepeatKey(from, { unit: "week" })).toBe("2026-09-30");
  });

  it("month：下月同日，月末 clamp", () => {
    expect(nextRepeatKey("2026-01-15", { unit: "month" })).toBe("2026-02-15");
    expect(nextRepeatKey("2026-01-31", { unit: "month" })).toBe("2026-02-28");
    expect(nextRepeatKey("2026-03-31", { unit: "month" })).toBe("2026-04-30");
    expect(nextRepeatKey("2026-12-31", { unit: "month" })).toBe("2027-01-31");
  });
});
