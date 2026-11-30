# 治理前基线：重复实现与规范偏离清单

> 2026-11-30 对 `main@280e9d8` 的全量审计结论（5 个领域）。本文件是**治理前**的快照，条目完成后在 TASKS.md 标记，不在此处删除，以便回溯。

## A. 设置域

| # | 偏离 | 证据 |
| --- | --- | --- |
| A1 | `merge()` 与 `sanitizeSettings()` 两套校验；`merge` 对 12 个布尔、`cols`、`filters.*`、`bg.*` 不校验直接透传；未知键被 spread 保留并回写 | settings.ts:267-323 vs 350-412 |
| A2 | 16 个枚举列表在类型 / merge / sanitize / settings-panel 各写一遍（ShaderId 还在 shaders.ts:118 第五次） | 见审计 §2 |
| A3 | `palette: 'classic'` 已死：merge 强制回 classic，`BackgroundLayer.palette` 从不读取，无 CSS 选择器 | settings.ts:8,56,182,321; app/shell/watch/background |
| A4 | `headHide`/`headOrder` 是 `string[]`，无类型化清单；settings-panel `OWN` 与 header `SITE_LINKS` 手工同步；`原版`/`足迹` 开关在非首页为空操作 | header.ts:36-44,168; settings-panel.ts:179-182 |
| A5 | 主题解析 `theme==='auto' ? matchMedia : theme` 4 份（app/shell/watch/main） | |
| A6 | `margin:settings` 为私有 `KEY`，4 个模块裸写字面量 | sw.ts:25, privacy.ts:63, search-history.ts:43-55 |
| A7 | 设置依赖置灰：`playbackNote` 只看 `watch`，忽略 `enabled`/`pageOff`；3 处 ad-hoc 分支游离于 `deps` 表外 | settings-panel.ts:584,761-764,812 |

## B. 路由 / 页面识别

| # | 偏离 | 证据 |
| --- | --- | --- |
| B1 | `detailKind` 两份实现，正则不同（`\d` vs `\d+`），注释明言"保持一致" | main.ts:131-138 vs ui/detail.ts:25-34 |
| B2 | 语言前缀正则 `[a-z]{2}(?:-[A-Za-z]{2,4})?/` 手写 7 次 | main.ts ×5, detail.ts, danmaku-airborne.ts |
| B3 | `currentVideo()`（BV + 分P 校验）在 danmaku-jump.ts 与 sponsor-skip.ts 逐字重复 | danmaku-jump.ts:6-9, sponsor-skip.ts:5-9 |
| B4 | "页面"四套手工枚举：`RedesignPage`(4) / `SkinKind`(4) / `Pages`(12) / `build PAGES`(12)，另有 `NativeKind`、`PageShell kind` 拼写不一（`hist`/`msg`） | |
| B5 | 8 个挂载点 DOM id 在 ≥2 文件裸写；`margin-global-css` 有常量但 main.ts:392 绕过 | |
| B6 | 页面挂载协议不一致：`MarginApp.host` vs 其余 `shell.host`；`WatchSkin` 自挂载；`redesignOn(n)===redesignOn(p) && update` 3 份 | main.ts:216-233,331-341,363 |
| B7 | `sessionStorage.setItem('margin:off','1'); location.reload()` 5 份 | watch.ts ×2, app.ts ×2, shell.ts |

## C. 基础设施

