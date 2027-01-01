import { chromium, firefox } from 'playwright-core';
import assert from 'node:assert/strict';
import { siteOnly } from './site-only.mjs';
const [, , origin, executablePath, captures] = process.argv;
const engine = process.env.BROWSER ?? 'chromium';
assert(['chromium', 'firefox'].includes(engine));
const browser = engine === 'firefox'
  ? await firefox.launch({ executablePath })
  : await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader', siteOnly(origin)] });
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
      const filters = await page.locator('.map-filters').boundingBox();
      const zoom = await page.getByLabel('Zoom in', {exact:true}).boundingBox();
      assert(filters.x + filters.width <= zoom.x);
    }
    await visit('/mechanics/heroic-tier/#heroic-gear');
    const chosen = page.locator('#heroic-item-chosen');
    const oldItem = await chosen.innerText();
    await chosen.click();
    const picker = page.locator('#heroic-item');
    await picker.fill('sword');
    await page.locator('#heroic-item-option-0').waitFor();
    await picker.press('Enter');
    assert.notEqual(await chosen.innerText(), oldItem);
    await page.locator('.comparison[aria-busy="false"] table[aria-label="Heroic Item Stat Changes"]').waitFor();
    await capture('comparison');

    const cellar = '00590e51584df74fd53898a587f06aca62048a06f75d4a2bebf31f54ba9646ee';
    await visit('/map/?selected=' + cellar);
    const selection = page.locator('.selection-panel.open');
    await page.locator('canvas.ready').waitFor({timeout:60000});
    await selection.getByText(/Cellar Cave Coalway Woods/).first().waitFor();
    assert.equal(new URL(page.url()).searchParams.get('selected'), cellar);
    await capture('cellar');

    await visit('/items/iron-ore/');
    const source = page.locator('a[href*="item-source=gatheredFrom%3A0"]').first();
    const expected = new URL(await source.getAttribute('href'), origin);
    await source.click();
    await page.locator('canvas.ready').waitFor({timeout:60000});
    await selection.getByRole('heading', { name: 'Iron Ore', exact: true }).waitFor();
    await selection.getByText(/Large Iron Vein appears here/).first().waitFor();
    for (const key of ['item','item-source','categories']) {
      assert.equal(new URL(page.url()).searchParams.get(key), expected.searchParams.get(key));
    }
    await capture('ore');
    if (width !== 320) {
      await visit('/abilities/grave-bolt/');
      const applied = page.locator('.applied-effects');
      assert.match(await applied.innerText(), /10% chance to apply/);
      assert.doesNotMatch(await applied.innerText(), /per hit/);

      await visit('/npcs/hellhound/#drops');
      assert.match(await page.locator('#drops').innerText(), /No known location for this creature/);
      await visit('/places/challenge-stone-blood/#getting-there');
      const arrival = page.locator('#getting-there');
      assert.match(await arrival.innerText(), /Challenge Stone Blood in Coalway Swamp.*uses up 1 Heart of Corruption/);
      assert.match(await arrival.getByRole('link', { name: /Challenge Stone Blood/ }).getAttribute('href'), /map\/\?selected=/);

      await visit('/items/adventurers-supply-pack/#when-used');
      assert.match(await page.locator('#when-used').innerText(), /Until your first gear drop, items that require a higher level than yours can't appear/);

      await visit('/npcs/corrupted-living-sludge/');
      await page.locator('#npc-drops-creature-level').fill('10');
      await page.locator('#npc-drops-creature-level').press('Enter');
      assert.equal(await page.locator('#npc-experience-creature-level').inputValue(), '10');
      assert.match(await page.locator('#npc-character-level').locator('xpath=ancestor::section[1]').innerText(), /11 experience/);
    }
    if (width === 1440) {
      // Showing every category blocks the page for several seconds per frame in software rendering on a busy machine.
      page.setDefaultTimeout(60000);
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
      assert.equal(await page.getByLabel('Show Crafting Stations', { exact: true }).count(), 0);
      assert.equal(await page.getByLabel('Show Furnaces', { exact: true }).count(), 1);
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
      await page.locator('#map-search').fill('zzzzno-match');
      await page.locator('#map-search').press('Enter');
      await page.getByText('No spots found.', { exact: false }).waitFor();
      await panel.waitFor({ state: 'hidden' });
      assert.equal(new URL(page.url()).searchParams.has('selected'), false);
      await page.keyboard.press('Escape');
      await page.locator('.selection-panel.open').waitFor({state:'hidden'});
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
    }
    console.log('Passed at',width);
    await page.close();
  }
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
