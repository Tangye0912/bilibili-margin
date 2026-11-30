# 治理进度

工作分支 `governance/architecture`（worktree `governance-wt/`），自 `main@280e9d8` 分出。每批独立 commit，格式 `refactor(gov): <批次> <摘要>`。

## 基线（2026-11-30，round 1）

- `tsc --noEmit`：通过
- `vitest`：51 文件 / 455 用例通过
- 依赖图：160 个 TS 文件；2 个 SCC（均 type-only）；1 条 `shared→content` 反向边；`content/bg → content/ui` 2 条；`content/core → content/ui` 2 条
- 审计：5 份领域报告汇总为 [inventory.md](inventory.md)（A 设置 7 / B 路由 7 / C 基础设施 9 / D UI 9 / E 工具链 8 条偏离）

## 日志

### Batch 1 — 边界与权威来源（`6af6a34` 文档，`6ff7b41` 代码）

目标：消除全部已知的反向依赖与循环，建立路由 / 存储 key / DOM 工具的权威来源，并让分层规则可执行。

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | 建立 `docs/architecture/`（地图、规则、基线清单、任务池、ADR 0001–0003） | — |
| 2 | `md5.ts` → `shared/`；删除死的 `palette`；导出 `SETTINGS_KEY`，sw / privacy / search-history 改走 `onSettingsChange`；`UPDATE_REMINDER_KEY`、`LEGACY_ACTIVITY_KEY` 替换裸字面量 | tsc ✓ vitest ✓ |
| 3 | 新建 `content/routes.ts`（全部页面谓词 + `SkinKind` / `DetailKind` + `currentVideo`）；删除 `ui/detail.ts` 未使用的 `detailKind` 副本、`main.ts` 本地谓词与第三份 dyn 判断；`NativeKind = Exclude<SkinKind,'live'>` | `tests/unit/routes.test.ts` 12 用例 |
| 4 | `ui/dom.ts` → `content/dom.ts`（kernel，无 DOMPurify），`highlight` → `ui/highlight.ts`，49 个 ui 文件改 import；`ui/icon-library.ts` → kernel；`ui/intro/gate.ts` → `content/intro-gate.ts`；`content/space-hooks.ts` → `pages/space-hooks.ts`；天气类型 → `api/weather-model.ts`；`filter-targets.targetOfPopRow` 改结构化参数 | `check:arch` 0 违规 |
| 5 | `build.mjs`：`PAGES` 从目录派生，Vite 配置抽 `base()`；产物体积与基线一致（content.js −269B，danmaku-jump.js +249B） | build ✓ |
| 6 | `scripts/check-architecture.mjs` + `npm run check:arch`，接入 `build` 与 `smoke.yml`；`tests/unit/architecture.test.ts`（真实树通过 + 违规 fixture 必报） | vitest 53 文件 / 472 用例 ✓ |
| 7 | 冒烟：page-redesign / watch-startup / live-home-theme / sponsor-skip / danmaku-jump / privacy-preview / weather-system / smoke / settings-page / settings-dependencies / search-return / update-reminder-flow / message-sync / app-auth-remember / intro / drawers / animation-performance / space-content | 18/18 PASS |
| 8 | 独立复审（review-b1）：行为等价；修复 1 个阻塞项（`tests/animation-performance.mjs` 旧 gate 路径）、检查器 4 处细节（忽略非 TS 目标、`export { type }`、`.js` 说明符、L5 不再豁免 pages→pages）、新增 K1 core→ui 规则与 `icon-library` 下沉 | 复审后全部检查重跑 ✓ |

依赖图变化：160 → 161 个文件；循环 2 → 0；反向边（shared→content 1、bg→ui 2、core→ui 2）→ 0。

已知遗留（记录，不阻塞）：`main.ts` 仍有 4 处功能级子路径判断（danmaku-airborne 按主机加载、vote、`/c/`、space 主机），属功能门控而非页面分类；`search-history.ts` 在同时携带两个键的变更事件里会 `notify()` 两次（结果一致）。

### Batch 2 — 设置域归一（ADR-0004）