| # | 偏离 | 证据 |
| --- | --- | --- |
| C1 | `shared/app-feed.ts → content/api/md5.ts` 唯一的反向依赖 | app-feed.ts:8 |
| C2 | `csrf()` 6 份逐字相同；`https()` 7 命名 + 9 内联；`fav.ts post` 与 `http.postForm` 逐字相同；`account.ts` 绕过 `nav()` 缓存直接 fetch 同一端点 | http.ts:80, account.ts:12,51, fav.ts:56,78, dynamic-publish.ts:4, search.ts:33, shell.ts:144 |
| C3 | 12 个 sendMessage 站点、3 种 `send` 助手、6 处裸字面量；消息联合类型在 sw.ts:102 手写、kind 列表在 :103 重复；`OpenVideoTabMessage` 只在 sw.ts 内声明，发送方无法 import | |
| C4 | `'HTTP ${r.status}'` ×3；`{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}` ×3；AbortController 超时手写 4 份 + `AbortSignal.timeout` 5 份两种习惯 | |
| C5 | `serial()` 队列在 sw.ts:21 与 app-auth.ts:32 各一份 | |
| C6 | 日志无结构：22 处 `console.*`，前缀 `[MARGIN]`/`[映间]`/`[margin]` 三种；background 层零日志，8 处 `.catch(()=>{})` 静默 | |
| C7 | 时间/格式助手重复：parseCount ×3、duration 解析 ×3、duration 格式化 ×3、相对时间 ×2（阈值不同）、pad2 ×3+9、HH:MM ×3、YYYY-MM-DD ×3 | |
| C8 | `margin:update-reminder`、`margin-activity-v1` 已有常量却在别处裸写 | ui/update-reminder.ts:33, ui/footprint.ts:372 |
| C9 | settings-panel.ts:441 直接读 `chrome.storage.local['margin:activity']` 绕过 SW 队列 | |

## D. UI / 设计系统

| # | 偏离 | 证据 |
| --- | --- | --- |
| D1 | 令牌块（`--shadow-rgb/--sh-*`）3 份逐字，其中 2 份在同一个 `<style>` 内 | 01-base.css:17-45, watch.css:1-16, pages.css:1-16 |
| D2 | 字体栈硬编码 5 处；`.app{}` 块 4 处；元素重置 5 处；骨架屏 `.sk .line` 6 处 | |
| D3 | `settings-page.ts` 是 `sheet.ts` 的分叉（模态/inert/焦点陷阱 ~40 行重复）；关闭按钮两套类名 `sheet-x` / `dw-close` | |
| D4 | `modal-focus.ts` 是规范助手但只有 2 个调用方；Tab 焦点陷阱另写 4 份；outside-pointerdown 关闭 7 份 | |
| D5 | `dom.ts` 因捆绑 DOMPurify 导致 light-DOM 脚本不能复用 `h()`，6 处手写 SVG/元素工厂 | |
| D6 | `watch.ts` 把 172KB `styles/index` 注入两个 shadow root（`#margin-bg` 只为一条规则） | watch.ts:70 |
| D7 | `takeover.css` 63KB 位于 `styles/` 外，实为 `13-takeover.css` | shell.ts:22 |
| D8 | 图标路径重复：sun/moon/back 在 icon-library 与 music-icons；headphones 两份 | |
| D9 | "重试"按钮 ×7 逐字相同；`tooltip` 第二份在 footprint.ts:309 | |

## E. 测试与工具链

| # | 偏离 | 证据 |
| --- | --- | --- |
| E1 | 110 个冒烟测试各自手写 `launchPersistentContext` 启动块；101 份 `serviceWorkers()[0] \|\| waitForEvent`；18 份 `seed`；34 份 `check` 且 3 种不兼容签名；107 个临时 profile 目录只 7 个清理 | tests/*.mjs |
| E2 | 无共享 harness（仅 mocks.mjs 的网络层） | |
| E3 | `tsconfig.include` 不含 tests：5 个 `*-entry.ts`、2 个 fixture、51 个单测从不做类型检查 | tsconfig.json:12 |
| E4 | 19 个测试脚本不在任何 npm script / CI 中（含测已上线功能的 search-exact、reliability、materials）；无 `npm test` 聚合入口；8 个 `test:*` 为 CI 不用的别名 | |
| E5 | `build.mjs` 6 次 Vite build 重复同一配置对象；`PAGES` 手写 | build.mjs:37,44-47,59-62,79-82 |
| E6 | 无 ESLint/Biome/dependency-cruiser；分层、循环、PAGES 漂移零防护 | |
| E7 | 死工具：`scripts/acquire-security-tools.mjs` 无引用；`tests/search-contrast.py` 无引用；`security:check` 不在 CI | |
| E8 | 依赖图基线：2 个循环（weather↔weather-cn type；dyn-pop↔filter-targets type）；`bg/background.ts → ui/dom.ts`、`ui/intro/gate.ts` 反向 | |
