import { clampBatchSize } from './batch';

/**
 * 设置的唯一权威来源（ADR-0004）：枚举表、类型、默认值、校验规则、存储读写都在这里。
 *
 * 每个字段只有一条规则：`SCHEMA[field] = (value) => 合法值`，输入不合法就回默认。
 * `DEFAULTS`、`loadSettings`、`saveSettings`、`onSettingsChange`、`sanitizeSettings` 全部从 SCHEMA 派生，
 * 不再分别维护"合并"和"导入校验"两套逻辑。界面里的选项列表请从这里的 `as const` 数组派生，不要再手写一遍。
 */

/* ---------- 枚举表 ---------- */
export const REDESIGN_PAGES = ['home', 'feed', 'live', 'watch'] as const;
export type RedesignPage = typeof REDESIGN_PAGES[number];
export const REDESIGN_LABELS: Record<RedesignPage, string> = { home: '首页', feed: '动态', live: '直播', watch: '播放页' };

export const THEMES = ['auto', 'light', 'dark'] as const;
export type Theme = typeof THEMES[number];

export const ACCENTS = ['classic', 'blue', 'pink'] as const;
export type Accent = typeof ACCENTS[number];

export const GLASS = ['soft', 'liquid', 'flat'] as const;
export type Glass = typeof GLASS[number];

export const SHADER_IDS = ['veil', 'smoke', 'neuro', 'flow', 'rays', 'blend', 'aurora', 'silk', 'mesh', 'grain', 'ice', 'flux', 'gate'] as const;
export type ShaderId = typeof SHADER_IDS[number];
export const BG_MODES = ['random', 'fixed', 'image', 'off'] as const;
export type BgMode = typeof BG_MODES[number];

/** 首页可以隐藏的部件（v0.43）：首页顶部的搜索框、日期栏、换一批按钮，以及卡片上的各项信息 */
export const HOME_BITS = ['search', 'date', 'refresh', 'author', 'views', 'danmaku', 'ago', 'dur', 'reason'] as const;
export type HomeBit = typeof HOME_BITS[number];

/** 首页可排序的板块（v0.47）：搜索区、足迹+天气、分类栏、视频流、页脚 */
export const HOME_SECTIONS = ['hero', 'dash', 'toolbar', 'feed', 'footer'] as const;
export type HomeSection = typeof HOME_SECTIONS[number];
export const HOME_SECTION_NAMES: Record<HomeSection, string> = {
  hero: '搜索区',
  dash: '足迹与天气',
  toolbar: '分类栏',
  feed: '视频列表',
  footer: '页脚',
};

/**
 * 更新提醒的检查周期（小时）：0 = 不检查。默认关闭。
 * Chrome 的 alarms 最短 30 分钟，这里最小给到 1 小时，避免频繁打扰和触发 GitHub 限流。
 */
export const UPDATE_INTERVALS = [0, 1, 6, 12, 24, 72, 168] as const;
export const UPDATE_INTERVAL_DEFAULT = 0;

export const FAV_COLUMNS = [2, 3, 4] as const;
export const COLS = [0, 4, 5, 6] as const;
export const HOME_TABS = ['rcmd', 'popular', 'following', 'classic'] as const;
export const HOME_WIDTHS = ['current', 'compact', 'fluid'] as const;
export const FEED_LAYOUTS = ['classic', 'sidebar'] as const;
export const TITLE_FONTS = ['serif', 'sans'] as const;
export const SEARCH_STYLES = ['classic', 'new'] as const;
export const ZOOMS = [100, 110, 120] as const;
export const RADII = [0, 50, 100, 150] as const;
export const COMMENT_SIZES = [14, 15, 16, 17] as const;

