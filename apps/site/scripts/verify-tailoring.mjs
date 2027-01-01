// Run against the dev server or a deployed build, with a local Chromium executable.
// bun scripts/verify-tailoring.mjs http://127.0.0.1:5173 /path/to/chromium [screenshot-directory]
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { browserArguments } from './browser-arguments.mjs';

const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: browserArguments(origin) });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() < 400) return;
    // Cloudflare can decline its own speculative requests for Worker routes.
    // Always check the actual navigation and subresources, even for the same URL.
    const request = response.request();
    if (response.status() === 503 && request.headers()['sec-purpose'] === 'prefetch'
        && response.headers()['cf-speculation-refused']) return;
    errors.push([response.status(), request.resourceType(), response.url()]);
  });
  const guide = page.locator('#getting-started');
  const recipes = page.locator('#recipes');
  await page.goto(new URL('/skills/tailoring/', origin).href, { waitUntil: 'networkidle' });
  await page.locator('a[href="#getting-started"]').first().click();
  await page.waitForURL('**/#getting-started');

  for (const width of [1340, 1024, 1023, 768, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await guide.evaluate(el => el.scrollIntoView());
    const geometry = await page.evaluate(() => {
      const area = document.querySelector('#getting-started');
      const map = area.querySelector('.overview').getBoundingClientRect();
      const pins = [...area.querySelectorAll('.marker')].map(a => a.getBoundingClientRect());
      const spacing = selector => parseFloat(getComputedStyle(area.querySelector(selector)).rowGap);
      const box = el => el.getBoundingClientRect();
      const steps = [...area.querySelectorAll('ol > li')];
      const stepGaps = steps.slice(1).map((el, i) => box(el.firstElementChild).top - box(steps[i].lastElementChild).bottom);
      const gap = document.querySelector('#recipes').getBoundingClientRect().top - area.getBoundingClientRect().bottom;
      return {
        caption: spacing('figure'), block: spacing('ol > li'), group: spacing('ol'), stepGaps,
        beforeRule: parseFloat(getComputedStyle(area.querySelector('ol')).paddingBottom),
        gap, expected: parseFloat(getComputedStyle(area.parentElement).rowGap),
        overflow: document.documentElement.scrollWidth - innerWidth,
        clipped: pins.some(p => p.left < map.left || p.right > map.right || p.top < map.top),
        overlap: pins[0].left < pins[1].right && pins[0].bottom > pins[1].top,
      };
    });
    console.log(width, JSON.stringify(geometry));
    assert.equal(geometry.overflow, 0);
    assert.ok(geometry.caption > 0 && geometry.caption < geometry.block && geometry.block < geometry.group);
    assert.ok(geometry.group < geometry.expected);
    assert.ok(geometry.stepGaps.every(gap => Math.abs(gap - geometry.group) < 1));
    assert.ok(Math.abs(geometry.gap - geometry.expected) < 1);
    assert.ok(Math.abs(geometry.beforeRule - geometry.gap) < 1);
    assert.ok(!geometry.clipped && !geometry.overlap);
    assert.equal(await recipes.locator('a[href*="/items/bolt-of-linen/"]').count(), 1);
    const previews = guide.locator('a[aria-haspopup="dialog"]');
    assert.equal(await previews.count(), 3);
    for (const preview of await previews.all()) {
      await preview.scrollIntoViewIfNeeded();
      await preview.locator('img').evaluate(img => img.decode());
      await preview.focus();
      const scroll = await page.evaluate(() => scrollY);
      await page.keyboard.press('Enter');
      const dialog = page.locator('dialog[open]');
      await dialog.waitFor({ timeout: 3000 });
      await dialog.locator('img').evaluate(img => img.decode());
      if (captures && (width === 390 || width === 1340)) await page.screenshot({path: captures + '/zoom' + width + '.png'});
      const zoom = dialog.getByRole('button', { name: 'Zoom in' });
      await zoom.click();
      assert.ok(await dialog.locator('.viewport').evaluate(el => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight));
      await dialog.getByRole('button', { name: 'Fit image' }).click();
      await page.keyboard.press('Escape');
      await dialog.waitFor({state: 'hidden'});
      assert.ok(await preview.evaluate(el => el === document.activeElement));
      assert.ok(Math.abs(scroll - await page.evaluate(() => scrollY)) < 2);
    }
    if (captures) {
      await page.evaluate(() => document.activeElement?.blur());
      await recipes.evaluate(el => scrollBy(0, el.getBoundingClientRect().top - 475));
      await page.screenshot({ path: captures + '/transition' + width + '.png' });
      await guide.evaluate(el => el.scrollIntoView());
      await page.screenshot({path: captures + '/start' + width + '.png'});
      await page.evaluate(() => scrollTo(0,0));
      await page.screenshot({path: captures + '/head' + width + '.png'});
    }
  }
  await page.locator('a[href="#recipes"]').first().click();
  await page.waitForURL('**/#recipes');
  await guide.locator('a[href*="/plan/?item=bolt-of-linen"]').click();
  await page.waitForURL('**/plan/?item=bolt-of-linen&quantity=45');
  await page.getByText('Get 90', { exact: true }).waitFor();
  assert.equal(await page.getByRole('combobox', { name: 'Product', exact: true }).inputValue(), 'bolt-of-linen');

  await page.getByLabel('Quantity').fill('39');
  await page.getByText('Get 78', { exact: true }).waitFor();
  for (const route of ['/crafting-stations/tailoring/', '/mechanics/crafting-and-gathering/']) {
    await page.goto(new URL(route, origin).href, { waitUntil: 'networkidle' });
    await page.locator('a[href$="/skills/tailoring/#getting-started"]').click();
    await guide.waitFor();
    assert.equal(await guide.locator('li h3').count(), 4);
  }
  for (const [skill, section] of [['cooking', '#recipes'], ['mining', '#gathering-nodes']]) {
    await page.goto(new URL('/skills/' + skill + '/', origin).href, { waitUntil: 'networkidle' });
    assert.equal(await guide.count(), 1);
    assert.equal(await guide.locator('li h3').count(), 3);
    assert.equal(await page.locator(section).count(), 1);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
