# ADR-0004 设置只有一个校验器

- 状态：accepted
- 日期：2026-11-30

## 背景

`src/shared/settings.ts` 原有 `merge()`（52 行逐字段覆盖）和 `sanitizeSettings()`（60 行白名单）两套校验。二者语义不一致：`merge` 对 12 个布尔、`cols`、`filters.*`、`bg.*` 不校验直接透传，未知键被 spread 保留并由 `saveSettings` 回写；`sanitizeSettings` 则严格校验。16 个枚举列表在类型、`merge`、`sanitize`、`settings-panel.ts` 各写一遍（`ShaderId` 在 `bg/shaders.ts` 还有第五份）。设置面板的 14 个 `segmented()` 选项列表手写字面量。

## 决策

1. **规则表 `SCHEMA`**：`Settings` 的每个字段恰好一条 `(value: unknown) => 合法值` 规则，用 `satisfies { [K in keyof Settings]: Rule<Settings[K]> }` 保证不多不少、类型对得上。规则由 5 个组合子构成：`bool(def)`、`oneOf(options, def)`、`num(def, max)`、`strList(maxLen, maxItems, unique?)`、`enumList(options)`、`obj(schema)`。
2. `fill(raw)` 是唯一的求值入口；`DEFAULTS = fill({})`，`loadSettings / saveSettings / onSettingsChange / replaceSettings / sanitizeSettings` 全部调用它。`merge()` 删除。
3. **枚举表 `as const` 数组 + 派生类型 + 标签表**同文件存放：`THEMES / ACCENTS / GLASS / SEARCH_STYLES / BG_MODES / HOME_TABS / HOME_WIDTHS / TITLE_FONTS / FEED_LAYOUTS / COLS / ZOOMS / RADII / COMMENT_SIZES / FAV_COLUMNS / UPDATE_INTERVALS / SHADER_IDS`，以及对应的 `*_LABELS` 和 `optionsOf(values, labels)`。`ShaderId` 从 `bg/shaders.ts` 迁入；`SHADER_IDS` 以设置面板的展示顺序为准。
4. 设置面板、首页标签栏的选项列表全部从枚举表派生；数字枚举不再写 `as 0 | 4 | 5 | 6` 之类的字面量联合，改用 `Settings['cols']`。
5. 主题解析 `resolveTheme(theme, prefersDark)` 替换 app / shell / watch / main 的 4 份三元表达式。
6. `bg.pool` 改为必有字段（空 = 全部），`DEFAULTS.bg` 包含 `pool: []`。

## 备选方案

- 保留两套但让 `merge` 调用 `sanitize`：仍是两处维护字段清单，新增字段要改两处。
- 引入 zod / valibot：新增运行时依赖（会打进 4 个入口脚本），而规则只有 5 种形态，手写组合子更小。

## 后果

- 正面：`loadSettings` 现在也拒绝坏数据（以前 `{enabled:'no'}` 会让 MARGIN 被视为开启）；读取即清洗，未知键不再回写；新增设置 = 接口一行 + 规则表一行。
- 负面：行为上有两处收紧——损坏类型的字段回默认（而非透传）、未知键在下次保存时消失（撤回的旧选项 `watchComments` 等本就应消失）。
- 防回归：`tests/unit/settings.test.ts` 新增"单一校验器"和"枚举表与标签"两组用例；`satisfies` 让漏写规则在编译期失败。