/* ---------- 选项标签（设置面板 / 弹窗 / 首页标签共用，避免各处手写） ---------- */
export const THEME_LABELS: Record<Theme, string> = { auto: '跟随系统', light: '亮色', dark: '暗色' };
export const ACCENT_LABELS: Record<Accent, string> = { classic: '经典', blue: '哔哩蓝', pink: '哔哩粉' };
export const GLASS_LABELS: Record<Glass, string> = { soft: '柔和磨砂', liquid: '液态折射', flat: '简洁平面' };
export const SEARCH_STYLE_LABELS: Record<Settings['searchStyle'], string> = { classic: '旧版', new: '新版' };
export const BG_MODE_LABELS: Record<BgMode, string> = { random: '随机', fixed: '固定', image: '图片', off: '关闭' };
export const HOME_TAB_LABELS: Record<Settings['homeDefaultTab'], string> = { rcmd: '推荐', popular: '热门', following: '关注', classic: '关注老片' };
export const HOME_WIDTH_LABELS: Record<Settings['homeWidth'], string> = { current: '当前宽度', compact: '居中收窄', fluid: '自适应铺开' };
export const TITLE_FONT_LABELS: Record<Settings['titleFont'], string> = { serif: '衬线', sans: '无衬线' };
export const FEED_LAYOUT_LABELS: Record<Settings['feedLayout'], string> = { classic: '经典', sidebar: '左侧关注' };
export const COL_LABELS: Record<Settings['cols'], string> = { 0: '自动', 4: '4 个', 5: '5 个', 6: '6 个' };
export const ZOOM_LABELS: Record<Settings['zoom'], string> = { 100: '100%', 110: '110%', 120: '120%' };
export const RADIUS_LABELS: Record<Settings['radius'], string> = { 0: '直角', 50: '小', 100: '默认', 150: '大' };
export const FAV_COLUMN_LABELS: Record<Settings['favColumns'], string> = { 2: '2 列', 3: '3 列', 4: '4 列' };
export const UPDATE_INTERVAL_LABELS: Record<number, string> = { 0: '关闭', 1: '1 小时', 6: '6 小时', 12: '12 小时', 24: '每天', 72: '3 天', 168: '每周' };
export const HOME_BIT_LABELS: Record<HomeBit, string> = { search: '搜索框', date: '日期栏', refresh: '换一批', author: 'UP 主', views: '播放', danmaku: '弹幕', ago: '发布时间', dur: '时长', reason: '推荐理由' };

/**
 * 顶栏入口名（v0.47.1）：前 7 个是 B 站原版顶栏的入口（ui/header.ts SITE_LINKS），后 5 个是映间自己的
 * （收藏 / 稍后 各页都有，足迹只在首页，原版只在播放页，投稿按钮固定不可隐藏）。
 * headHide / headOrder 只接受这些名字；页面没有的入口开关后无效果，这是既有行为（见任务池 Q-2）。
 */
export const HEAD_ITEMS = ['分区', '直播', '大会员', '消息', '动态', '历史', '创作中心', '收藏', '稍后', '足迹', '原版', '投稿'] as const;
export type HeadItem = typeof HEAD_ITEMS[number];

/** 把枚举表 + 标签表转成 segmented() 需要的 `[字符串值, 标签]` 列表 */
export function optionsOf<T extends string | number>(values: readonly T[], labels: Record<T, string>): [string, string][] {
  return values.map((v) => [String(v), labels[v]]);
}

/* ---------- 类型 ---------- */
export interface Filters {
  /** 标题关键词；写成 /正则/ 时按正则匹配 */
  keywords: string[];
  /** UP 主昵称或 MID */
  ups: string[];
  minViews: number;
  /** 秒 */
  minDuration: number;
}

export interface Background {
  mode: BgMode;
  shader: ShaderId;
  /** 0–1 */
  intensity: number;
  /** 随机模式只在这些里面挑（v0.48，评论区 K-aloy：有些样式太花，想禁掉一部分）；空 = 全部 */
  pool: ShaderId[];
}

