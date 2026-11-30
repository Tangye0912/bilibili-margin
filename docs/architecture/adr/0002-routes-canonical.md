# ADR-0002 页面识别谓词唯一权威 `content/routes.ts`

- 状态：accepted
- 日期：2026-11-30

## 背景

`detailKind` 在 `main.ts:131-138` 与 `ui/detail.ts:25-34` 各写一份且正则不同（`\d` vs `\d+`），注释明言"保持一致"；语言前缀正则手写 7 次；`currentVideo()` 在 `danmaku-jump.ts` / `sponsor-skip.ts` 逐字重复；`main.ts:485` 第三份 dyn 判断。

## 决策

1. 新建 `src/content/routes.ts`，除 `RedesignPage` 纯类型外零 import，只看 `Location`（`Address = Pick<Location, 'hostname'|'pathname'|'search'>`，测试可传 `URL`）。所有谓词签名 `(loc: Address = location)`。
2. `main.ts` 与 `ui/detail.ts` 都从 `routes.ts` import `detailKind`；删除两份本地实现。
3. `currentVideo()` 放入 `routes.ts`，danmaku-jump / sponsor-skip 共用。
4. `SkinKind` 类型迁入 `routes.ts`，`ui/watch.ts` 改为 re-export；`main.ts` 不再为 4 个字符串联合静态 type-import 懒加载页面模块。
5. **不**合并 `RedesignPage`（用户开关轴）与 `SkinKind`（渲染器轴）：二者语义不同，映射关系由 `redesignPage()` 承担。

## 备选方案

- 把谓词放进 `shared/`：`shared` 定位是"被所有运行时引用的纯逻辑"，SW/popup 不需要页面谓词，放 `content/` 即可。
- 保留两份但加测试同步：测试只能发现漂移，不能消除重复。

## 后果

- 正面：修改一条路由只改一个文件；`tests/unit/routes.test.ts` 用 URL 表直接覆盖（含 iframe 顶层判断、`?p=` 校验、`ftype=collect` 例外）。
- 负面：`danmaku-airborne.ts` 的 `hasPlayerPage()` 与 `autoplay-ext.ts` 的 bangumi 判断因 MAIN 世界 / 刻意更宽的范围暂不并入，加注释说明。
- 防回归：`tests/unit/routes.test.ts`；`check-architecture.mjs` L5 确保页面模块不被静态引用。
