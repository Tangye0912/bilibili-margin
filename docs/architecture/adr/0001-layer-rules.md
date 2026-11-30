# ADR-0001 分层与依赖方向规则由脚本强制

- 状态：accepted
- 日期：2026-11-30

## 背景

治理前依赖图（Tarjan SCC + 分层边）显示：`shared/app-feed.ts → content/api/md5.ts`（SW 包依赖 content 模块）、`content/bg/background.ts → content/ui/dom.ts`、`content/filter-targets.ts ↔ ui/dyn-pop.ts` 循环、两个 type-only 循环。仓库没有任何 lint / 依赖检查工具，分层只存在于口头约定。

## 决策

1. 采用 [README §2](../README.md) 的分层与 L1–L5、C1、P1 规则。
2. `scripts/check-architecture.mjs` 用 TypeScript 编译器 API 读取真实 import（含 type-only），计算 SCC，输出违规；非零退出。
3. 接入 `npm run build`（`tsc --noEmit && node scripts/check-architecture.mjs && node scripts/build.mjs`）与 CI `smoke.yml` 第一步。
4. 新增例外必须：先 ADR，再在脚本 `ALLOWED` 表登记，且带过期注释。

## 备选方案

- 引入 ESLint + `eslint-plugin-boundaries` / dependency-cruiser：需要新增 2–3 个依赖与配置文件；项目零 lint 基础，收益不足以抵消依赖面。保留为未来选项。
- 仅靠 code review：已证明无效（循环与反向依赖都是 review 合入的）。

## 后果

- 正面：分层违规在本地 build 与 CI 即失败；新增文件自动纳入检查，无需维护清单。
- 负面：`main.ts` 对页面模块的 `typeof import()` 类型引用是合法例外，脚本需按 P1 语义放行。
- 防回归：脚本本身由 `tests/unit/architecture.test.ts` 用一个含已知违规的临时 fixture 校验能报错。
