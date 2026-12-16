# 第三方组件声明 / Third-Party Notices

拾光本身的代码「保留所有权利」（见 LICENSE）。以下是随应用一起分发的第三方组件，
它们不受上述条款约束，仍按各自的原许可证分发。

## 四季列车 · Four Seasons Train

- 来源：<https://github.com/fourzkw/four-seasons-train>（v1.3.2）
- 用途：首页背景动画与音效。文件为 `public/four-seasons-train.html`，
  由上游的宿主嵌入版生成，渲染预算改为 30 FPS，并在末尾追加了一段音效控制代码；其余未改。
- 原片封面图等图片素材未使用。

```
MIT License

Copyright (c) 2026 fourzkw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 其他依赖

React、Vite、Tailwind CSS、framer-motion、Tauri 及其官方插件、lucide 等开源库，
均以 npm / crates.io 发行包的形式按各自许可证（MIT、Apache-2.0 等）使用，
完整清单见 `package-lock.json` 与 `src-tauri/Cargo.lock`。

## 字体

Space Grotesk、Noto Sans SC、Noto Serif SC 通过 Google Fonts 在线加载，
均以 SIL Open Font License 1.1 分发。
