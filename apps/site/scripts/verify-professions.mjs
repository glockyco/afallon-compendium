import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { siteOnly } from './site-only.mjs';

const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader', siteOnly(origin)] });
const gathering = new Set(['mining', 'herbalism', 'fishing']);
const panels = {
  mining: 'Ore Vein', herbalism: 'Mushroom', fishing: 'Fishing Spot',
  metallurgy: 'Furnace', smithing: 'Smithing', cooking: 'Cooking', alchemy: 'Alchemy',
};

try {
  const failures = [];
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', e => failures.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && !r.headers()['cf-speculation-refused']) failures.push(r.status() + ' ' + r.url());
  });
  const guide = page.locator('#getting-started');
  for (const [skill, panel] of Object.entries(panels)) {
    await page.goto(new URL('/skills/' + skill + '/#getting-started', origin).href, { waitUntil: 'networkidle' });
    const photos = guide.locator('a.preview[aria-haspopup=dialog]');
    assert.equal(await photos.count(), ['fishing', 'herbalism'].includes(skill) ? 1 : 2);
    const pin = guide.locator('a.marker');
    const exact = guide.locator('a[href*="?selected="]:not(.marker)');
    assert.equal(await pin.getAttribute('href'), await exact.getAttribute('href'));
    assert.equal(await guide.locator('a[href*="node-place="]').count(), gathering.has(skill) ? 1 : 0);
    assert.doesNotMatch(await guide.locator('li').nth(1).innerText(), /recipe/i);
    if (gathering.has(skill)) assert.match(await guide.innerText(), /Take All/);
    for (const width of [1440, 1024, 1023, 768, 640, 600, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await guide.evaluate(async el => {
        await document.fonts.ready;
        el.scrollIntoView();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const issues = await guide.evaluate(el => {
        const errors = [];
        const rect = node => node.getBoundingClientRect();
        const photo = rect(el.querySelector('.visuals img'));
        const map = rect(el.querySelector('.overview svg'));
        if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal overflow');
        if (Math.abs(photo.width - map.width) > 1 || Math.abs(photo.height - map.height) > 1) errors.push('unequal pair');
        if (photo.right <= map.left && Math.abs(photo.bottom - map.bottom) > 1) errors.push('pair misaligned');
        const pins = [...el.querySelectorAll('.marker')].map(rect);
        for (const p of pins) {
          if (p.left < map.left || p.right > map.right || p.top < map.top || p.bottom > map.bottom) errors.push('clipped marker');
          if (pins.some(q => q !== p && p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top)) errors.push('overlap');
        }
        const table = document.querySelector('#gathering-nodes table');
        if (table) {
          const headers = [...table.querySelectorAll('th')].map(rect);
          const cells = [...table.querySelectorAll('tbody tr:first-child td')].map(rect);
          for (const i of [1, 2]) {
            if (Math.abs(headers[i].right - cells[i].right) > 1) errors.push('numeric column ' + i);
          }
        }
        return errors;
      });
      assert.deepEqual(issues, [], skill + ' at ' + width + ' px: ' + issues.join(', '));
      if (![1440, 390, 320].includes(width)) continue;
      if (captures) await guide.screenshot({ path: captures + '/' + skill + width + '.png' });
      for (const img of await photos.all()) {
        await img.scrollIntoViewIfNeeded();
        await img.locator('img').evaluate(i => i.decode());
        await img.click();
        await page.locator('dialog[open] img').evaluate(i => i.decode());
        await page.getByRole('button', { name: 'Close image', exact: true }).click();
        assert(await img.evaluate(a => document.activeElement === a));
      }
    }
    console.log('Checked layout and images for', skill);
    await exact.click();
    await page.locator('canvas.ready').waitFor({ timeout: 60000 });
    await page.locator('.selection-panel.open h2').waitFor();
    await page.getByText(panel, { exact: true }).filter({ visible: true }).first().waitFor();
    await page.goBack();
    await guide.waitFor();
    assert.equal(new URL(page.url()).hash, '#getting-started');
    console.log('Passed', skill);
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
