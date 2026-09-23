/** 是否运行在 Tauri 桌面壳内（决定存储后端与部分文案/交互分支） */
export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