目标：设置只有一个校验器、一套枚举表；UI 选项列表从枚举表派生。

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `settings.ts` 重写为 `SCHEMA` 规则表 + `fill()`；删除 `merge()`（52 行）与 `sanitizeSettings()`（60 行）；`DEFAULTS = fill({})`；`satisfies` 保证 Settings 每个字段恰好一条规则 | vitest 既有 472 用例全过；新增 6 用例 |
| 2 | 16 个枚举 `as const` 数组 + 派生类型 + `*_LABELS` + `optionsOf()`；`SHADER_IDS` 从 `bg/shaders.ts` 迁入（采用面板展示顺序，与原局部列表一致）；`bg.pool` 改必有字段 | tsc ✓ |
| 3 | `settings-panel.ts` 14 个 `segmented` 与首页部件开关改为从枚举表派生；依赖置灰：`palSpeedRow` 入 `deps` 表，`batchOpts`/`playbackNote` 统一在 `paintDeps()`；新增 `watchRedesigned()` 对齐 `redesignEnabled(s,'watch')` | settings-dependencies / settings-page / settings-thumbnails / app-auth-* / smoke / page-redesign / watch-auto-mode / home-width / effect-controls / background-url / new-feedback 12/12 PASS |
| 4 | `resolveTheme` 替换 app / shell / watch / main 4 份；`watch.css:563` 回退 15px → 14px（与 `DEFAULTS.commentSize` 一致，同一提交引入的笔误） | |
| 5 | 独立复审（review-b2，含 3500 输入/字段差分模糊测试）：旧 `sanitizeSettings` ≡ 新 `fill`；`loadSettings` 仅对垃圾类型输入收紧（符合预期）。修复 `playbackNote` 在"播放页单独关闭"状态的文案与按钮语义、`strList` 去重顺序、1 处死 `?.` | 复审后重跑 tsc / vitest / build / settings 冒烟 ✓ |

### Batch 3 — HTTP / 消息 / 可观测性

目标：B 站请求原语与运行时消息各有唯一实现；后台不再静默吞错。

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `api/http.ts` 导出 `csrf()` / `https()`；删除 5 份 csrf、6 份 https 副本与 9 处内联 `.replace(/^http:/)`；`fav.ts` 的 `post()` 副本改用 `postForm`；`ui/shell.ts` 不再导出 csrf/https（detail/message/space 改从 api/http 取）。`account.ts` 保留独立 fetch（`nav()` 有记忆化，合并会改变新鲜度） | tsc ✓ vitest ✓ |
| 2 | 新建 `shared/messages.ts`：`MESSAGE_KINDS` + `MarginMessage` 联合 + 编译期断言 + `sendToBackground()`（8 s 超时）；12 个发送站点迁移（store.ts 自带的超时实现删除；appfeed 推荐流 / 不感兴趣给 20 s）；sw.ts 门控与类型从 `MESSAGE_KINDS` 派生，删除本地 `OpenVideoTabMessage` 与 `handle()` 转发；心跳保持 fire-and-forget | `tests/unit/messages.test.ts` 3 用例；481 全过 |
| 3 | 日志前缀统一 `[MARGIN]`（3 处）；sw.ts 6 处顶层 `.catch(() => {})` 改为 `.catch(warn(...))` | |
| 4 | 12 个单测的 `vi.mock(api/http)` 改为 `importOriginal` 局部 mock（fav/feed 现在从 http 取 `https`） | |
| 5 | 独立复审（review-b3）：`https()` 两个旧变体仅在 `0/false/NaN` 输入上有差异（非现实值）；修复 3 项：`search.ts:57` 漏迁移、appfeed 网络型操作超时 8 s → 20 s、`open-release-page` 发送补 `.catch`；另修复 5 个文件各 1 个孤立 `\r`（导致 git 视为二进制、整文件 diff） | 复审后 tsc / vitest / check:arch / build / 6 个冒烟 ✓ |

