# 拾光 SHIGUANG

[English](README.en.md) · 简体中文

把每一天的时光拾起来——个人记录站：今日打卡、时光板时间表、实验室（想法 / 待办 / 慢信 / 心情 / 复盘 / 愿望）、年度时间树、专注与习惯树、正念休息。纯前端应用，不经过任何服务器，数据不出你的设备。**两种形态共用一套代码**：

- **网页版**：部署在 GitHub Pages，打开链接就能用，数据存在浏览器 localStorage；
- **桌面 App**：Tauri 打包，数据落成一个真实文件，交给时间机器 / iCloud 自动备份。

## 网页版（GitHub Pages）

访问地址：`https://titanium-bullet.github.io/SHIGUANG/`

仓库推送到 `main` 后会自动构建并部署（`.github/workflows/pages.yml`）。**首次使用需要先在仓库里打开 Pages**：

1. 进入仓库的 **Settings → Pages**；
2. **Build and deployment → Source** 选 **GitHub Actions**；
3. 等 Actions 里的 "Deploy to GitHub Pages" 跑完（一两分钟），之后就是上面的地址。

### 数据存在哪里，为什么会「失忆」

网页版所有记录存在浏览器的 **localStorage**，按「协议 + 域名 + 路径」隔离。Pages 地址就是你的数据仓库，地址一变就是一个全新的空仓库：

| 场景 | 结果 |
| --- | --- |
| 同一浏览器、同一地址 | 数据一直在 |
| 改仓库名、改 GitHub 用户名、换自定义域名 | 地址变了，是**另一个空仓库**（旧数据还在旧地址下，改之前先导出备份） |
| 换浏览器、换电脑 | 看不到对方仓库里的数据 |
| 清除浏览器的「网站数据」 | 该仓库被清空 |

保证记录完好的三条习惯：

1. **固定用同一个地址**，加进书签；
2. **响应应用内的备份提醒**（网页版 7 天一次），导出的 `aurora-backup-*.json` 存到网盘等稳妥处；
3. 换浏览器、换电脑、改仓库名或清理浏览器数据**之前**，先「导出备份」。

## 桌面 App

```bash
npm install                        # 仅首次（需要 Rust 工具链：rustup）
npm run app                        # 开发运行（首次会编译几分钟）
npm run app:build                  # 产出 src-tauri/target/release/bundle/macos/ 下的 .app 与 .dmg
```

数据保存在应用数据目录下的 `shiguang-data.json`（macOS 的「应用支持」文件夹里）。它是普通 JSON 文件——时间机器 / iCloud 会自动备份它，换电脑拷它即可搬家。导出的备份与导入前快照写在「下载」文件夹。目前只提供 macOS（Apple 芯片）构建。

## 备份与恢复

- **导出**：导航栏右上角 ↓ 图标 →「导出备份」，或 ⌘/Ctrl + K →「导出数据备份」。
- **导入**（三种方式任选）：
  1. 导航栏右上角 ↓ 图标 →「导入备份」；
  2. ⌘/Ctrl + K →「导入数据备份」；
  3. 把备份 json 文件**直接拖进页面**任意位置。
- 空白打开时，左下角会主动弹出「从备份恢复」卡片，点它选文件即可。
- **安全网**：导入覆盖已有数据前，会自动先下载一份当前数据的快照（`aurora-snapshot-*.json`），覆盖错了还能导回来。

## 换个地方用，数据怎么搬家

1. 在**旧环境**（还能看到数据的那个地址 / 那台电脑）打开应用 → 导出备份；
2. 在**新环境**打开应用 → 导入刚才的备份文件；
3. 页面刷新后，记录全部回来。

## 首页背景：四季列车

首页是一列驶过云海悬索桥的蒸汽火车，每 20 秒破壁驶入下一季（春夏秋冬），左右箭头或方向键可手动换季，按住车头可以鸣笛。首屏滚出视口后动画和音效会自动暂停。

来自开源项目 [四季列车 Four Seasons Train](https://github.com/fourzkw/four-seasons-train)（MIT License, © fourzkw），详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

## 开发

```bash
npm run dev         # 本地开发服务器（http://localhost:5173）
npm run typecheck   # TypeScript 类型检查
npm run lint        # ESLint
npm test            # vitest
npm run build       # 构建 → dist/（index.html + images/ + four-seasons-train.html）
```

本地开发服务器的数据和你线上的 Pages 地址**互不相通**，它是另一个独立的空仓库，只用来调试。类型检查、lint、测试、构建在每次推送时由 GitHub Actions 自动执行。

技术债清单与维护约定见 [MAINTENANCE.md](MAINTENANCE.md)。

## 技术栈

React 19 + Vite 7 + Tailwind 4 + framer-motion + Tauri 2，构建为单文件 SPA（vite-plugin-singlefile），相对路径加载资源，可部署在任意子路径下。无后端、无上传，数据不出你的设备。

## 许可证

**保留所有权利（All Rights Reserved）。** 代码公开仅供查看与学习参考，不构成开源许可；未经作者书面许可，请勿复制、修改、分发或用于商业用途。完整条款见 [LICENSE](LICENSE)，第三方组件的许可见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
