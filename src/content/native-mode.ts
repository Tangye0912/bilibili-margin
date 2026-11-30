/**
 * 「本次回到 B 站原版」的会话标记（sessionStorage，关标签页即失效）。
 * '1' = 用户手动切回（main.ts 据此在左下角留「回到映间」按钮）；'err' = 页面模块挂载失败后自动回退。
 * MAIN 世界脚本（autoplay-ext.ts / public/cdn.js）无法 import，只能内联字符串。
 */
export const OFF_KEY = 'margin:off';
export type OffReason = '1' | 'err';

/** 本次会话是否已切回原版 */
export function offBySession(): boolean {
  try { return !!sessionStorage.getItem(OFF_KEY); } catch { return false; }
}

/** 记下切回原版的原因 */
export function markOff(reason: OffReason): void {
  try { sessionStorage.setItem(OFF_KEY, reason); } catch { /* 隐私模式 */ }
}

/** 读出并清除标记；下次刷新重新判断 */
export function takeOffReason(): OffReason | null {
  try {
    const v = sessionStorage.getItem(OFF_KEY);
    sessionStorage.removeItem(OFF_KEY);
    return v === '1' || v === 'err' ? v : null;
  } catch { return null; }
}

/** 用户主动切回原版：记下标记并刷新，让原版脚本完整加载 */
export function returnToNative(): void {
  markOff('1');
  location.reload();
}
