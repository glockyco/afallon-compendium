import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
const failures = [];
try {
  for (const width of [390, 1440, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(45000);
    page.on('pageerror', e => failures.push(e.message));
    page.on('console', m => { if (/hydration_mismatch/.test(m.text())) failures.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) failures.push(r.status() + ' ' + r.url()); });
    async function capture(name) {
      if (captures) await page.screenshot({path: captures + '/' + name + width + '.png'});
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(name + ' overflow ' + width);
    }
    async function visit(path) {
      const response = await page.goto(origin + path, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200, path);
    }
    await visit('/start/');
    await capture('start');
    const check = page.getByRole('checkbox').first();
    await check.check();
    await page.reload({waitUntil:'networkidle'});
    assert(await check.isChecked());
    await visit('/plan/?item=linen-warding-hem&quantity=3');
    await capture('plan');
    const owned = page.getByLabel('Owned Bolt of Linen');
    await owned.fill('-1');
    await page.getByText('Use a whole number of 0 or more.').waitFor();
    await owned.fill('2');
    assert.match(await page.locator('main').innerText(), /Make 4/);
    await visit('/quests/a-bite-in-the-brew/');
    const nearby = page.getByText('Gather in Oakenvale');
    await nearby.scrollIntoViewIfNeeded();
    await capture('quest');
    const map = await nearby.getAttribute('href');
    await visit('/skills/fishing/#getting-started');
    await capture('fishing');
    await visit('/');
    const field = page.locator('#compendium-search');
    await field.fill('nonsensexyz');
    await page.getByText('browse beginner guides').waitFor();
    await field.press('Escape');
    await field.fill('fishing rod');
    await page.getByRole('option').first().getByText('Makeshift Angler').waitFor();
    await capture('search');
    await field.fill('fast travel');
    await page.locator('a[href$="/mechanics/travel/#finding-flights"]').first().waitFor();
    await field.press('ArrowDown');
    await field.press('Enter');
    await page.waitForURL('**/mechanics/travel/#finding-flights');
    await page.locator('#finding-flights').waitFor();
    await visit(map);
    await page.getByRole('button', { name: 'Save Stop' }).waitFor();
    await capture('map');
    if (width <= 680) {
      const filters = await page.locator('.panel-toggle').boundingBox();
      const zoom = await page.getByLabel('Zoom in', {exact:true}).boundingBox();
      assert(filters.x + filters.width <= zoom.x);
    }
    const save = page.getByRole('button', { name: 'Save Stop' });
    await save.click();
    await page.getByText('My stops (1)').click();
    await page.getByRole('button', { name: 'Remove', exact: true }).waitFor();
    await page.locator('#stops a').first().click();
    await page.getByRole('button', { name: 'Remove Stop' }).click();
    await save.waitFor();
    if (width === 1440) {
      await visit('/map/');
      const go = page.getByLabel('Go to map');
      await page.locator('canvas.ready').waitFor();
      assert.equal(await go.locator('option').count(), 22);
      await page.waitForLoadState('networkidle');
      // A decoded tile may still be waiting for the GPU after the last network event.
      const canvas = page.locator('canvas.ready');
      let previous = await canvas.screenshot();
      let stable = 0;
      for (let frame = 0; frame < 20 && stable < 3; frame++) {
        await page.waitForTimeout(300);
        const current = await canvas.screenshot();
        stable = previous.equals(current) ? stable + 1 : 0;
        previous = current;
      }
      assert.equal(stable, 3, 'Overworld did not finish drawing');
      await capture('overworld');
      await go.selectOption({index:1});
      await page.waitForURL(/zoom=|view=|x=/);
      await page.getByText('Fit map', {exact:true}).click();
    }
    console.log('Passed at',width);
    await page.close();
  }
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
