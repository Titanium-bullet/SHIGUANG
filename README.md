# 拾光 SHIGUANG

把每一天的时光拾起来——个人记录站：今日打卡、时光板时间表、实验室（想法 / 待办 / 慢信 / 心情 / 复盘 / 愿望）、年度时间树、专注与习惯树、正念休息。纯前端应用，不经过任何服务器。**两种形态共用一套代码**：

- **桌面 App（推荐）**：`npm run app`。数据落成一个真实文件，交给时间机器 / iCloud 自动备份；
- **网页版**：`npm run dev` 后访问 http://localhost:5173。数据存在浏览器 localStorage。

## 桌面 App

```bash
npm install                        # 仅首次（需要 Rust 工具链：rustup）
npm run app                        # 开发运行（首次会编译几分钟）
npm run app:build                  # 产出 src-tauri/target/release/bundle/macos/ 下的 .app 与 .dmg
```

数据文件位置：`~/Library/Application Support/com.shiguang.app/shiguang-data.json`。
它是普通 JSON 文件——时间机器 / iCloud 会自动备份它，换电脑拷它即可搬家。导出的备份与导入前快照写在「下载」文件夹。

## 网页版（本地运行）

```bash
npm install   # 仅首次
npm run dev   # 日常运行
```

固定访问 **http://localhost:5173** —— 建议把这条地址加入浏览器书签，以后只用它。

端口已在 `vite.config.ts` 固定并开启 `strictPort`：如果 5173 被占用会直接报错退出，而不是悄悄换到 5174——**换端口等于换了一个全新的空数据仓库**，这是「失忆」最常见的原因。

> 其他命令：`npm run build` 产出 `dist/`（index.html + images/ + four-seasons-train.html，三者要放在一起）；`npm run preview` 在 4173 端口预览构建产物。注意 dev(5173) 与 preview(4173) 是两个不同的存储空间，数据互不相通，日常记录请固定用 5173。

## 数据存在哪里，为什么会「失忆」（网页版）

网页版所有记录存在浏览器的 **localStorage**，按「协议 + 域名 + 端口」隔离：

| 场景 | 结果 |
| --- | --- |
| 同一浏览器、同一地址（localhost:5173） | 数据一直在 |
| 换端口（5174…）/ 用 127.0.0.1 代替 localhost / 双击打开 dist 的 file:// | 各自是**独立的空仓库** |
| 换浏览器、换电脑 | 看不到对方仓库里的数据 |
| 清除浏览器的「网站数据」 | 该仓库被清空 |

保证记录完好的三条习惯：

1. **固定用 http://localhost:5173 这一个地址**（书签走起）；
2. **响应应用内的备份提醒**（网页版 7 天一次；桌面 App 每年一次——它的数据文件本身已被时间机器 / iCloud 持续备份），导出的 `aurora-backup-*.json` 存到 iCloud / 网盘等稳妥处；
3. 换浏览器、换电脑、重装系统或清理浏览器数据**之前**，先「导出备份」。

## 备份与恢复

- **导出**：导航栏右上角 ↓ 图标 →「导出备份」，或 ⌘/Ctrl + K →「导出数据备份」。
- **导入**（三种方式任选）：
  1. 导航栏右上角 ↓ 图标 →「导入备份」；
  2. ⌘/Ctrl + K →「导入数据备份」；
  3. 把备份 json 文件**直接拖进页面**任意位置。
- 网站空白打开时，左下角会主动弹出「从备份恢复」卡片，点它选文件即可。
- **安全网**：导入覆盖已有数据前，会自动先下载一份当前数据的快照（`aurora-snapshot-*.json`），覆盖错了还能导回来。

## 换个地方跑，数据怎么搬家

1. 在**旧环境**（还能看到数据的那台浏览器 / 那个地址）打开网站 → 导出备份；
2. 在**新环境**（如 http://localhost:5173 ）打开网站 → 导入刚才的备份文件；
3. 页面刷新后，记录全部回来。

## 首页背景：四季列车

首页是一列驶过云海悬索桥的蒸汽火车，每 20 秒破壁驶入下一季（春夏秋冬），左右箭头或方向键可手动换季，按住车头可以鸣笛。首屏滚出视口后动画和音效会自动暂停。

来自开源项目 [四季列车 Four Seasons Train](https://github.com/fourzkw/four-seasons-train)（MIT License, © fourzkw），详见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

## 开发与质量检查

```bash
npm run typecheck   # TypeScript 类型检查
npm run lint        # ESLint
npm test            # vitest
npm run build       # 网页版构建
```

这四项在每次推送时由 GitHub Actions 自动执行（`.github/workflows/ci.yml`）。技术债清单与维护约定见 [MAINTENANCE.md](MAINTENANCE.md)，各功能模块的设计依据见 [项目说明书.md](项目说明书.md)。

## 技术栈

React 19 + Vite 7 + Tailwind 4 + framer-motion + Tauri 2，构建为单文件 SPA（vite-plugin-singlefile）。无后端、无上传，数据不出你的设备。

## 许可证

**保留所有权利（All Rights Reserved）。** 代码公开仅供查看与学习参考，不构成开源许可；未经作者书面许可，请勿复制、修改、分发或用于商业用途。完整条款见 [LICENSE](LICENSE)，第三方组件的许可见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