export interface Settings {
  enabled: boolean;
  theme: Theme;
  accent: Accent;
  glass: Glass;
  hoverPreview: boolean;
  /** 重新设计视频播放页（保留 B 站原生播放器与评论） */
  watch: boolean;
  /** 单独保留原站外观的页面；空列表保持原有行为。 */
  pageOff: RedesignPage[];
  /** 首页开场动画（每次打开浏览器后首次进入首页播放一次） */
  intro: boolean;
  /** 首页顶部「B 站足迹」热力图（关掉只是不显示，后台照样记录） */
  footprint: boolean;
  /** 首页顶部天气卡（关掉就不请求天气和定位） */
  weather: boolean;
  /** 可选的天气、社区跳过与更新查询需要主动允许。 */
  privacyExternal: boolean;
  /** 更新提醒的检查周期（小时）：0 = 不检查，默认关闭。 */
  updateInterval: number;
  /** 最近搜索只保存在扩展存储，最多 8 条、保留 30 天。 */
  searchHistory: boolean;
  /** 点收藏夹直接展开全部视频（关掉时先扇形弹出最近 4 个） */
  favDirect: boolean;
  favColumns: typeof FAV_COLUMNS[number];
  /** 播放页打开后自动进入网页全屏 */
  autoWeb: boolean;
  /** 网页全屏时可以往下滚动看评论（播放器跟着滚走） */
  webScroll: boolean;
  /** v0.49：播放页 X / C 减速加速 0.1×、Z 在当前倍速与 1× 之间切换（B 站评论建议） */
  speedKeys: boolean;
  /** v0.49：楼中楼按回复关系缩进成对话树（参考 BewlyCat，B 站评论建议） */
  replyTree: boolean;
  /** 首页每行几个视频：0 = 按窗口宽度自动，4 / 5 = 固定 */
  cols: typeof COLS[number];
  homeDefaultTab: typeof HOME_TABS[number];
  homeWidth: typeof HOME_WIDTHS[number];
  /** 点击「推荐 / 热门 / 关注老片」分类标签刷新列表 */
  tabRefresh: boolean;
  /** 推荐批次导航：每次「换一批」只加载一页，按每批视频数切窗，底部左右箭头翻批 */
  batchNav: boolean;
  /** 每批视频数 */
  batchSize: number;
  /** 批次条中间的刷新按钮；关闭后只剩左右箭头 */
  batchRefresh: boolean;
  /** 每次加载或换一批后预载下一轮；关闭则到末批点右箭头才请求 */
  batchPrefetch: boolean;
  /** 首页隐藏的部件；空 = 全部显示 */
  homeHide: HomeBit[];
  /** 标题字体（v0.46，B 站评论建议）：衬线 = 宋体系，无衬线 = 黑体系 */
  titleFont: typeof TITLE_FONTS[number];
  /** 数字、时间、UID 这些小字用等宽字体（v0.47，评论区：关掉宋体和 mono 少点 AI 味）；关掉后跟正文字体一致 */
  monoNum: boolean;
  /** 顶栏入口（v0.47.1，评论区：想隐藏分区、大会员这些、调顺序）：隐藏的入口名；B 站入口的顺序 */
  headHide: HeadItem[];
  headOrder: HeadItem[];
  headLabels: boolean;
  feedLayout: typeof FEED_LAYOUTS[number];
  /** 内容缩放（v0.47.1，评论区：字有点小）：首页和接管页正文区整体放大，100 / 110 / 120 */
  zoom: typeof ZOOMS[number];
  /** Ctrl+K 打开命令面板（v0.47.2，评论区：和浏览器 / 其他扩展的 Ctrl+K 冲突时可以关掉，/ 键仍可用） */
  cmdK: boolean;
  /** 视频 CDN 节点（v0.47.2，评论区：想像 bilisail 那样选节点）：'' = B 站默认 */
  cdn: string;
  /** 自定义正文字体（v0.47）：填本机已装的字体名，比如「微软雅黑」「HarmonyOS Sans SC」；空 = 映间默认 */
  bodyFont: string;
  /** 账号卡片可以拖拽甩动（v0.46）：关掉后卡片固定挂着，只能点击翻面 */
  idDrag: boolean;
  /** 动态页左侧关注列表，顶部头像条独立保留 */
  feedFollowList: boolean;
  /** 低配设备减少动画（v0.47）：暂停背景/天气/悬停动画并压缩过渡 */
  reduceMotion: boolean;
  /** 控件动画；独立于背景和天气的动态效果 */
  uiEffects: boolean;
  /** 搜索框展开成命令面板的动画速度（%）：50–200，100 = 默认 */
  paletteSpeed: number;
  searchStyle: typeof SEARCH_STYLES[number];
  /** 有 B 站播放器时自动进入宽屏（v0.47），番剧、列表等页面同样生效 */
  wide: boolean;
  /** 播放器独立圆角，关闭时不影响页面卡片 */
  playerCorners: boolean;
  /** 连播方式扩展：按合集/分P/番剧/推荐分别控制连播；默认关闭，开启后才接管 */
  autoplayExt: boolean;
  /** 隐藏广告与推广（v0.47），默认开启；只做展示层过滤 */
  hideAds: boolean;
  /** 社区广告片段自动跳过，默认关闭；只读小电视空降助手数据 */
  sponsorSkip: boolean;
  /** 弹幕中的空降时间建议，默认关闭；用户点击后跳转，可撤销 */
  danmakuJump: boolean;
  /** 默认关闭，点击带时间点的弹幕跳转，可撤销；只在本机解析 */
  danmakuAirborne: boolean;
  /** 顶栏消息未读轮询与消息角标（v0.47）；动态角标不受影响 */
  msgRemind: boolean;
  /** 顶栏动态悬停菜单仅显示视频，默认显示全部动态。 */
  dynamicVideoOnly: boolean;
  /** 首页板块顺序（v0.47） */
  homeOrder: HomeSection[];
  /** App 推荐流（v0.48 实验，默认关）：首页「推荐」改走手机 App 的推荐接口，扫码授权后与手机同一套个性化推荐 */
  appFeed: boolean;
  /** X 式重排（v0.48 实验，默认关）：按本机算的偏好给推荐重新排序，混入关注新稿，看过的不再出现 */
  rerank: boolean;
  /** 圆角强度（v0.50，B 站评论建议）：0 直角 / 50 小 / 100 默认 / 150 大；构建时所有 px 圆角乘 --margin-rk */
  radius: typeof RADII[number];
  /** 评论正文字号（v0.50，B 站评论：评论字太小）：14 默认 / 15 / 16 / 17 */
  commentSize: typeof COMMENT_SIZES[number];
  /** 顶栏图标悬停展开文字（v0.50，B 站评论：想要悬停不展开）；关掉后只在点选时展开 */
  headHover: boolean;
  filters: Filters;
  bg: Background;
}

