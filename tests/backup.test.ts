import { beforeEach, describe, expect, it } from "vitest";
import { hasRealData } from "../src/lib/backup";
import { kv } from "../src/lib/store";

describe("hasRealData", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("空仓库返回 false", () => {
    expect(hasRealData()).toBe(false);
  });

  it("配置类 key（预设档位/动画开关/会员）不算真实数据", () => {
    kv.set("aurora-focus-presets-v1", JSON.stringify([15, 25, 45, 90]));
    kv.set("aurora-focus-presets-migrated", "1");
    kv.set("aurora-motion-v1", "true");
    kv.set("aurora-plus-v1", "true");
    kv.set("aurora-hero-v1", '"aurora"');
    expect(hasRealData()).toBe(false);
  });

  it("usePersisted 首挂写入的空结构不算真实数据", () => {
    kv.set("aurora-todos-v1", "[]");
    kv.set("aurora-habits-v1", "{}");
    expect(hasRealData()).toBe(false);
  });

  it("非空数据 key 返回 true", () => {
    kv.set(
      "aurora-todos-v1",
      JSON.stringify([{ id: "1", text: "x", done: false, createdAt: 1, level: 2 }])
    );
    expect(hasRealData()).toBe(true);
  });

  it("按年分 key 的年度数据返回 true", () => {
    kv.set("aurora-year-2026", JSON.stringify({ 9: [{ id: "1" }] }));
    expect(hasRealData()).toBe(true);
  });
});
