# 拾光 · 技术债清单与维护指南

> 面向维护者的文档（用户向说明见 README.md）。基于 2026-09 对全库约 1.2 万行 TS/TSX + Tauri 壳的完整审查。

## 2026-12 记录

- 首页背景换为「四季列车」（上游 MIT，见 THIRD-PARTY-NOTICES.md）：`public/four-seasons-train.html` 以 iframe 承载，
  `components/hero/FourSeasonsTrain.tsx` 通过 postMessage 换季与控制音效。旧的三套背景方案与 `useArtLoop` 已删，
  `aurora-hero-v1` 不再登记（浏览器里的残留值无害）。
- 崩溃兜底：`components/ErrorBoundary.tsx` 包住路由页面，渲染报错时给出「重试 / 重新加载 / 导出备份 / 从备份恢复」。
- 数据安全：App 数据文件损坏时先原样另存（`*.corrupt-<时间>.json`）再启动；关窗时若有未落盘的改动，写完再关。
- 确认框默认聚焦「取消」、支持 Escape；toast 加 `aria-live`。
- 字体样式表改为异步加载，连不上 Google Fonts 也不再阻塞首屏。
- 版本 0.2.0；GitHub Actions CI（typecheck / lint / test / build）与 GitHub Pages 自动部署；README 中英双语（英文版注明目前只有中文界面）。

## 2026-09 优化轮完成记录

阶段 0-3 已全部落地（每阶段一个 git commit，`git log` 可查）：

- **P0 全部修复**（§1 的 1.1–1.7）：专注双记/暂停计入、Tetris 键盘劫持、`.glass` 层叠、剧场速度、roundRect、备份误报、重复任务双条。
- **TD-2 日期一致性全部落地**：日期原语统一入口 `lib/time.ts`（`todayKey/addDays/lastNDays/keyToDate`）、`hooks/useToday.ts` 跨零点滚动、六处裸毫秒加算日清除、日历 selectedKey 派生修复。**新代码禁止 `Date.now() ± n*86400000` 与 `toISOString().slice(0,10)`**。
- **TD-1 部分**：`lib/keys.ts` 注册表（26 key + kind + schema 槽位）落地，魔法字符串已清；store 写盘 300ms 防抖（关窗立即路径不动）；Flow 周统计 memo 化。schema 迁移机制已备（`MIGRATIONS` 槽位），首次结构变更时接入 usePersisted 读取路径。
- **TD-3 部分**：三个死组件与死样式已删；Plus 判定收敛到 `hooks/usePlusGate.ts`（接支付前保持单一出口）。HabitTree 拆分、模态可访问性、Home 直达今日仍在 §3.6 择机清单。
- **TD-5 工程化**：git 仓库 + .gitignore、ESLint（typescript-eslint + react-hooks，含刻意豁免注释）、vitest 20 用例（日期原语/重复规则/hasRealData/真实备份导入回归）、package 正名、public 图片引用修正。`npm run lint / typecheck / test / build` 四绿。

## 项目定位（已与维护者确认，2026-09-23）

后续所有取舍以下面四条为准：

1. **首页定位：自用与展示两者都要。** 打卡/打分/总结是每日核心，但保留 Hero 的视觉展示性。信息架构的改造方向是「Hero 可跳过/折叠 + 直达今日的入口」，不是砍掉营销段。
2. **拾光Plus 未来要接支付。** 当前 `membership.tsx` 的本地布尔值是占位。接支付前必须：把散落在 Flow/Goals/HabitTree 内部的免费判定收敛到 `useMember()` 一处；`aurora-plus-v1` 的数据形态要为将来存票据/凭证留版本字段。
3. **使用范围：自用为主，可能分享给朋友。** 备份/恢复体验、跨浏览器迁移路径的优先级因此升高；可访问性中等优先（自己不是键盘/读屏依赖者，但 Showcase 模态这类真实功能入口仍应达标）。
4. **数据保留：可归档，但低频（年级）。** 历史 sessions/打卡 log 不需要永不裁剪的强承诺；按年归档到独立 key 或导出文件是可接受方案。性能债仍要还（统计缓存），但不必为十年数据过度设计。
5. **备份提醒节奏按平台区分（2026-09 补充确认）：App 每年一次，网页版 7 天一次。** App 的数据文件已被时间机器 / iCloud 持续备份，应用内导出只是异地副本；网页版 localStorage 脆弱所以勤提醒。见 `lib/backup.ts` 的 `REMIND_INTERVAL_MS`。

