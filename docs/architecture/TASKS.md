# 架构治理任务池

> 状态：`todo` / `doing` / `done` / `blocked`(需确认) / `dropped`(记录原因)。
> 优先级 = 价值 ÷ 风险。编号对应 inventory.md 的偏离条目。
> 每个任务必须闭环：迁移调用方 → 删除旧实现 → 验证 → 防回归。

## 批次 1 — 边界与权威来源（低风险、机械）

| ID | 任务 | 覆盖 | 状态 |
| --- | --- | --- | --- |
| T-B1-1 | `md5.ts` 移至 `src/shared/`，更新 3 处 import | C1 | done |
| T-B1-2 | 删除死的 `palette` 设置（settings/app/shell/watch/background/tv-eyes/test） | A3 | done |
| T-B1-3 | 导出 `SETTINGS_KEY`；替换 sw.ts / privacy.ts / search-history.ts 裸字面量（search-history 改走 `onSettingsChange`）；`ui/update-reminder.ts` 用 `UPDATE_REMINDER_KEY`；导出 `LEGACY_ACTIVITY_KEY` 给 `ui/footprint.ts` | A6, C8 | done |
| T-B1-4 | 新建 `src/content/routes.ts`：所有页面谓词 + 唯一 `detailKind` + `currentVideo`；删除 `ui/detail.ts` 副本与 `main.ts:485` 第三份；`SkinKind` 迁出 `ui/watch.ts` | B1, B2, B3 | done |
| T-B1-5 | `build.mjs`：PAGES 由目录派生；Vite 基础配置抽成 `base()` | E5 | done |
| T-B1-6 | `scripts/check-architecture.mjs`（L1–L5, C1, P1, K1）+ `npm run check:arch`，接入 `build` 与 CI；`tests/unit/routes.test.ts`、`architecture.test.ts` | E6 | done |
| T-B1-7 | kernel 下沉：`ui/dom.ts` → `content/dom.ts`（`highlight` 独立为 `ui/highlight.ts`）、`ui/icon-library.ts` → `content/icon-library.ts`、`ui/intro/gate.ts` → `content/intro-gate.ts`、`content/space-hooks.ts` → `pages/space-hooks.ts`；天气类型 → `api/weather-model.ts`。依赖图：循环 2→0，反向边 3→0 | D5, E8 | done |

## 批次 2 — 设置域归一

| ID | 任务 | 覆盖 | 状态 |
| --- | --- | --- | --- |
| T-B2-1 | 单一校验器：`SCHEMA` 规则表 + `fill()`，`DEFAULTS = fill({})`；删除 52 行覆盖块与 60 行 sanitize；未知键丢弃 | A1 | done（ADR-0004） |
| T-B2-2 | 枚举 `as const` 数组 + 派生类型 + `*_LABELS` + `optionsOf()`（含 `SHADER_IDS` 从 shaders.ts 迁入 shared）；`bg.shader` 入校验；settings-panel `segmented` 从数组派生；`app.ts` 首页标签复用 `HOME_TAB_LABELS` | A2 | done |
| T-B2-3 | `resolveTheme(theme, prefersDark)` 替换 4 份 | A5 | done |
| T-B2-4 | 依赖置灰收口：`palSpeedRow` 入 `deps` 表；`batchOpts`/`playbackNote` 统一在 `paintDeps()`，`watchRedesigned()` 对齐 `redesignEnabled(s,'watch')` 且文案/按钮随关闭的开关变化；`intervalOptions` 从 `UPDATE_INTERVALS` 派生；修正 watch.css:563 的 15px 回退 | A7 | done |
| T-B2-5 | `HEAD_ITEMS` 类型化清单（shared/settings.ts）；`headHide`/`headOrder` 用保留顺序的 `orderedEnumList` 校验成员；`SITE_LINKS` 以 `satisfies HeadItem[]` 锁定；`OWN` 类型化 | A4 | done（`原版`/`足迹` 空操作仍是 Q-2） |

## 批次 3 — HTTP / 消息 / 可观测性

| ID | 任务 | 覆盖 | 状态 |
| --- | --- | --- | --- |
| T-B3-1 | `http.ts` 导出 `csrf()`、`https()`；删 5 份 csrf、6 份 https、9 处内联 `.replace(/^http:/)`（shared/app-feed.ts 除外：shared 不能依赖 content）；`fav.ts post` → `postForm`。`account.ts` 保留独立 fetch（`nav()` 有记忆化，改变新鲜度） | C2 | done |
| T-B3-2 | `src/shared/messages.ts`：`MarginMessage` 联合 + `MESSAGE_KINDS` + `sendToBackground()`；合并 `store.ts` 超时实现与 9 处裸 `sendMessage`；sw.ts 从 `MESSAGE_KINDS` 派生门控；`OpenVideoTabMessage` 迁入 shared。心跳 `beat.ts` 保持 fire-and-forget | C3 | done |
| T-B3-3 | `serial()` 合并到一处 | C5 | dropped：sw.ts 与 app-auth.ts 是两个独立的临界区，共享实现会把它们耦合成一个队列 |
| T-B3-4 | 统一日志前缀 `[MARGIN]`；SW 顶层 `.catch` 加日志 | C6 | done |
| T-B3-5 | `parse.ts` 迁入 `shared/`，新增 `parseCount`（回 0）与 `parseClock`（宽松时长）；rank.ts / space.ts / app-feed.ts 的 3 份 parseCount、2 份时长解析删除；相对时间 `fmtAgo` vs `dyn-pop ago` 阈值差异待确认（Q-3） | C7 | done（Q-3 除外） |
| T-B3-6 | `ui/update-reminder.ts`、`settings-panel` 等通过消息读 activity，不直读 storage | C9 | blocked：需产品确认导出是否必须绕过队列 |

