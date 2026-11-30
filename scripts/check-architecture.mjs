/**
 * 架构约束检查（ADR-0001）：分层依赖方向、import 循环、页面模块清单。
 *
 *   node scripts/check-architecture.mjs            # 检查 src/，有违规时退出码 1
 *
 * 规则正文见 docs/architecture/README.md §2.1；新增例外必须先写 ADR，再登记到 ALLOWED。
 * 用 TypeScript 编译器 API 解析 import（含 `import type` 与 `typeof import()`），不依赖文件命名约定。
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/** 已批准的例外（ADR 编号 : 说明）。空 = 没有例外。 */
export const ALLOWED = new Map([
  // 'src/shared/app-feed.ts -> src/content/api/md5.ts': 'ADR-0000: …',
]);

/** 分层：返回文件所属层；`content/` 下只有列出的子目录独立成层，其余（kernel + 入口）归 content/core */
export function layerOf(file) {
  const parts = file.replace(/\\/g, '/').replace(/^src\//, '').split('/');
  const top = parts[0];
  if (top !== 'content') return top;
  const sub = parts[1];
  return sub && sub.includes('.') === false && ['ui', 'api', 'bg', 'footprint', 'pages', 'styles'].includes(sub) ? `content/${sub}` : 'content/core';
}

/** 依赖方向规则：[来源层, 不允许指向的目标层正则]。kernel（content/core）在所有 content 子层之下，可以被任何 content 层引用 */
const FORBIDDEN = [
  ['shared', /^content|background|popup$/],
  ['background', /^content|popup$/],
  ['popup', /^content|background$/],
  ['content/core', /^content\/ui$/],
  ['content/api', /^content\/ui$/],
  ['content/bg', /^content\/ui$/],
  ['content/footprint', /^content\/ui$/],
];

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.ts$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
};

/** 把相对说明符解析成 rootDir 父目录下的仓库路径；只认 TS 源文件（css / wgsl / 图片等资源不算依赖）；解析不到返回 null */
function resolveSpecifier(fromFile, spec, base) {
  if (!spec.startsWith('.')) return null;
  const target = resolve(dirname(fromFile), spec.replace(/\?.*$/, '').replace(/\.js$/, ''));
  for (const c of [target, `${target}.ts`, `${target}.tsx`, join(target, 'index.ts')]) {
    if (/\.(ts|tsx)$/.test(c) && existsSync(c) && statSync(c).isFile()) return relative(base, c).replace(/\\/g, '/');
  }
  return null;
}