---

## 0. 架构速览

```
main.tsx
  └─ await initStore()          # 存储适配器必须在首帧前就绪（usePersisted 是同步读）
App.tsx
  └─ Settings > Member > Habit > Lab > Year 五层 Provider
       └─ useHashRoute → Home / Lab / Year / Playground
数据层（三级）：
  usePersisted(key)   React hook：损坏保护 + 写失败警告 + 跨标签同步
    └─ kv             同步 kv 接口
         └─ 网页: localStorage
            App:   内存 Map + 原子写盘（tmp + rename，并发合并，pagehide 兜底 flush）
备份：collectData() 导出全部 aurora-* key → JSON 文件；覆盖导入前自动快照
Tauri 壳（src-tauri）：极薄，只有 single-instance / fs / dialog 三个插件
构建：vite + vite-plugin-singlefile（单文件 SPA），网页版与 App 共用
```

两条容易踩的构建约定：

- **Tauri API 必须静态 import**（见 `src/lib/store.ts:7` 注释）：singlefile 会内联动态 import，动态加载会打乱模块初始化顺序。
- **dev 端口固定 5173 / frontend 5190**：dev 环境的数据按「协议+域名+端口」隔离，换端口 = 空仓库。
- **资源路径必须是相对的**：`vite.config.ts` 里 `base: "./"`，代码里引用静态文件一律写 `${import.meta.env.BASE_URL}images/…`，不要写死 `/images/…`。网页版部署在 GitHub Pages 的 `/<仓库名>/` 子路径下，写死根路径会 404；线上数据同样按地址隔离，改仓库名或用户名等于换了一个空仓库。

---

## 1. 必修 Bug（P0：正常使用即可触发，涉及数据失真或功能损坏）

### 1.1 专注计时竞态 → 同一段专注被记录两次
`src/components/playground/Flow.tsx:378-394`。倒计时自然完成的分支没有 `setConfirm(null)`。若完成瞬间「挽留弹窗」正开着：用户点「坚定暂停」（`doPause` 把 `remaining` 设为负数）→ 再点「继续」（`start` 用负数 `remaining` 算出过去的 `endAt`）→ tick 立刻再次 `finish(preset)`，同一时段双记。
**修法**：`finish` 分支补 `setConfirm(null)`；`doPause` 里 `Math.max(0, endAt - Date.now())`；`start` 对 `remaining <= 0` 直接走 idle 分支。

### 1.2 提前结束时暂停时间被计入专注时长
`Flow.tsx:441-449`。`stopEarly` 用 `Date.now() - startedAt`，而 `startedAt` 只在 idle→running 时设置一次，暂停不计入扣除。暂停 2 小时后「结束并记录」会把暂停期完整记为专注。
**修法**：累计暂停时长（pause 时记 `pausedAt`，resume 时 `pausedTotal += now - pausedAt`），`stopEarly` 用 `Date.now() - startedAt - pausedTotal`。

### 1.3 俄罗斯方块全局劫持键盘，同页输入框打不出空格
`src/components/calm-tetris/game/useTetris.ts:273-279`。`onDown` 对空格/方向键/z/c/p **无条件** `preventDefault`：不检查 `e.target` 是否 input/textarea，不检查游戏是否 idle/paused。Playground 页同屏有 TodosPanel 输入框，游戏区块进入视口即挂载监听（margin 240px），此后输入框打不出空格、页面滚不动。
**修法**：`onDown` 开头加 `if (e.target instanceof HTMLElement && e.target.closest("input,textarea,[contenteditable]")) return;`，且仅在 `status === "playing"` 时 preventDefault。

### 1.4 `.glass` 写在 Tailwind 分层之外，压死全站 hover 工具类
`src/index.css:428-432`。`.glass { border: …; background: … }` 未分层，而 Tailwind v4 的 utilities 在 `@layer utilities` 内——级联上未分层规则必胜。后果：`Hero.tsx:109/116`、`Nav.tsx:39/90/235`、`BackToTop.tsx:38`、`CalendarBoard.tsx:249`、`HabitTree.tsx:1059` 等处的 `hover:border-*`、`hover:bg-white/10` 全部无效。
**修法**：把项目自定义类移入 `@layer components { … }`（Tailwind v4 写法），一处修复全站生效。

