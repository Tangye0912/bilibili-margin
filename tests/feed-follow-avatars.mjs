import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchExtension, outDir } from './harness.mjs';
const out = outDir('tests/artifacts/feed-follow-avatars');
const { ctx, seed, close } = await launchExtension({ name: 'feed-faces' });
const results = [], errors = [];
try {
  await seed({ intro: false, theme: 'dark', feedLayout: 'classic', feedFollowList: true, bg: { mode: 'off' } });
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto('https://t.bilibili.com/');
  const follows = page.locator('#margin-root .fd-follows');
  const rows = follows.locator('button[title]'); await rows.first().waitFor();
  for (const theme of ['dark', 'light']) {
    await seed({ theme });
    for (const width of [1440, 2560]) {
      await page.setViewportSize({ width, height: 1000 });
      const geometry = await rows.evaluateAll(rows => rows.map(row => {
        const img = row.querySelector('img'), clip = img.parentElement;
        const image = img.getBoundingClientRect(), frame = clip.getBoundingClientRect();
        return { image: [image.x, image.y, image.width, image.height], frame: [frame.x, frame.y, frame.width, frame.height], direction: getComputedStyle(row).flexDirection };
      }));
      results.push({ theme, width, geometry });
      await follows.screenshot({ path: join(out, `${theme}-${width}.png`) });
      assert(geometry.length > 0);
      for (const face of geometry) {
        assert.equal(face.direction, 'row', 'follow rows inherit the avatar-strip column layout');
        assert(Math.abs(face.image[2] - face.frame[2]) < .5 && Math.abs(face.image[3] - face.frame[3]) < .5, 'avatar image is larger than its clipping frame');
        assert(Math.abs(face.image[0] - face.frame[0]) < .5 && Math.abs(face.image[1] - face.frame[1]) < .5);
      }
    }
  }
  const row = rows.first(); await row.click();
  assert(await page.locator('#margin-root .fd-list').isVisible(), 'follow selection must retain the dynamic list');
  await seed({ feedLayout: 'sidebar' });
  await page.locator('#margin-root .fd-left .fd-ups').waitFor();
  const sideFace = page.locator('#margin-root .fd-ups-row .fd-up-face img').first(); await sideFace.waitFor();
  assert.equal(Math.round((await sideFace.boundingBox()).width), 36);
  await seed({ feedLayout: 'classic' }); await follows.waitFor({ state: 'visible' });
  assert.equal(Math.round((await rows.first().locator('img').boundingBox()).width), 26);
  assert.deepEqual(errors, []);
} finally { writeFileSync(join(out, 'results.json'), JSON.stringify({ results, errors }, null, 2)); await close(); }
console.log('PASS follow avatars fit their circular frames in both themes and layouts');
