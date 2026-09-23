import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { initStore } from "./lib/store";

// 存储适配器必须在 React 首帧前就绪：usePersisted 是同步读，
// 先渲染再加载会让首帧读到空数据并回写覆盖。
await initStore();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