/* ---------- 校验规则组合子：每条规则接收 unknown，返回合法值；输入 undefined 就得到默认值 ---------- */
type Rule<T> = (v: unknown) => T;

const bool = (def: boolean): Rule<boolean> => (v) => (typeof v === 'boolean' ? v : def);
const oneOf = <T extends string | number>(options: readonly T[], def: T): Rule<T> => (v) =>
  ((options as readonly unknown[]).includes(v) ? (v as T) : def);
/** 0–max 之间的有限数 */
const num = (def: number, max: number): Rule<number> => (v) =>
  (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : def);
/** 字符串数组：限制单项长度和条数，可选去重（去重后再截断，和原来 ≤N 个唯一值一致） */
const strList = (maxLen: number, maxItems: number, unique = false): Rule<string[]> => (v) => {
  if (!Array.isArray(v)) return [];
  const items = v.filter((x): x is string => typeof x === 'string' && x.length <= maxLen);
  return (unique ? [...new Set(items)] : items).slice(0, maxItems);
};
/** 枚举数组：只保留认识的值，按枚举表顺序输出，天然去重 */
const enumList = <T extends string>(options: readonly T[]): Rule<T[]> => (v) =>
  (Array.isArray(v) ? options.filter((o) => (v as unknown[]).includes(o)) : []) as T[];
/** 枚举数组但保留用户给的顺序（排序类设置用）：丢弃不认识的值，重复只算第一次 */
const orderedEnumList = <T extends string>(options: readonly T[]): Rule<T[]> => (v) => {
  if (!Array.isArray(v)) return [];
  const seen = new Set<T>(), out: T[] = [];
  for (const x of v) { if ((options as readonly string[]).includes(x) && !seen.has(x as T)) { seen.add(x as T); out.push(x as T); } }
  return out;
};
/** 嵌套对象：不是对象就当空对象，再逐字段套规则 */
function obj<S extends Record<string, Rule<unknown>>>(schema: S): Rule<{ [K in keyof S]: ReturnType<S[K]> }> {
  return (v) => {
    const r = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    return Object.fromEntries(Object.entries(schema).map(([k, rule]) => [k, rule(r[k])])) as { [K in keyof S]: ReturnType<S[K]> };
  };
}

/** 保留用户顺序，去掉不认识的项，再把缺失的板块按默认顺序补回末尾 */
export function normalizeHomeOrder(value: unknown): HomeSection[] {
  const out: HomeSection[] = [];
  const add = (v: unknown) => {
    if (typeof v !== 'string') return;
    const s = v as HomeSection;
    if (HOME_SECTIONS.includes(s) && !out.includes(s)) out.push(s);
  };
  if (Array.isArray(value)) value.forEach(add);
  HOME_SECTIONS.forEach(add);
  return out;
}

/** 字体名只留字母、数字、中日韩文字、空格和 - _ .，最长 64 个字：会拼进 CSS font-family，不能带引号分号 */
export function cleanFont(v: unknown): string {
  return typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 64) : '';
}

/** 命令面板动画速度（%）限定在 50–200，超出范围或不是数字时回默认 100 */
export function clampPaletteSpeed(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(200, Math.max(50, Math.round(v))) : 100;
}

/** 只接受 bilivideo / akamaized / hdslb 的主机名，防止把视频流导到别处 */
export function cleanHost(v: unknown): string {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(bilivideo\.com|bilivideo\.cn|akamaized\.net)$/.test(s) ? s : '';
}

