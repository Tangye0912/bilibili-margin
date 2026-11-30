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
