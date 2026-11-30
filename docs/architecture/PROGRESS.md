# 治理进度

工作分支 `governance/architecture`（worktree `governance-wt/`），自 `main@280e9d8` 分出。每批独立 commit，格式 `refactor(gov): <批次> <摘要>`。

## 基线（2026-11-30，round 1）

- `tsc --noEmit`：通过
- `vitest`：51 文件 / 455 用例通过
- 依赖图：160 个 TS 文件；2 个 SCC（均 type-only）；1 条 `shared→content` 反向边；`content/bg → content/ui` 2 条
- 审计：5 份领域报告汇总为 [inventory.md](inventory.md)（A 设置 7 / B 路由 7 / C 基础设施 9 / D UI 9 / E 工具链 8 条偏离）

## 日志

### Batch 1 — 边界与权威来源

| 步骤 | 内容 | 验证 | commit |
| --- | --- | --- | --- |
| 1 | 建立 `docs/architecture/`（地图、规则、基线清单、任务池、ADR 0001–0003） | — | 进行中 |
