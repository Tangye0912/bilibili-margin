# MARGIN 架构地图与依赖规则

> 本文是架构的**权威来源**（Single Source of Truth）。模块边界、依赖方向和状态所有权以此为准；
> 机器可执行的子集由 `scripts/check-architecture.mjs` 强制（`npm run check:arch`）。
> 修改架构请同时更新本文、ADR 和检查脚本。

## 1. 产品与运行时形态

MARGIN 是 Chrome MV3 扩展（兼容 Firefox 140+），重设计 B 站首页、搜索、播放与阅读页，保留原生播放器。

| 运行时 | 入口 | 构建 | 可用 API |
| --- | --- | --- | --- |
| 内容脚本（隔离世界，document_start） | `src/content/main.ts` → `content.js` (IIFE) | Vite lib | `chrome.*`、DOM、页面 `fetch`（Firefox 走 `content.fetch`） |
| 按路由懒加载页面模块 | `src/content/pages/*.ts` → `pages/*.js` (ES) | Vite lib multi-entry | 同上；只能通过动态 `import(chrome.runtime.getURL(...))` 加载 |
| 流光背景（WebGPU） | `src/content/bg/flux/index.ts` → `flux.js` | 单独打包 | 同上 |
| MAIN 世界脚本（不可打包） | `public/cdn.js`、`public/comment-location.js`、`src/content/autoplay-ext.ts` → `autoplayExt.js` | 原样 / IIFE | 只能靠 `localStorage` / `CustomEvent` 与隔离世界通信，**不能 import TS 模块** |
| Service Worker | `src/background/sw.ts` → `background.js` | Vite lib | `chrome.*`、`fetch`（`host_permissions`）、无 DOM |
| 弹窗 | `src/popup/popup.ts` + `public/popup.html` | Vite lib | `chrome.*`、DOM |

## 2. 分层与依赖方向

```
        ┌───────────────┐
        │   src/shared  │  纯逻辑 + chrome.* 类型；无 DOM；被所有运行时引用
        └───────┬───────┘
     ┌──────────┼───────────────┐
     ▼          ▼               ▼
 background   popup          content
                              │
        ┌─────────────────────┼──────────────────────┐
        ▼                     ▼                      ▼
   content/core         content/pages          content/… 独立子系统
   (kernel: dom-工具,   (路由懒加载页面：        (bg/, footprint/, api/)
    sched, parse, motion, 只被 main.ts 动态       api/ 不依赖 ui/
    navigation, tags,    import，不被其他         footprint/ 不依赖 core
    routes, fonts)       静态引用)
        │                     │
        └──────────┬──────────┘
                   ▼
             content/ui  (Shadow DOM 组件；可依赖 core/api/bg/footprint/shared；不被它们反向依赖)
```

### 2.1 规则（`check:arch` 强制）

| ID | 规则 | 理由 |
| --- | --- | --- |
| L1 | `shared/` 不得 import `content/`、`background/`、`popup/` | shared 被所有运行时打包，反向依赖会把 DOM/页面代码拉进 SW |
| L2 | `background/` 不得 import `content/` 或 `popup/` | SW 无 DOM |
| L3 | `content/api/` 不得 import `content/ui/` | 数据层不能依赖渲染层 |
| L4 | `content/bg/`、`content/footprint/` 不得 import `content/ui/` | 子系统不得反向依赖组件层 |
| L5 | `content/pages/*.ts` 不得被 `src/` 任何文件静态 import（仅允许 `typeof import()` 类型引用） | 页面模块按路由懒加载，静态引用会把它们拉回 `content.js` |
| C1 | 不允许 import 循环（含 type-only；动态 `import()` 也计入） | 循环是职责泄漏的第一信号 |
| P1 | `src/content/pages/*.ts` 文件名集合 ≡ `main.ts` 的 `Pages` 键；`build.mjs` 从目录派生清单 | 手工同步会在运行时 404 而非编译期报错 |
| K1 | `content/core`（kernel）、`content/bg/`、`content/footprint/`、`content/api/` 不得依赖 `content/ui/`；需要共用的类型/状态下沉到 kernel（`content/*.ts`）或 `shared/` | UI 是最上层；kernel 在所有 content 子层之下 |
| K2 | 只按路由懒加载的胶水代码放在 `content/pages/`（如 `pages/space-hooks.ts`），不放在 kernel | kernel 会被打进每个入口脚本 |
| T1 | `tests/*.mjs` 不得手写 `launchPersistentContext`，统一用 `tests/harness.mjs` 的 `launchExtension()`（harness / mocks / Firefox fixture 除外） | 启动选项与清理逻辑只有一处 |

### 2.2 已批准的例外

无。若需新增例外，先写 ADR，再在 `check-architecture.mjs` 的 `ALLOWED` 表登记。

## 3. 核心概念的权威实现（Canonical Registry）