/* ---------- 规则表：Settings 的每个字段恰好一条规则（satisfies 保证不多不少、类型对得上） ---------- */
const SCHEMA = {
  enabled: bool(true),
  theme: oneOf(THEMES, 'auto'),
  accent: oneOf(ACCENTS, 'classic'),
  glass: oneOf(GLASS, 'soft'),
  hoverPreview: bool(true),
  watch: bool(true),
  pageOff: enumList(REDESIGN_PAGES),
  intro: bool(true),
  footprint: bool(true),
  weather: bool(true),
  privacyExternal: bool(false),
  updateInterval: oneOf(UPDATE_INTERVALS, UPDATE_INTERVAL_DEFAULT),
  searchHistory: bool(false),
  favDirect: bool(true),
  favColumns: oneOf(FAV_COLUMNS, 3),
  autoWeb: bool(false),
  webScroll: bool(true),
  speedKeys: bool(true),
  replyTree: bool(true),
  cols: oneOf(COLS, 0),
  homeDefaultTab: oneOf(HOME_TABS, 'rcmd'),
  homeWidth: oneOf(HOME_WIDTHS, 'current'),
  tabRefresh: bool(false),
  batchNav: bool(false),
  batchSize: clampBatchSize,
  batchRefresh: bool(true),
  batchPrefetch: bool(false),
  homeHide: enumList(HOME_BITS),
  titleFont: oneOf(TITLE_FONTS, 'serif'),
  monoNum: bool(true),
  headHide: orderedEnumList(HEAD_ITEMS),
  headOrder: orderedEnumList(HEAD_ITEMS),
  headLabels: bool(false),
  feedLayout: oneOf(FEED_LAYOUTS, 'classic'),
  zoom: oneOf(ZOOMS, 100),
  cmdK: bool(true),
  cdn: cleanHost,
  bodyFont: cleanFont,
  idDrag: bool(false),
  feedFollowList: bool(true),
  reduceMotion: bool(false),
  uiEffects: bool(true),
  paletteSpeed: clampPaletteSpeed,
  searchStyle: oneOf(SEARCH_STYLES, 'classic'),
  wide: bool(false),
  playerCorners: bool(true),
  autoplayExt: bool(false),
  hideAds: bool(true),
  sponsorSkip: bool(false),
  danmakuJump: bool(false),
  danmakuAirborne: bool(false),
  msgRemind: bool(true),
  dynamicVideoOnly: bool(false),
  homeOrder: normalizeHomeOrder,
  appFeed: bool(false),
  rerank: bool(false),
  radius: oneOf(RADII, 100),
  commentSize: oneOf(COMMENT_SIZES, 14),
  headHover: bool(true),
  filters: obj({
    keywords: strList(200, 500),
    ups: strList(200, 500),
    minViews: num(0, 1e10),
    minDuration: num(0, 86400),
  }),
  bg: obj({
    mode: oneOf(BG_MODES, 'random'),
    shader: oneOf(SHADER_IDS, 'aurora'),
    intensity: num(0.6, 1),
    pool: enumList(SHADER_IDS),
  }),
} satisfies { [K in keyof Settings]: Rule<Settings[K]> };

/** 把任意输入过一遍规则表：认识的字段校验，不认识的丢弃，缺的补默认 */
function fill(raw: unknown): Settings {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(Object.entries(SCHEMA).map(([k, rule]) => [k, (rule as Rule<unknown>)(r[k])])) as unknown as Settings;
}

/** 默认设置 = 规则表对空输入的结果 */
export const DEFAULTS: Settings = fill({});

/** 整份替换设置（导入用） */
export function replaceSettings(next: Settings): Promise<void> {
  return chrome.storage.local.set({ [SETTINGS_KEY]: fill(next) });
}

export const SETTINGS_KEY = 'margin:settings';
export const BG_IMAGE_KEY = 'margin:bg-image';

export async function loadSettings(): Promise<Settings> {
  return fill((await chrome.storage.local.get(SETTINGS_KEY))[SETTINGS_KEY]);
}

export function redesignEnabled(s: Settings, page?: RedesignPage): boolean {
  return s.enabled && (page === 'home' || s.watch) && (!page || !s.pageOff.includes(page));
}

/** 主题设置解析成实际使用的主题；「跟随系统」时看系统是否深色 */
export function resolveTheme(theme: Theme, prefersDark: boolean): 'light' | 'dark' {
  return theme === 'auto' ? (prefersDark ? 'dark' : 'light') : theme;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = fill({ ...(await loadSettings()), ...patch });
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

export function onSettingsChange(cb: (s: Settings, prev: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[SETTINGS_KEY]) return;
    cb(fill(changes[SETTINGS_KEY].newValue), fill(changes[SETTINGS_KEY].oldValue));
  });
}

/**
 * 校验导入的设置：整体不是对象时返回 null，否则逐字段校验（和 loadSettings 用同一张规则表）。
 */
export function sanitizeSettings(raw: unknown): Settings | null {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? fill(raw) : null;
}
