import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { chromium } from 'playwright-core';

const server = await createServer({
  configFile: false,
  root: join(import.meta.dirname, 'fixtures'),
  cacheDir: join(import.meta.dirname, '../node_modules/.vite/fixtures'),
  plugins: [svelte({ configFile: false })],
  server: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.argv[2] });
  for (const width of [320, 1280]) {
    const touch = width === 320;
    const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: touch });
    page.setDefaultTimeout(10000);
    page.on('pageerror', console.error);
    await page.goto(server.resolvedUrls.local[0]);
    const activate = async el => touch ? el.tap() : el.press('Enter');
    const raise = page.getByRole('button', { name: /^Raise/ }).first();
    await raise.waitFor();
    await page.evaluate(() => { document.documentElement.style.fontSize = '125%'; });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await activate(raise);
    assert.equal(await page.locator('#character').inputValue(), '2');
    assert.equal(await page.locator('#creature').inputValue(), '10');
    const preview = page.getByRole('link', { name: 'Enlarge Camp furnace' });
    await activate(preview);
    const dialog = page.getByRole('dialog');
    await dialog.locator('img').evaluate(image => image.decode());
    await activate(dialog.getByRole('button', { name: 'Zoom in' }));
    await dialog.getByRole('button', { name: 'Fit image' }).waitFor();
    if (touch) await dialog.getByRole('button', { name: 'Close image' }).tap();
    else await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(await preview.evaluate(el => document.activeElement === el));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
    await page.reload();
    assert.equal(await page.locator('#character').inputValue(), '1');
    await page.close();
    console.log('Passed at', width);
  }
} finally {
  await browser?.close();
  await server.close();
}
