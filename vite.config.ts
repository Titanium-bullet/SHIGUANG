import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  // 相对基础路径：GitHub Pages 部署在 /<仓库名>/ 子路径下，资源引用不能写死根路径
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  // 固定端口：换端口等于换一个全新的 localStorage 仓库（数据会「失忆」），所以禁止漂移
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