## 批次 4 — UI / 设计系统

| ID | 任务 | 覆盖 | 状态 |
| --- | --- | --- | --- |
| T-B4-1b | 用 `content/dom.ts` 的 `h()` 替换 light-DOM 脚本里 6 处手写 SVG / 元素工厂 | D5 | dropped：剩余的 `createElementNS` 都是滤镜 / 图标的命令式构建（liquid-glass、triple、weather 等），改成标记字符串收益约 30 行却有视觉风险；`createElement` 的其余用法是 canvas / style / 宿主节点，不是 `h()` 的重复 |
| T-B4-2 | 删除 `pages.css:1-16` 重复令牌块 | D1 | done |
| T-B4-3 | `sheet.ts` 抽 `createSheetLayer()` + `closeButton()`；`settings-page.ts` 复用，分叉的 ~40 行模态逻辑删除 | D3 | done（抽屉的 `.dw-close` 语义不同——非模态、带 Esc 提示——保留） |
| T-B4-4 | `ids.ts` 常量化 8 个挂载点 id + `MOUNTED_SELECTOR` / `KEYBOARD_HOSTS` | B5 | done |
| T-B4-5 | `useDismiss()`（outside-click + Escape）收口 7 处 | D4 | dropped：各处是 1–2 行的监听注册，作用域（window / document / root）、捕获与否、按打开动态注册、焦点归还都刻意不同；参数化的 helper 不能封装复杂性，只是把差异挪进选项 |
| T-B4-6 | 图标路径去重（sun/moon/back/headphones） | D8 | dropped：music-icons 的 stroke-width 1.0 与图标库 1.2 是刻意的视觉差异，合并会改变聆听模式观感 |
| T-B4-7 | `takeover.css` → `styles/13-takeover.css` | D7 | dropped：并入 `styles/index` 会让首页/播放页多加载 63KB；单独搬迁零收益 |
| T-B4-8 | `#margin-bg` 不再注入全量 styles | D6 | todo（需视觉回归） |
| T-B4-9 | 「原版」按钮 `sessionStorage+reload` 收口 | B7 | done（`native-mode.ts`：`returnToNative()` / `offBySession()` / `takeOffReason()` / `markOff()`） |
| T-B4-10 | 页面挂载协议统一到 `takeover()` | B6 | dropped（保留 B6 记录）：`WatchSkin` 自挂载两个宿主的顺序与 `MarginApp` 的 `host` 直出都是加载顺序敏感的，统一需要视觉回归；`guarded()` 的清理列表已经共享，三处 `onSettingsChange` 守卫各 1 行 |

## 批次 5 — 测试与工具链

| ID | 任务 | 覆盖 | 状态 |
| --- | --- | --- | --- |
| T-B5-1 | `tests/harness.mjs`：`launchExtension`（viewport / locale / args / deviceScaleFactor / colorScheme / executablePath / optionalWorker / profile 复用 / override / mocks）/ `outDir` / `workerOf` / `seeder`；110 个 Chromium 冒烟测试迁移，临时 profile 由 harness 清理 | E1, E2 | done（2 个 Firefox fixture 测试不适用） |
| T-B5-2 | `tsconfig.json` 覆盖 `tests/unit`、`tests/fixtures`、`tests/*-entry.ts`（新增 `@types/node`，`allowJs` 以解析 `.mjs` 脚本导入）；修正暴露出的 5 处测试类型问题 | E3 | done |
| T-B5-3 | 删除死工具：`tests/search-contrast.py`（无引用）；`acquire-security-tools.mjs` 挂到 `npm run security:tools`（是 `security:check` 的 Windows 装机助手，不是死代码）；`test:*` 别名保留（本地分组运行有价值）；`security:check` 接入 CI 需先验证 runner 上能装 gitleaks/osv/semgrep | E7 | done（CI 接入 blocked：需 CI 验证） |
| T-B5-4 | 19 个孤儿测试：纳入 CI 或标记 local-only | E4 | 部分：`scripts/run-smoke.mjs` 提供 `npm run test:smoke:all`（本地一键跑完）与 `test:smoke:list`（列出 110 个在 CI / 18 个只在本地）；是否把 18 个纳入 CI 仍是 Q-4 |
| T-B5-5 | 解除 `weather↔weather-cn`、`dyn-pop↔filter-targets` type 循环；`bg/background.ts → ui/` 反向 | E8 | done（见 T-B1-7） |

## 待确认事项（产品 / 重大决策）

| ID | 事项 | 影响 | 状态 |
| --- | --- | --- | --- |
| Q-1 | `RedesignPage`（用户开关 4 页）与实际页面族（≥7）不对齐：`read`/`space`/`message`/`history` 都归 `watch` 布尔管且不受 `pageOff` 约束 | 是否拆分开关属产品决策 | blocked |
| Q-2 | `headHide` 中 `原版`/`足迹` 在非首页为空操作：隐藏选项还是让开关生效？ | UI 行为 | blocked |
| Q-3 | 相对时间阈值：`fmtAgo`（30 天切日期）vs `dyn-pop ago`（7 天切）是否有意 | 文案 | blocked |
| Q-4 | 19 个孤儿测试中 `reliability`/`search-glass` 等从未在 Linux CI 跑过，纳入 CI 可能首次失败 | CI 时间与稳定性 | blocked |
