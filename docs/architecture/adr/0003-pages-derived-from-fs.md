# ADR-0003 页面模块清单以目录为权威

- 状态：accepted
- 日期：2026-11-30

## 背景

`src/content/pages/*.ts`（12 文件）、`main.ts` 的 `Pages` 类型键、`scripts/build.mjs` 的 `PAGES` 数组三者手工同步。`main.ts` 用 `typeof import()`（tsc 擦除）+ 运行时 `import(chrome.runtime.getURL('pages/x.js'))`，少写一个名字在编译期无任何报错，运行时 404 后被 `guarded()` 吞掉，页面静默回退原版。

## 决策

1. `build.mjs` 的 `PAGES` 改为 `readdirSync('src/content/pages')` 派生（排序），不再手写。
2. `main.ts` 的 `Pages` 保留（提供类型），但由 `check-architecture.mjs` P1 规则校验：`Pages` 键集合 ≡ 目录文件名集合。
3. 不生成 `pages/index.ts` 之类的 barrel：会把 12 个页面模块拉回静态 import 图。

## 备选方案

- 从 `main.ts` 解析 `Pages` 生成构建清单：把构建正确性绑在源码文本解析上，脆弱。
- 在 `main.ts` 用 `import.meta.glob`：Vite lib 模式下会改变打包结构，且与 `@vite-ignore` 运行时 URL 不兼容。

## 后果

- 正面：新增页面 = 新建文件 + 在 `Pages` 加一行；漏任一侧 build / check:arch 失败。
- 负面：`check-architecture.mjs` 需要解析 `main.ts` 的 `typeof import('./pages/x')` 字面量。