| 概念 | 权威位置 | 说明 |
| --- | --- | --- |
| 设置 schema / 枚举表 / 默认值 / 校验 / 标签 | `src/shared/settings.ts` 的 `SCHEMA` 与 `as const` 数组（ADR-0004） | `DEFAULTS`、`loadSettings`、`sanitizeSettings` 全部由 `SCHEMA` 派生；UI 选项列表用 `optionsOf()` 从枚举表派生 |
| 存储 key | `src/shared/*` 各领域文件顶部 `export const *_KEY` | `margin:settings` 为 `SETTINGS_KEY`；禁止裸字符串 |
| 页面识别谓词 / `detailKind` / `currentVideo` / `SkinKind` | `src/content/routes.ts` | 只依赖 `Location`；`ui/`、`pages/` 不得再写 hostname/pathname 正则 |
| DOM 工具（`h` / `icon` / `svg` / `fmt*` / `guardTyping`）与图标路径表 | `src/content/dom.ts`、`src/content/icon-library.ts` | kernel 层，无 DOMPurify；网络 HTML 清洗单独在 `ui/highlight.ts` |
| 开场动画门控状态 | `src/content/intro-gate.ts` | 背景、天气、小电视眼睛和开场动画共用的状态 |
| 天气数据模型 | `src/content/api/weather-model.ts` | Open-Meteo 与中央气象台两个数据源共用 |
| 挂载点 DOM id / 「回到原版」会话标记 | `src/content/ids.ts`、`src/content/native-mode.ts` | CSS 内保留 id 字面量；MAIN 世界脚本保留 `margin:off` 字面量 |
| 模态层骨架（遮罩 / inert / 焦点陷阱 / 关闭） | `src/content/ui/sheet.ts` `createSheetLayer()` / `SHEET_EVENT` / `sheetOpen()` | `createSheet` 与设置页都建在它上面；`.sheeted` 切换统一查 `sheetOpen(app)` |
| 顶栏未读角标事件 | `src/content/api/account.ts` `UNREAD_EVENT` / `sumUnread()` / `announceUnread()` | 消息页与悬停面板拿到未读数据后当场广播；header 直接用 |
| B 站 JSON GET / 表单 POST / csrf / https | `src/content/api/http.ts` | `getJSON` / `getWbi` / `postForm` / `postJSON` / `csrf()` / `https()`；其他文件只 import |
| 外部可选服务请求 | `src/shared/privacy.ts` `optionalFetch` | 唯一的隐私门控 + 超时 |
| SW 请求排队 | `src/background/sw.ts` `serial` | 读写 `margin:activity` 必须经过它 |
| 运行时消息 | `src/shared/messages.ts`：`MarginMessage` 联合 + `MESSAGE_KINDS` + `sendToBackground()` | 新增消息种类：加类型 → 并入联合 → 登记 `MESSAGE_KINDS`（漏登记编译期报错）；sw.ts 只认 `MESSAGE_KINDS`；心跳（不等回复）除外 |
| 主世界 ↔ 隔离世界通信 | `localStorage['margin:cdn' | 'margin:autoplay-ext' | 'margin:off']` | MAIN 世界无法 import，属必要裸字符串 |
| 设计令牌（Shadow DOM） | `src/content/styles/01-base.css` | 亮 DOM 镜像 `--m-*` 与阴影令牌在 `watch.css`（`pages.css` 总是紧随其后注入同一 `<style>`） |
| 页面模块清单 | `src/content/pages/` 目录本身 | `build.mjs` 从目录派生；`main.ts` 的 `Pages` 键由 `check:arch` 校验一致 |

## 4. 状态所有权

| 状态 | 所有者 | 写入方 | 读取方 |
| --- | --- | --- | --- |
| `chrome.storage.local['margin:settings']` | `shared/settings.ts` | `saveSettings` / `replaceSettings` | 一律经 `loadSettings` / `onSettingsChange` |
| `chrome.storage.local['margin:activity*']` | `background/footprint.ts` | 仅 SW（经 `serial`） | 内容侧经 `runtime.sendMessage({margin:'fp'})` |
| `chrome.storage.session['margin:app-auth']` | `background/app-auth.ts` | 仅 SW | SW 内部 |
| `chrome.storage.local['margin:bg-image' | 'margin:taste*' | 'margin:tag-cache' | ...]` | 各领域模块 | 各自 | 各自 |
| `localStorage['margin:skin:<page>']` | `main.ts` | `setSkinMirror` | `main.ts`（document_start 防闪烁镜像） |
| `sessionStorage['margin:off']` | `main.ts` | `main.ts` + 三处「原版」按钮 | `main.ts` |
| `<html>` 上的 class / dataset（主题、圆角、字体） | `main.ts` `applyFont` + 各 shell `applyTheme` | 各自 | CSS |

## 5. 测试体系

| 层 | 位置 | 运行 | 覆盖 |
| --- | --- | --- | --- |
| 单元 | `tests/unit/*.test.ts` | `npm run test:unit` (vitest) | 纯逻辑：settings、filter、api 解析、footprint、weather |
| 架构 | `scripts/check-architecture.mjs` + `tests/unit/architecture.test.ts` | `npm run check:arch`（`npm run build` 与 CI 自动执行） | 分层 K1/L1–L5、循环、页面清单 |
| 冒烟（Playwright） | `tests/*.mjs`，公共启动器 `tests/harness.mjs`（`launchExtension` / `outDir` / `extDir`） | `node tests/x.mjs`，CI 见 `smoke.yml`；`npm run test:smoke:all` 本地一键跑完（`scripts/run-smoke.mjs`），`test:smoke:list` 列出 CI / 本地分工；`SMOKE_EXT` 指定扩展目录，`SMOKE_OUT` 指定产物目录 | 离线伪造 B 站上的端到端行为与截图；新增冒烟测试必须用 harness，不要再手写 `launchPersistentContext`（规则 T1） |
| 安全 | `scripts/security-checks.mjs` | `npm run security:check` | gitleaks / semgrep / osv |

## 6. 相关文档

- [PROGRESS.md](PROGRESS.md) — 每批重构的记录与验证证据
- [TASKS.md](TASKS.md) — 待办任务池（含优先级、状态、待确认项）
- [adr/](adr/) — 架构决策记录
- [inventory.md](inventory.md) — 审计得出的重复实现 / 规范偏离清单（治理前基线）