冒烟覆盖：favorites-loading / favorites-subscriptions / favorite-transfer / favorites-recovery / space-content / space-favorite-actions / message-media / message-loading / dynamic-replies / dynamic-inline-reply / watch-later-groups / card-watch-later / update-reminder-flow / heatmap-extension / feed-preferences / message-sync / weather-system / weather-offline / sponsor-skip / danmaku-jump / app-auth-remember / privacy-preview / smoke / header-feedback / app-auth-feedback / app-feed-time 26/26 PASS。

### Batch 3b — 测试类型检查与死工具

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `tsconfig.json` 单一配置覆盖 src + scripts + tests/unit + fixtures + `*-entry.ts`；新增 devDependency `@types/node@^22`；`allowJs` 让单测能 import `scripts/*.mjs` | `tsc --noEmit` 4 s，0 错误 |
| 2 | 修正暴露的 5 处测试类型问题：`favorite-actions` 的 `nav()` mock 缺 `wbi_img`、`search-exact` 隐式 any、`architecture.test` 的 `dir` 可空、`settings.test` 标签循环泛型、`update-reminder.test` 的 `getSelf` 桩类型 | vitest 481 ✓ |
| 3 | 删除无引用的 `tests/search-contrast.py`；`acquire-security-tools.mjs` 以 `npm run security:tools` 暴露 | |

## 下一轮（round 2）候选

按价值 ÷ 风险排序：T-B5-1 `tests/harness.mjs` + 110 个冒烟测试迁移；T-B4-3 `sheet.ts` / `settings-page.ts` 分叉合并；T-B4-2 `pages.css:1-16` 重复令牌块；T-B4-4 `ids.ts`；T-B4-6 图标去重；T-B2-5 `HEAD_ITEMS`；T-B3-5 格式化助手归一（需确认 Q-3）；T-B4-5 `useDismiss()`。

### Batch 4 — UI 层（round 2）

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `content/ids.ts`：8 个挂载点 id + `MOUNTED_SELECTOR` / `KEYBOARD_HOSTS`；main / native-filter / watch-search-keys / app / detail / shell / watch 改用常量 | tsc ✓ |
| 2 | 删除 `pages.css` 开头与 `watch.css` 逐字相同的 16 行令牌块（两者总是先后注入同一 `<style>`，第二份是 no-op） | button-motion ✓（search-controls 在 main 上同样失败，孤儿测试） |
| 3 | `sheet.ts` 新增 `createSheetLayer()` + `closeButton()`；`createSheet` 建在其上；`settings-page.ts` 删除分叉的模态逻辑（遮罩 / inert / 焦点陷阱 / 关闭），用 `afterOpen` / `beforeClose` 钩子保留搜索复位与指示器清理 | settings-page / settings-dependencies / reliability / lightbox / favorites-loading / drawers ✓ |
| 4 | `content/native-mode.ts`：`returnToNative()` 替换 5 份 `sessionStorage.setItem + reload`；`offBySession()` / `takeOffReason()` / `markOff()` 替换 main.ts 裸读写；`restoreNative` 加"标记写不进去就不刷新"防无限重载 | page-redesign / live-home-theme / smoke ✓ |
| 5 | `HEAD_ITEMS` 类型化顶栏入口名；`headHide` / `headOrder` 用保留顺序的 `orderedEnumList` 校验；`SITE_LINKS` 以 `satisfies HeadItem[]` 锁定 | 新增 1 用例；header-feedback / hover-list-feedback ✓ |
| 6 | 独立复审（review-b4）：无行为回归；采纳 `restoreNative` 防重载守卫、删除未使用的 `closeButton` 参数与接口字段 | 复审后 tsc / vitest 482 / check:arch / build / settings-page / reliability / page-redesign ✓ |

决定放弃：T-B4-6 图标去重（stroke-width 差异是刻意的）、T-B4-7 `takeover.css` 搬迁（并入 styles 会扩大注入范围）。