### 1.5 生长剧场播放速度只改进度条，不改树的生长
`src/components/plus/HabitTree.tsx:464` 硬编码 `(Date.now() - replayStart) / 8000`，而 `showcaseDuration`（4000/8000/15000）只喂进度条与字幕。选「快 4s」时进度条走完、树才长一半。
**修法**：把 `showcaseDuration` 通过 ref 传进 draw 循环替换 8000。

### 1.6 `roundRect?.(…) ?? strokeRect(…)` 回退恒执行
`HabitTree.tsx:446`。`roundRect()` 存在时返回 `undefined`，`??` 右侧照样求值，现代浏览器上浇水壶被画两遍（圆角路径 + 方形回退叠画）。
**修法**：`if (ctx.roundRect) ctx.roundRect(-12,-8,20,16,3); else ctx.strokeRect(-12,-8,20,16);`

### 1.7 备份提醒对全新用户误报（`hasRealData` 被配置 key 架空）
`src/lib/backup.ts:16-32,46`。`DATA_KEY_PARTS` 用子串 `"focus"` 匹配，同时命中真实数据 `aurora-focus-v1`、配置 `aurora-focus-presets-v1`（首次挂载即写入非空默认档位数组）和迁移标记 `aurora-focus-presets-migrated`（`Flow.tsx:325` 写的裸 `"1"`，走标量分支 `return true`）。只要打开过 Playground 页，空应用也被判「有真实数据」弹备份提醒；该标记还会被导出进备份文件。
**修法**：`hasRealData` 改为精确 key 集合匹配（见 §3.2 登记表），配置/迁移类 key 排除；`collectData()` 导出时排除 `*-migrated` 与 `aurora-last-backup-v1`、`aurora-backup-remind-snooze-v1`、`aurora-restore-dismissed`。

---

## 2. 技术债清单（按主题，P1 = 近期应还，P2 = 有空再还）

### TD-1 数据层（P1）

| # | 债 | 位置 | 说明 |
|---|---|---|---|
| 1 | 数据结构无 schema 版本号 | `DayRating.tsx:9`、`CalendarBoard.tsx:11-16`、`Goals.tsx:8-14`、备份文件 `version:1` 只是文件格式版本 | 字段靠可选属性隐式演进（`endedAt?: number \| null` 已无版本变更过一次），迁移逻辑散落为一次性 flag（`Flow.tsx:324`、`lab.tsx:96-103`）。建议：每类数据 key 内加 `v` 字段 + 统一的 `migrate(key, fromV)` 注册表 |
| 2 | 魔法字符串 key 直读 kv，绕过 `usePersisted` | `EndDayOverlay.tsx:62,68`（daylog/daynotes）、`HabitTree.tsx:34,37,69,93,150,154`（tree-water/tree-log，WATER_KEY 声明晚于首次使用） | key 改名即静默失效；绕开损坏保护与跨标签同步。建议：收敛到 `src/lib/keys.ts` 常量 + 专用 hook |
| 3 | 每击键全量序列化 + 全量写盘，无防抖 | `DayRating.tsx:301` 总结 textarea → `storage.ts:54-64` 每次变更 `JSON.stringify` 整个 DayLog → `store.ts:129` 整文件 flush | 目前数据量无碍；数据增长后线性恶化。建议：写盘侧防抖 300-500ms（flush 已有并发合并，改造成本低） |
| 4 | 专注 sessions 只增不减 | `Flow.tsx:353,505-516` | 永不裁剪的历史数组 + 渲染期每 250ms 全量过滤重算「本周」。建议：`week`/`count` 加 memo，sessions 保留但统计走增量或按月分 key |
| 5 | 重复任务取消勾选产生双条 | `lib/lab.tsx:131-151` | 完成后追加新条目；把旧条目勾回未完成 → 两条并存，无去重。且 week 分支从「今天」而非 `dueAt` 起算（`lab.tsx:275` 注释自认），提前完成会把下一次排得比本次截止还早 |

### TD-2 日期与跨零点一致性（P1）

项目已有正确的原语：`todayKey()`（本地零点 key）、`daysBetween()`（`Math.round`）。问题是**它们没有被一致使用**：

