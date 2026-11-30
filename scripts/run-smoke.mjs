/**
 * 本地一键跑完所有冒烟测试（CI 的分 job 配置见 .github/workflows/smoke.yml，这里不改变 CI）。
 *
 *   node scripts/run-smoke.mjs              # 顺序跑 tests/*.mjs（跳过 harness / mocks / Firefox fixture），输出汇总
 *   node scripts/run-smoke.mjs watch feed   # 只跑文件名含这些词的测试
 *   node scripts/run-smoke.mjs --list       # 只列出：哪些在 CI 里、哪些只在本地
 *
 * 每个测试在自己的子进程里跑（和 CI 一样），SMOKE_OUT 指到 tests/artifacts/run-all/<name>。
 * 需要 dist/ 已构建；Firefox 的两个 fixture 测试和 .cjs / .py 不在此列。
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const tests = readdirSync(join(ROOT, 'tests')).filter((f) => f.endsWith('.mjs') && !['harness.mjs', 'mocks.mjs', 'message-draft.mjs'].includes(f) && !f.startsWith('firefox-') && !f.startsWith('_')).sort();

/** CI（smoke.yml + package.json 的 test:* 脚本）引用到的测试文件 */
function ciTests() {
  const names = new Set();
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const workflow = readFileSync(join(ROOT, '.github/workflows/smoke.yml'), 'utf8');
  const collect = (text) => { for (const m of text.matchAll(/tests\/([\w.-]+\.mjs)/g)) names.add(m[1]); };
  collect(workflow);
  for (const cmd of Object.values(pkg.scripts)) if (cmd.includes('tests/')) collect(cmd);
  return names;
}

const args = process.argv.slice(2);
const filters = args.filter((a) => !a.startsWith('--'));
if (args.includes('--list')) {
  const ci = ciTests();
  const inCi = tests.filter((t) => ci.has(t)), local = tests.filter((t) => !ci.has(t));
  console.log(`CI 运行（${inCi.length}）：\n  ${inCi.join('\n  ')}`);
  console.log(`\n只在本地（${local.length}，见 docs/architecture/TASKS.md Q-4）：\n  ${local.join('\n  ')}`);
  process.exit(0);
}
if (!existsSync(join(ROOT, 'dist/manifest.json'))) { console.error('dist/ 不存在：先 npm run build'); process.exit(2); }

const selected = tests.filter((t) => !filters.length || filters.some((f) => t.includes(f)));
const rows = [];
const started = Date.now();
for (const name of selected) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join('tests', name)], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, SMOKE_OUT: join('tests', 'artifacts', 'run-all', name.replace(/\.mjs$/, '')) } });
  const sec = ((Date.now() - t0) / 1000).toFixed(0);
  rows.push({ name, ok: r.status === 0, sec });
  console.log(`\n>>> ${r.status === 0 ? 'PASS' : 'FAIL'} ${name} (${sec}s)\n`);
}
const failed = rows.filter((r) => !r.ok);
console.log(`\n==== ${rows.length - failed.length}/${rows.length} passed in ${((Date.now() - started) / 60000).toFixed(1)} min ====`);
for (const f of failed) console.log(`FAIL ${f.name} (${f.sec}s)`);
process.exitCode = failed.length ? 1 : 0;
