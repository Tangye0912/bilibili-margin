/**
 * 映间挂到页面上的 DOM id（唯一来源）。CSS 选择器里的字面量保留（样式表无法 import），
 * 其他 TS 文件不要手写这些字符串。
 */
export const ID = {
  /** 首页 / 接管页的 Shadow DOM 宿主 */
  root: 'margin-root',
  /** 播放页顶栏宿主 */
  watchTop: 'margin-watch-top',
  /** 播放页背景层宿主 */
  bg: 'margin-bg',
  /** 详情页右侧栏宿主 */
  aside: 'margin-aside',
  /** 文档级全局样式 <style> */
  globalCss: 'margin-global-css',
  /** 换肤页样式 <style> */
  watchCss: 'margin-watch-css',
  /** document_start 时藏起原版页面的 <style> */
  hide: 'margin-hide',
  /** 切回原版后左下角的「回到映间」按钮 */
  back: 'margin-back',
} as const;

/** 映间自己挂的节点：原生页面过滤、脚本拦截等一律跳过这些子树 */
export const MOUNTED_SELECTOR = `#${ID.root}, #${ID.watchTop}, #${ID.bg}, #${ID.aside}`;

/** 需要 Shadow DOM 键盘守卫的宿主 id */
export const KEYBOARD_HOSTS = [ID.root, ID.watchTop] as const;