| # | 债 | 位置 |
|---|---|---|
| 1 | 裸毫秒加算日，跨夏令时落到前一天 23:00 | `lab.tsx:277,281,284`（`nextRepeatKey`）、`TodosPanel.tsx:120`（quickKey）、`HabitTree.tsx:124-126`（用 `Math.floor` 而非 `Math.round`） |
| 2 | 「今天」30s 滚动机制只有 habits 有 | `habits.tsx:124-130`；`CalendarBoard.tsx:137`（isToday 固化在 memo）、`GrowthMap.tsx:27`（漏依赖 today）、`Goals.tsx:37-45`（排序不跨天刷新）、`EndDayOverlay.tsx:102-103`（渲染期取 now）都未接入 |
| 3 | UTC 与本地日期混用 | `Goals.tsx:183,261` `min={new Date().toISOString().slice(0,10)}`，东八区 0-8 点得到昨天 |
| 4 | 日历详情面板回退「今天」但 `selectedKey` 不同步 | `CalendarBoard.tsx:165-167`，跨零点/翻月后日程可能写错日期 |

**规范**：一律 `todayKey()/daysBetween()/daysUntil()`，禁止 `Date.now() ± n*86_400_000` 与 `toISOString().slice(0,10)`。

### TD-3 组件架构与重复代码（P2，HabitTree 拆分建议升 P1）

| # | 债 | 说明 |
|---|---|---|
| 1 | **HabitTree.tsx 1124 行上帝组件** | 混了六种职责：树习惯 CRUD、kv 数据层+统计引擎、~400 行 canvas 渲染、生长剧场、统计仪表盘、重命名/toast。建议拆 `TreeCanvas` / `useTreeStats` / 剧场子组件三块。另有：渲染路径逐树全量 `JSON.parse`+逐日循环（`HabitTree.tsx:821`，敲一个字符全部重算）；树拓扑永远不长大且所有树同形（`buildTree` 只跑一次，种子固定 `263-264`）；画布与面板数据源脱节（effect 只在启动读一次 statsRef，`284-290`） |
| 2 | 平行的 canvas 脚手架 | `useArtLoop.ts` 与 `StarDust.tsx:42-143` 各自维护 DPR 封顶/resize/rAF/motion-off 单帧逻辑，应合一 |
| 3 | 死代码 | `ParticleField.tsx`、`OrbitCore.tsx`、`Aurora.tsx` 全项目零引用；`index.css` 死样式一批（`.animate-float/.animate-caret/.animate-grid/.animate-hero-zoom/.text-outline/.mask-fade-b`、无人使用的 `@theme` 色彩变量） |
| 4 | lab 六面板重复脚手架 + API 分裂 | Todos/Ideas/Letters 有 `embedded` prop，Mood/Review/Wish 没有，却混在 `Showcase.tsx:78-93` 同一 switch；`LettersPanel.tsx:6-9` 重复实现 `todayKey` |
| 5 | 页面 Header 复制粘贴 | `Lab.tsx:6-64` 与 `Playground.tsx:11-64` 视差 Header 几乎相同 |
| 6 | 「近 7 天」三处手写 | `Flow.tsx:505-513`、`DayRating.tsx:86-100`、`HabitTree.tsx:128-133`；`p2/padStart` 日期格式化四处重复（lab/habits/Flow/backup） |
| 7 | Plus 引导重复、LockedGate 空壳 | `Flow.tsx:366-373` 与 `Goals.tsx:56-63` 几乎相同；`LockedGate.tsx:8-10` 退化为直接放行，免费/付费判断散落各功能内部。**已确认要接支付（定位§2），接支付前此项升 P1**：判定必须收敛到 `useMember()` 一处，引导逻辑抽成单个 hook/组件 |
| 8 | Home 营销页与每日工具混排 | `Home.tsx:10-20`：每天要用打卡/打分得先滚过整屏 Hero+跑马灯。**已确认「两者都要」（定位§1）**：方向是 Hero 折叠/可跳过 + 「直达今日」固定入口（导航或 ⌘K），不砍展示段 |

### TD-4 可访问性（P2）

- `Showcase.tsx:173-222` 六个核心工具模态：无 Escape、无 `role="dialog"`/焦点陷阱，键盘用户难用——而这是真实功能入口。
- `lib/confirm.tsx:71` 确认框默认聚焦「确定导入」，误按 Enter 即覆盖导入（有快照兜底，但仍应默认聚焦取消 + 支持 Escape）。
- `ToastHost.tsx:20-29` 无 `aria-live`，而数据写入失败等关键告警只走 toast。
- `CommandPalette.tsx:129-137` 无 dialog 语义，Tab 可逃出。

