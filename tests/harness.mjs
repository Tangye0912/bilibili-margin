/**
 * 冒烟测试的公共启动器：把「起一个加载了 dist/ 的 Chromium、装上离线 B 站、拿到 service worker、能改设置」
 * 这段每个测试都抄一遍的引导收口到这里。断言 / 截图 / 报告仍由各测试自己决定。
 *
 *   const { ctx, worker, seed, close } = await launchExtension({ name: 'feed-faces', viewport: { width: 1440, height: 1000 }, override: (url) => … });
 *   try { … } finally { await close(); }
 *
 * 环境变量：SMOKE_EXT（扩展目录，默认 dist）、SMOKE_OUT（截图 / 报告目录）、CHROMIUM_PATH（用指定浏览器而非 playwright 自带 chromium）。
 */
import { chromium } from 'playwright';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { installMocks } from './mocks.mjs';

/** 扩展目录（CI 构建产物） */
export const extDir = () => resolve(process.env.SMOKE_EXT || 'dist');

/** 截图 / 报告输出目录：SMOKE_OUT 优先，否则用测试自己给的默认位置 */
export function outDir(fallback) {
  const out = resolve(process.env.SMOKE_OUT || fallback);
  mkdirSync(out, { recursive: true });
  return out;
}

/** 后台 service worker（扩展的 background.js）； sometimes already there, otherwise wait for it */
export const workerOf = (ctx) => ctx.serviceWorkers()[0] ?? ctx.waitForEvent('serviceworker');

/** 宽松版：10 秒内没等到返回 null（主冒烟测试把"没有 worker"记成一条失败而不是直接抛） */
export const optionalWorkerOf = async (ctx) => ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 10_000 }).catch(() => null);

/** 在 worker 里把 patch 合并进当前设置（读-改-写） */
export const seeder = (worker) => (patch) => worker.evaluate(async (patch) => {
  const saved = (await chrome.storage.local.get('margin:settings'))['margin:settings'];
  await chrome.storage.local.set({ 'margin:settings': { ...saved, ...patch } });
}, patch);

/**
 * 启动加载了扩展的持久化 Chromium 上下文，并装上离线 B 站路由。
 * - override：传给 installMocks 的自定义接口规则 `(url) => body | null`
 * - mocks：完全自定义路由安装 `(ctx) => Promise`（例如要先 addInitScript 的测试）
 * - args：额外的 Chromium 启动参数
 * - deviceScaleFactor / colorScheme：Playwright 上下文选项，高 DPI / 主题测试用
 * - executablePath：指定浏览器可执行文件（默认：CHROMIUM_PATH，否则 playwright 自带 chromium）
 * - optionalWorker：true 时拿不到 service worker 返回 null 而不是抛错
 * - profile：复用已有 profile 目录（测试"浏览器重启后仍保留"的场景）；传入时 close() 不会删除它，
 *   由调用方负责清理。返回值里的 profile 是本次实际使用的目录。
 * 返回 { ctx, worker, seed, close, profile }；close() 关闭上下文并删除临时 profile。
 */
export async function launchExtension({ name = 'smoke', viewport = { width: 1440, height: 1000 }, locale, args = [], deviceScaleFactor, colorScheme, executablePath, optionalWorker = false, profile: givenProfile, override, mocks } = {}) {
  const ext = extDir();
  const profile = givenProfile ?? mkdtempSync(join(tmpdir(), `margin-${name}-`));
  const exe = executablePath ?? process.env.CHROMIUM_PATH;
  const ctx = await chromium.launchPersistentContext(profile, {
    ...(exe ? { executablePath: exe } : { channel: 'chromium' }),
    headless: true, viewport, ...(locale ? { locale } : {}), ...(deviceScaleFactor ? { deviceScaleFactor } : {}), ...(colorScheme ? { colorScheme } : {}),
    args: [...args, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const close = async () => {
    await ctx.close();
    if (givenProfile) return;
    // Windows 上 Chromium 退出后文件锁可能晚一点释放：重试几次，仍失败就留着（临时目录，不值得让测试变红）
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10 }); } catch { /* best effort */ }
  };
  try {
    await (mocks ? mocks(ctx) : installMocks(ctx, override));
    const worker = await (optionalWorker ? optionalWorkerOf(ctx) : workerOf(ctx));
    return { ctx, worker, seed: worker ? seeder(worker) : undefined, close, profile };
  } catch (e) { await close(); throw e; }
}