### Batch 5 — 测试 harness 与解析助手（round 2）

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `tests/harness.mjs`：`launchExtension({ name, viewport, locale, args, deviceScaleFactor, colorScheme, executablePath, optionalWorker, profile, override, mocks })` → `{ ctx, worker, seed, close, profile }`，`outDir`、`extDir`；临时 profile 由 harness 清理（重试 + 尽力而为），worker 拿不到时也关闭浏览器 | 1 个手工迁移验证后并行 4 组委托迁移 |
| 2 | 110 个 Chromium 冒烟测试迁移到 harness（2 个 Firefox fixture 测试不适用）；每个迁移后的测试都实际运行并通过（含 4 个性能测试串行跑） | 110/110 exit 0；`search-controls` 在 main 上同样失败（孤儿测试，Q-4） |
| 3 | `content/parse.ts` → `shared/parse.ts`，新增 `parseCount`（开头必须是数字，否则 0）与 `parseClock`（宽松时长）；删除 rank.ts / space.ts / app-feed.ts 的 3 份 parseCount 与 2 份时长解析 | `tests/unit/parse.test.ts` |
| 4 | 独立复审（review-b5，自动比对 110 个文件的新旧启动选项 + 14 个逐行 diff）：迁移忠实；修复 harness 3 处健壮性问题（worker 查找失败不关浏览器、`rmSync` 无重试、feed-preferences 的 `close()` 遮蔽真实错误）、update-notice 从 `extDir()` 读 manifest、`parseCount` 改为锚定匹配以保持 app-feed 旧语义 | 复审后 7 个冒烟 + tsc / vitest 484 / check:arch / build ✓ |

已知的刻意偏差（记录在案）：原来硬编码 `delivery/…` 的测试现在尊重 `SMOKE_OUT`；原来 `launchPersistentContext('')` 无 viewport 的测试显式传 Playwright 默认 1280×720；`reducedMotion: 'no-preference'` / `acceptDownloads: true` 作为 Playwright 默认值删除；原来只认 `channel:'chromium'` 的测试现在也认 `CHROMIUM_PATH`（CI 未设置该变量，无影响）。

### Batch 6 — 背景层样式与本地全量冒烟（round 3）

| 步骤 | 内容 | 验证 |
| --- | --- | --- |
| 1 | `#margin-bg` 宿主原来注入整份 `styles/index`（172KB）只为拿 `.app` 令牌和 `.bg` 的十几条规则；新增 `bg/background.css`（≈1.5KB，注释标明与 `01-base` / `02-header` / `08-home-search` 的对应块），`watch.ts` 的背景宿主改用它 | 计算样式探针：主题 × 模式（fixed / off / random）× 减少动画 共 12 格，改前改后逐属性一致（唯一差异是背景层的 `font-family`，该层无文本）；watch-startup / watch-screen / effect-controls / sun-moon / background-url / watch-toolbar / watch-auto-mode / header-material / smoke / live-home-theme / search-return 11/11 PASS |
| 2 | `scripts/run-smoke.mjs` + `npm run test:smoke:all` / `test:smoke:list`：本地顺序跑完所有冒烟测试并汇总；列出 110 个在 CI、18 个只在本地（Q-4 的输入） | `--list` 输出与审计一致 |

本轮用 Deletion Test 复核后放弃的项（理由见 TASKS）：T-B4-1b（命令式 SVG 滤镜工厂改 `h()` 收益小、有视觉风险）、T-B4-5（`useDismiss` 只是把差异挪进选项）、T-B4-10（挂载协议统一需视觉回归，收益是 3 行守卫）。

### Batch 7 — 事件名与剩余小重复（round 3）

按"同名 helper 跨文件"扫描的结果收口真正相同的实现：

| 内容 | 验证 |
| --- | --- |
| `api/account.ts`：`UNREAD_EVENT` + `sumUnread()` + `announceUnread()`，替换 dyn-pop / message 两处手写的未读总数求和与派发；`header.ts` 监听用常量 | message-sync / message-loading / header-feedback / hover-list-feedback ✓ |
| `sheet.ts`：`SHEET_EVENT` + `sheetOpen(app)`，替换 app / shell / watch 三处 `.sheet-layer[data-open="true"]` 查询与 6 处 `'margin:sheet'` 字面量 | settings-page / watch-toolbar / watch-header-pointer-events / smoke ✓ |
| `bg/shaders.ts` 导出 `VERT` 与 `hex()`，program.ts / lens.ts 的相同副本删除；`dom.ts` 新增 `stripTags()`，command-palette（含一处 `void strip;` 死引用）/ hero-search / filter-targets 共用 | header-material / search-return / comment-feedback / sun-moon / home-width / smoke ✓ |

