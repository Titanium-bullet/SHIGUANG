import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    // 固定在有夏令时的时区：让 addDays/重复日期的 DST 边界用例真实生效
    // （2026-03-08 美国进入夏令时，本地零点时间戳会跳一小时）
    env: { TZ: "America/New_York" },
  },
});