### TD-5 工程化（P1，多为一次性低成本动作）

| # | 债 | 说明 |
|---|---|---|
| 1 | **没有 git 仓库** | 本目录不是 git repo，无任何版本控制。3.3GB 的 `src-tauri/target/` 与 `dist/`、`aurora-backup-*.json`、`.DS_Store` 都混在源码旁。**第一件事：`git init` + `.gitignore`（node_modules / dist / src-tauri/target / *.json 备份 / .DS_Store / .zcode）** |
| 2 | 无 ESLint 配置 | 代码里已有 `eslint-disable` 注释（`lab.tsx:102`、`Flow.tsx:337`）但项目没有 eslint——注释失效。`tsconfig` 的 strict 开得很好，建议补 `typescript-eslint` + `eslint-plugin-react-hooks`（本清单里至少 4 个 bug 能被 hooks 规则直接抓到） |
| 3 | 无任何测试 | 纯函数核心是理想的测试对象：`nextRepeatKey`、`daysUntil/daysBetween`、`computeStats`、tetris reducer、`nextRepeatKey` 的 DST 边界。建议先给日期原语和 lab.tsx 补 vitest |
| 4 | 从 public 目录相对路径 import 图片 | `Lab.tsx:3`、`Playground.tsx:3`、`Showcase.tsx:10-14`（`import w1 from "../../public/images/work-1.jpg"`）。singlefile 构建下图片被内联进 bundle 膨胀体积且 dist 里再复制一份。改用 `/images/xxx.jpg` 或移入 `src/assets` |
| 5 | `package.json` 还是模板名 | `name: "react-vite-tailwind", version: "0.0.0"`，应改成 shiguang 并与 tauri.conf 的 0.1.0 对齐；无 `typecheck` script（建议 `tsc --noEmit`） |
| 6 | CSP 为 null | `tauri.conf.json:26`。纯本地应用、无远程内容时可接受，记录在案；若未来加载任何远程资源必须补 CSP |

---

## 3. 维护指南

### 3.1 常用命令

```bash
npm run dev          # 网页版 dev（必须固定 http://localhost:5173）
npm run app          # Tauri App dev（前端 5190）
npm run build        # 网页版构建 → dist/（单文件）
npm run app:build    # App 构建 → src-tauri/target/release/bundle/
npx tsc --noEmit     # 类型检查（建议加进 package.json scripts）
```

改 Rust 侧（src-tauri）后才需要清缓存重建；纯前端改动 `tauri dev` 热更新即可。

### 3.2 存储 key 登记表（新增数据 key 前**必读**）

> **2026-09 起登记处已代码化：`src/lib/keys.ts`。** 表格仅供查阅，以代码为准。
> 备份行为：`collectData()` 导出全部 `aurora-*` 且非 meta 的 key；`isDataKey()`（精确匹配 + `aurora-year-` 前缀）决定 `hasRealData()` 是否弹备份提醒。

**新增数据 key 的检查清单：**

1. 在 `src/lib/keys.ts` 登记条目：命名 `aurora-<域>-v<版本>`、标 `kind`（data/config/meta）、登记 `schema` 版本号。
2. 一律走 `usePersisted(KEYS.xxx.key, initial)`，**禁止** `kv.get` 直读 + 魔法字符串（渲染期性能敏感的直读如 HabitTree，也必须引用 KEYS 常量）。
3. 结构变更时 `schema + 1` 并在 `MIGRATIONS` 槽位补迁移函数，不要新增一次性 flag key。
4. 配置类 key 标 `kind: "config"`（导出但不触发备份提醒），元信息标 `kind: "meta"`（不导出）。

现有 key 一览（以 `src/lib/keys.ts` 为准）：

| key | 内容 | 类型 |
|---|---|---|
| `aurora-habits-v1` / `-custom-v1` | 每日打卡 log / Plus 习惯覆盖 | 数据 / 数据 |
| `aurora-todos/-ideas/-letters/-moods/-reviews/-wishes-v1` | 实验室六面板 | 数据 |
| `aurora-year-${year}` | 年度时间树（按年分 key） | 数据 |
| `aurora-daylog-v1` / `aurora-daynotes-v1` | 每日打分+总结 / 记事 | 数据 |
| `aurora-cal-v1` | 日历日程 | 数据 |
| `aurora-goals-v1` | 目标轨道 | 数据 |
| `aurora-focus-v1` / `-presets-v1` | 专注 sessions / 预设档位 | 数据 / **配置**（⚠️ 现被误判为数据） |
| `aurora-tree-habits/-log/-water-v1` | 习惯树 | 数据 |
| `aurora-motion-v1` / `-plus-v1` / `-restore-dismissed` | 动画开关 / Plus / 恢复卡片关闭 | 配置 |
| `aurora-last-backup-v1` / `-backup-remind-snooze-v1` / `-focus-presets-migrated` | 备份节奏 / 暂停 / 迁移标记 | 元信息（⚠️ 不应导出） |

