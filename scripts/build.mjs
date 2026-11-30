import { build } from 'vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { transformRadii } from './radius.mjs';

// 圆角强度（v0.50，设置 → 布局与细节 → 圆角）：把 CSS 里所有 px / em 圆角改成乘 --margin-rk（html 上设置，默认 1）。
// 普通圆角使用浏览器原生 squircle；圆形和胶囊保留 round。不支持新属性的浏览器沿用 border-radius。
const radiusPlugin = {
  name: 'margin-radius',
  enforce: 'post',
  transform(code, id) {
    if (!/\.(css|ts)(\?|$)/.test(id) || !code.includes('radius')) return null;
    const out = transformRadii(code);
    return out === code ? null : { code: out, map: null };
  },
};

const manifest = JSON.parse(await readFile('public/manifest.json', 'utf8'));
const changelog = await readFile('CHANGELOG.md', 'utf8');
const sections = changelog.split(/^## /m);
const currentNotes = sections.find(s => s.startsWith(`[v${manifest.version_name}]`)) ?? sections.find(s => s.startsWith('未发布'));
const groups = (currentNotes ?? '').split(/^### /m).slice(1).map(section => {
  const [heading, ...lines] = section.split(/\r?\n/);
  return { title: heading.trim(), items: lines.filter(line => line.startsWith('- ')).map(line => line.slice(2).trim()) };
}).filter(group => group.items.length);
if (!groups.length) throw new Error('Missing categorized release notes for ' + manifest.version_name);
const define = { __MARGIN_RELEASE_NOTES__: JSON.stringify(groups) };

const minify = !process.env.NOMIN;
const plugins = [wgslVitePlugin({ minify: { whitespace: true } }), radiusPlugin];
/** 所有 bundle 共用的构建选项；每个入口单独一次 build，所以它们之间不共享 chunk */
const base = (target = 'chrome110') => ({
  configFile: false, define,
  publicDir: false,
  logLevel: 'warn',
  plugins,
  build: { outDir: 'dist', emptyOutDir: false, target, minify },
});

// 经典脚本（IIFE）：内容脚本入口、弹窗、后台 service worker
const entries = [
  { name: 'content', entry: 'src/content/main.ts' },
  { name: 'popup', entry: 'src/popup/popup.ts' },
  { name: 'background', entry: 'src/background/sw.ts' },
  { name: 'autoplayExt', entry: 'src/content/autoplay-ext.ts' },
];
// 按路由动态 import 的页面模块（ES，共享代码自动拆成 pages/chunk-*.js）。
// 清单以 src/content/pages/ 目录为权威（ADR-0003），与 main.ts 的 Pages 类型由 check-architecture.mjs 校验一致。
const PAGES = (await readdir('src/content/pages')).filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, '')).sort();

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });

for (const { name, entry } of entries) {
  const opts = base();
  await build({ ...opts, build: { ...opts.build, lib: { entry, name: `margin_${name}`, formats: ['iife'], fileName: () => `${name}.js` } } });
}

{
  const opts = base();
  await build({
    ...opts,
    build: {
      ...opts.build,
      lib: {
        entry: Object.fromEntries(PAGES.map((p) => [p, `src/content/pages/${p}.ts`])),
        formats: ['es'],
        fileName: (_f, name) => `pages/${name}.js`,
      },
      rolldownOptions: { output: { minify, chunkFileNames: 'pages/chunk-[hash].js' } },
    },
  });
}

// 流光（WebGPU / vgpu，约 200KB）单独打包，只有用户选到这款背景时才由内容脚本动态 import
{
  const opts = base('chrome113');
  await build({
    ...opts,
    build: { ...opts.build, lib: { entry: 'src/content/bg/flux/index.ts', formats: ['es'], fileName: () => 'flux.js' }, rolldownOptions: { output: { minify } } },
  });
}

await cp('public', 'dist', { recursive: true });
const popup = await readFile('dist/popup.html', 'utf8');
await writeFile('dist/popup.html', popup.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
  (_match, open, css, close) => open + transformRadii(css) + close));
console.log('built → dist/');
