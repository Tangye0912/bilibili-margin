import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { analyze, cyclesOf, layerOf } from '../../scripts/check-architecture.mjs';

let dir: string | null = null;
const write = (rel: string, code: string) => {
  const d = dir!;
  mkdirSync(join(d, rel, '..'), { recursive: true });
  writeFileSync(join(d, rel), code);
};
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = null; });
const fresh = (): string => { dir = mkdtempSync(join(tmpdir(), 'margin-arch-')); return dir; };

describe('layerOf', () => {
  it('content 下一级子目录独立成层，其余归 kernel', () => {
    expect(layerOf('src/shared/settings.ts')).toBe('shared');
    expect(layerOf('src/content/ui/app.ts')).toBe('content/ui');
    expect(layerOf('src/content/api/http.ts')).toBe('content/api');
    expect(layerOf('src/content/pages/home.ts')).toBe('content/pages');
    expect(layerOf('src/content/main.ts')).toBe('content/core');
    expect(layerOf('src/content/ui/intro/engine.ts')).toBe('content/ui');
    expect(layerOf('src/content/dom.ts')).toBe('content/core');
  });
});

describe('cyclesOf', () => {
  it('只报告长度大于 1 的强连通分量', () => {
    const g = new Map([['a', new Set(['b'])], ['b', new Set(['a', 'c'])], ['c', new Set()]]);
    expect(cyclesOf(g)).toEqual([['a', 'b']]);
  });
});

describe('analyze：对真实 src/ 的检查必须通过', () => {
  it('src 没有分层违规、循环依赖和页面清单漂移', () => {
    const { violations } = analyze('src');
    expect(violations).toEqual([]);
  });
});

describe('analyze：违规 fixture 必须被报出来', () => {
  it('shared → content、kernel → ui、bg → ui、type-only 循环、页面模块被静态引用、Pages 键漂移', () => {
    const d = fresh();
    write('src/shared/a.ts', "import { x } from '../content/api/b'; export const y = x;\n");
    write('src/content/api/b.ts', 'export const x = 1;\n');
    write('src/content/bg/l.ts', "import { h } from '../ui/dom';\n");
    write('src/content/ui/dom.ts', "import type { L } from '../bg/l'; export const h = 1; export type L = typeof h;\n");
    write('src/content/pages/home.ts', 'export const home = 1;\n');
    write('src/content/pages/extra.ts', 'export const extra = 1;\n');
    write('src/content/main.ts', "type Pages = { home: typeof import('./pages/home') };\nconst load = (n: keyof Pages) => import(/* @vite-ignore */ n);\n");
    write('src/content/other.ts', "import { home } from './pages/home';\n");
    write('src/content/reexport.ts', "export { type H } from './pages/home';\n");
    const { violations } = analyze(join(d, 'src'));
    const tags = violations.map((v) => v.slice(0, v.indexOf(']') + 1)).sort();
    // reexport.ts 对 pages/home 只有 `export { type }`，不算静态依赖
    expect(tags).toEqual(['[cycle]', '[layer]', '[layer]', '[pages-static]', '[pages]']);
    expect(violations.some((v) => v.includes('shared → content/api'))).toBe(true);
    expect(violations.some((v) => v.includes('content/bg → content/ui'))).toBe(true);
    expect(violations.some((v) => v.includes('main.ts Pages 类型没声明: extra'))).toBe(true);
  });

  it('kernel（content/core）不能依赖 ui/', () => {
    const d = fresh();
    write('src/content/ui/a.ts', 'export const a = 1;\n');
    write('src/content/k.ts', "import { a } from './ui/a'; export const k = a;\n");
    expect(analyze(join(d, 'src')).violations).toEqual(['[layer] content/core → content/ui: src/content/k.ts -> src/content/ui/a.ts']);
  });

  it('typeof import() 与动态 import() 页面模块是允许的', () => {
    const d = fresh();
    write('src/content/pages/home.ts', 'export const home = 1;\n');
    write('src/content/main.ts', "type Pages = { home: typeof import('./pages/home') };\nexport const load = () => import('./pages/home');\n");
    expect(analyze(join(d, 'src')).violations).toEqual([]);
  });

  it('冒烟测试不得手写 launchPersistentContext（harness 是唯一启动器；harness / mocks / firefox fixture 除外）', () => {
    const d = fresh();
    write('src/content/a.ts', 'export const a = 1;\n');
    write('tests/harness.mjs', 'chromium.launchPersistentContext();\n');
    write('tests/mocks.mjs', 'x\n');
    write('tests/firefox-interop.mjs', 'chromium.launchPersistentContext();\n');
    write('tests/good.mjs', "import { launchExtension } from './harness.mjs';\n");
    expect(analyze(join(d, 'src')).violations).toEqual([]);
    write('tests/bad.mjs', 'chromium.launchPersistentContext();\n');
    expect(analyze(join(d, 'src')).violations).toEqual(['[test-harness] tests/bad.mjs 手写了 launchPersistentContext，请改用 tests/harness.mjs 的 launchExtension()']);
  });
});