/** Tarjan SCC：返回所有 size > 1 的强连通分量 */
export function cyclesOf(graph) {
  let index = 0;
  const stack = [], onStack = new Set(), idx = new Map(), low = new Map(), out = [];
  const strong = (v) => {
    idx.set(v, index); low.set(v, index); index++; stack.push(v); onStack.add(v);
    for (const w of graph.get(v) ?? []) {
      if (!idx.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (onStack.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = []; let w;
      do { w = stack.pop(); onStack.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1) out.push(comp.sort());
    }
  };
  for (const v of graph.keys()) if (!idx.has(v)) strong(v);
  return out;
}

/** main.ts 里 `type Pages = { home: typeof import('./pages/home') … }` 的键（每行一个或写成一行都认） */
function pageKeysOf(source) {
  const out = [];
  const re = /(?:^\s*|[{,;]\s*)(?:'([^']+)'|([A-Za-z_$][\w$-]*))\s*:\s*typeof import\(\s*'\.\/pages\/([^']+)'\s*\)/gm;
  let m;
  while ((m = re.exec(source))) out.push(m[1] ?? m[2]);
  return out;
}

/**
 * 解析一个文件引用的模块说明符。
 * all：所有引用（含 `import type`、`typeof import()`、动态 `import()`），用于分层与循环规则；
 * staticValue：会在运行时形成静态依赖的 import（会被打包进调用方的模块图），用于 L5。
 */
function moduleReferences(absFile) {
  const source = ts.createSourceFile(absFile, readFileSync(absFile, 'utf8'), ts.ScriptTarget.Latest, true);
  const all = new Set(), staticValue = new Set();
  const text = (node) => (node && ts.isStringLiteralLike(node) ? node.text : null);
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const spec = text(node.moduleSpecifier); if (spec) all.add(spec);
      const clause = node.importClause;
      const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [];
      const typeOnly = clause?.isTypeOnly || (!!clause && !clause.name && named.length > 0 && named.every((e) => e.isTypeOnly));
      if (spec && !typeOnly) staticValue.add(spec);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const spec = text(node.moduleSpecifier); if (spec) all.add(spec);
      const named = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : [];
      const typeOnly = node.isTypeOnly || (named.length > 0 && named.every((e) => e.isTypeOnly));
      if (spec && !typeOnly) staticValue.add(spec);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      const spec = text(node.moduleReference.expression); if (spec) { all.add(spec); staticValue.add(spec); }
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const spec = text(node.argument.literal); if (spec) all.add(spec);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const spec = text(node.arguments[0]); if (spec) all.add(spec);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { all, staticValue };
}

/**
 * 分析 rootDir。返回 { files, graph: Map<file, Set<file>>, violations: string[] }。
 * 顺带检查 tests/：冒烟测试必须经 tests/harness.mjs 启动浏览器（T1），不得再手写 launchPersistentContext。
 */
export function analyze(rootDir) {
  const root = resolve(rootDir);
  // 路径相对于 rootDir 的父目录表示（真实检查时是仓库根），这样 layerOf 看到的永远是 src/…
  const base = dirname(root);
  const rel = (f) => relative(base, f).replace(/\\/g, '/');
  const files = walk(root).map(rel);
  const graph = new Map(files.map((f) => [f, new Set()]));
  const staticGraph = new Map(files.map((f) => [f, new Set()]));
  const violations = [];

  // T1：测试启动器唯一
  const testsDir = join(base, 'tests');
  if (existsSync(testsDir)) {
    for (const name of readdirSync(testsDir)) {
      if (!name.endsWith('.mjs') || name === 'harness.mjs' || name === 'mocks.mjs' || name.startsWith('firefox-')) continue;
      if (readFileSync(join(testsDir, name), 'utf8').includes('launchPersistentContext(')) violations.push(`[test-harness] tests/${name} 手写了 launchPersistentContext，请改用 tests/harness.mjs 的 launchExtension()`);
    }
  }

  for (const abs of walk(root)) {
    const file = rel(abs);
    const refs = moduleReferences(abs);
    for (const spec of refs.all) { const t = resolveSpecifier(abs, spec, base); if (t) graph.get(file).add(t); }
    for (const spec of refs.staticValue) { const t = resolveSpecifier(abs, spec, base); if (t) staticGraph.get(file).add(t); }
  }

  // 分层方向（含 type-only：类型放错层同样是耦合）
  for (const [from, targets] of graph) {
    const lf = layerOf(from);
    for (const to of targets) {
      const lt = layerOf(to);
      const hit = FORBIDDEN.find(([layer, re]) => layer === lf && re.test(lt));
      if (!hit) continue;
      const key = `${from} -> ${to}`;
      if (ALLOWED.has(key)) continue;
      violations.push(`[layer] ${lf} → ${lt}: ${key}`);
    }
  }

  // L5：页面模块只能被懒加载（动态 import / typeof import），任何文件都不能对它形成静态依赖
  for (const [from, targets] of staticGraph) {
    for (const to of targets) {
      if (layerOf(to) === 'content/pages') {
        const key = `${from} -> ${to}`;
        if (!ALLOWED.has(key)) violations.push(`[pages-static] 页面模块被静态引用: ${key}`);
      }
    }
  }

  // C1：循环
  for (const comp of cyclesOf(graph)) violations.push(`[cycle] ${comp.join(' <-> ')}`);

  // P1：页面清单三处一致（目录 ↔ main.ts Pages 键）
  const pagesDir = join(root, 'content/pages');
  if (existsSync(pagesDir)) {
    const onDisk = readdirSync(pagesDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts')).map((f) => f.replace(/\.ts$/, '')).sort();
    const mainFile = files.find((f) => f === 'src/content/main.ts');
    const keys = mainFile ? pageKeysOf(readFileSync(resolve(base, mainFile), 'utf8')).sort() : [];
    const missingInType = onDisk.filter((p) => !keys.includes(p));
    const missingOnDisk = keys.filter((p) => !onDisk.includes(p));
    if (missingInType.length) violations.push(`[pages] 目录里有但 main.ts Pages 类型没声明: ${missingInType.join(', ')}`);
    if (missingOnDisk.length) violations.push(`[pages] main.ts Pages 类型声明了但目录里没有: ${missingOnDisk.join(', ')}`);
  }

  return { files, graph, violations };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { files, violations } = analyze('src');
  if (violations.length) {
    console.error(`架构检查失败（${files.length} 个文件，${violations.length} 处违规）：`);
    for (const v of violations) console.error('  ' + v);
    console.error('规则见 docs/architecture/README.md §2.1；新增例外先写 ADR 再登记到 scripts/check-architecture.mjs 的 ALLOWED。');
    process.exitCode = 1;
  } else {
    console.log(`架构检查通过（${files.length} 个文件）`);
  }
}