### 3.3 日期处理规范（强制）

- 日期 key 一律 `"YYYY-MM-DD"` 本地时区，用 `todayKey()`；比较/差值用 `daysBetween()/daysUntil()`（已处理 `Math.round` 的 DST 边界）。
- **禁止** `new Date(ts + n * 86_400_000)`、`Math.floor(diff / 86_400_000)`、`toISOString().slice(0, 10)`。
- 「今天」相关的渲染：跨零点滚动的正确范本是 `habits.tsx:124-130` 的 30s interval + today 下发；新组件从 `useHabits().today` 取，不要再自己 `new Date()`。
- 「近 N 天」统一抽 `lastNDays(n)`（现在有三份手写）。

### 3.4 改代码前的雷区

1. **Tauri API 只能静态 import**（singlefile 内联动态 import 会打乱初始化顺序，见 `store.ts:7` 注释）。
2. **`usePersisted` 是同步读**，任何新存储依赖必须在 `initStore()`（main.tsx 顶层 await）之后，顺序不能动。
3. **自定义 CSS 要进 `@layer components`**，写在层外会压死 Tailwind 工具类（P0-1.4 就是这个坑）。
4. **全局键盘监听必须先判 `e.target`** 是否输入框（P0-1.3 教训）。
5. dev 端口 5173/5190 是数据仓库身份的一部分，不要改。
6. 修改 HabitTree 前先读 §TD-3#1：画布 effect 的 stats 快照机制（284-290）和「levels 只改渲染参数不改拓扑」是现状行为，别当作 bug 顺手改（或改前想清楚是否要数据迁移）。

### 3.5 性能红线与恶化信号

数据保留策略已确认为「可归档、低频（年级）」（定位§4）：sessions/log 等历史按年归档到独立 key（如 `aurora-focus-2026-v1`）或导出文件即可，**不要求**为十年在线数据做过度设计。但归档周期是一年，意味着单 key 仍可能积累一年的量，当前健康的部分继续保持：canvas 组件的 rAF/resize 清理基本到位、DPR 封顶 2、motion-off 单帧兜底。会随数据增长恶化的三个模式（对应 TD-1#3/4、TD-3#1）：

- 每击键全量序列化写盘 → 出现输入卡顿先查这里，加防抖。
- 渲染期全量 `JSON.parse` + 逐日循环（HabitTree computeStats）→ 多树后卡顿，统计应 memo/缓存。
- 历史 tick 全量重过滤（Flow sessions 每 250ms）→ 统计 memo + 按年归档双管齐下。

### 3.6 建议的偿还顺序

1. **半小时内**：git init + .gitignore；`.glass` 移入 `@layer components`（P0-1.4，一行级修复全站 hover）；删三个死组件与死样式。
2. **半天**：P0-1.1/1.2（Flow 竞态+暂停计时）、1.3（Tetris 键盘）、1.6/1.5（HabitTree 两处）、1.7（hasRealData 精确匹配 + 导出排除元信息 key）。
3. **一两天**：TD-2 日期规范落地（统一走 todayKey/daysBetween，日历/Goals/GrowthMap 接入 today 滚动）；补 typescript-eslint + react-hooks lint；`package.json` 正名 + typecheck script；Plus 判定收敛到 `useMember()`（为接支付铺路，定位§2）。
4. **择机**：备份/迁移体验打磨（定位§3——分享场景下这是第一印象：导入失败文案、跨浏览器搬家指引）；HabitTree 拆分（先抽 `useTreeStats` 数据层，canvas 与剧场后拆）；模态可访问性（dialog 语义 + Escape + 焦点管理，三个入口一起做）；Home「直达今日」入口 + Hero 可折叠（定位§1）；`lastNDays`/页面 Header/Plus 引导去重；数据 schema 版本化 + 按年归档（定位§4）。