保留（语义不同）：`hexToRgb` 两份输出范围不同（0–255 带灰回退 vs 0–1 归一化）；`VERT` 其余两份是 WebGL2 / 不同 attribute 名；`toVideo` 两份输入形状不同。

## 验收对照（round 3，分支 11 个 commit）

| 验收标准 | 证据 |
| --- | --- |
| 每种核心业务概念拥有明确的权威实现 | [README §3 权威登记表](README.md)：设置（`SCHEMA`）、页面识别（`routes.ts`）、挂载点 id（`ids.ts`）、原版标记（`native-mode.ts`）、HTTP 原语（`api/http.ts`）、运行时消息（`shared/messages.ts`）、模态层（`sheet.ts`）、未读事件（`api/account.ts`）、解析助手（`shared/parse.ts`）、测试启动器（`tests/harness.mjs`） |
| 每个核心模块拥有清晰的职责和公开接口 | README §2 分层图 + 依赖规则 L1–L5 / C1 / P1 / K1–K2 / T1；`check:arch` 对 164 个文件 0 违规 |
| 同一语义不存在未经说明的多套实现 | inventory.md 的 40 条偏离全部处理：done / dropped（附理由）/ blocked（Q-1…Q-4）；`git grep` 复核无裸 key、无重复 csrf/https/parse/VERT/strip |
| 核心模块间不存在未经批准的循环依赖 | 依赖图：循环 2 → 0；反向边 5 → 0；`ALLOWED` 表为空；C1 规则防回归 |
| 业务逻辑与 UI / 存储 / 框架和外部服务合理解耦 | `shared/` 不再依赖 `content/`；`bg/`、`footprint/`、`api/`、kernel 不再依赖 `ui/`；设置读写只经 `shared/settings.ts` |
| 新增功能可以在明确的模块边界内完成 | 新增设置 = 接口一行 + `SCHEMA` 一行；新增页面 = 新建 `pages/*.ts` + `Pages` 一行（build 从目录派生，P1 校验）；新增消息 = 加类型 + 登记 `MESSAGE_KINDS`；新增冒烟测试 = 调 `launchExtension()` |
| 已确定的关键架构规范具备自动化防回归检查 | `npm run build` = tsc（含 tests）+ `check:arch`；`tests/unit/architecture.test.ts` 用违规 fixture 验证检查器；CI `smoke.yml` 第一步跑 `check:arch` + 单测 |
| 所有现有功能、数据兼容性和对外契约得到保留 | vitest 485；每批次迁移后相关冒烟全部重跑；round 3 末 `npm run test:smoke:all` 跑完整 suite：**127/128 PASS（25.6 min）**，唯一失败 `search-controls.mjs` 在 `main@280e9d8` 上同样失败（孤儿本地测试，断言 `native hydration replacement receives exactly one new lens`，与治理无关，Q-4）；`manifest.json` / 存储键 / 消息种类 / 页面模块清单均未变 |

## 结论（round 3）

任务池 [TASKS.md](TASKS.md) 已无 `todo`：高价值治理任务全部 done，其余为 dropped（附理由）或 blocked（需产品决策：Q-1 `RedesignPage` 两轴、Q-2 顶栏开关空操作、Q-3 相对时间阈值、Q-4 孤儿测试纳入 CI、T-B3-6 activity 直读）。后续维护：改架构先改 README §2/§3，必要时写 ADR；`check:arch` 与单测在 `npm run build` / CI 自动执行；新增冒烟测试用 `tests/harness.mjs`。分支 `governance/architecture`（12 个 commit）未合并，待审阅后合并到 `main`。
