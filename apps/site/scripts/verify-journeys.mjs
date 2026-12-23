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
    assert.equal(await page.locator('article input').count(), 0);
    await visit('/plan/?item=linen-warding-hem&quantity=3');
    await capture('plan');
    assert.match(await page.locator('main').innerText(), /Make 6/);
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
    await page.locator('.selection-panel.open h2').waitFor({timeout:60000});
    await page.locator('canvas.ready').waitFor({timeout:60000});
    await capture('map');
    assert.equal(await page.getByText('Save Stop', {exact:true}).count(), 0);
    assert.equal(await page.getByText('My Stops', {exact:true}).count(), 0);
    const spot = page.locator('.selection-navigation span');
    const before = await spot.innerText();
    await page.getByLabel('Next spot', {exact:true}).click();
    assert.notEqual(await spot.innerText(), before);
    await page.getByLabel('Previous spot', {exact:true}).click();
    assert.equal(await spot.innerText(), before);
    if (width <= 680) {
      const filters = await page.locator('.panel-toggle').boundingBox();
      const zoom = await page.getByLabel('Zoom in', {exact:true}).boundingBox();
      assert(filters.x + filters.width <= zoom.x);
    }
    if (width === 1440) {
      await visit('/map/');
      const go = page.getByLabel('Go to map');
      await page.locator('canvas.ready').waitFor({timeout:60000});
      assert.equal(await go.count(), 0);
      await page.waitForLoadState('networkidle');
      // A decoded tile may still be waiting for the GPU after the last network event.
      const canvas = page.locator('canvas.ready');
      async function waitForMap() {
        let previous = await canvas.screenshot();
        let stable = 0;
        for (let frame = 0; frame < 20 && stable < 3; frame++) {
          await page.waitForTimeout(300);
          const current = await canvas.screenshot();
          stable = previous.equals(current) ? stable + 1 : 0;
          previous = current;
        }
        assert.equal(stable, 3, 'Map did not finish drawing');
      }
      await waitForMap();
      await capture('overworld');
      await page.getByLabel("Zoom in", {exact:true}).click();
      await page.getByText('Fit map', {exact:true}).click();
      await page.getByText('Show All', {exact:true}).click();
      await page.waitForURL(/categories=all/);
      assert.equal(await page.locator('.category-row input:not(:checked)').count(), 0);
      const bosses = page.getByLabel('Show Bosses', {exact:true});
      await bosses.uncheck();
      assert.equal(await page.locator('.category-row input:not(:checked)').count(), 1);
      await page.getByText('Reset', {exact:true}).first().click();
      await page.locator('#map-search').fill('Lady Eveline Greyward');
      await page.locator('#map-search').press('Enter');
      await page.locator('.selection-heading h2').filter({ hasText: 'Lady Eveline Greyward' }).waitFor();
      // A single search match is centered. When the details column resizes
      // the canvas, reopening the pin must keep the same map point centered.
      const panel = page.locator('.selection-panel.open');
      for (const state of ['hidden', 'visible', 'hidden', 'visible']) {
        await waitForMap();
        await canvas.click();
        await panel.waitFor({state});
      }
      await page.keyboard.press('Escape');
      await page.locator('.selection-panel.open').waitFor({state:'hidden'});
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
    }
    console.log('Passed at',width);
    await page.close();
  }
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
