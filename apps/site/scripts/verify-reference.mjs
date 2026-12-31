import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
const quarryImages = {
  'quests/web-of-danger': 2,
  'quests/scorched-silk': 2,
  'quests/wrath-of-the-matriarch': 2,
  'quests/explosive-escape': 5,
};
const paths = [
  ...Object.keys(quarryImages),
  'coverage', 'classes/shieldmaster', 'quests/return-to-the-arcane-weaver', 'start', 'quests/whispers-of-the-meadow-song', 'quests/a-frosty-brew', 'quests/a-bite-in-the-brew',
  'quests/a-taste-from-afar', 'quests/the-final-pour', 'items/pickaxe', 'items/novice-plate-chest',
  'npcs/quartermaster-rowan', 'npcs/quartermaster-varric', 'items/gold', 'places/coalway-woods',
  'mechanics/combat', 'classes', 'npcs/coalway-broodspinner', 'skills/mining',
];
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, hasTouch: width < 1000 });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (/hydration_mismatch/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    for (const path of paths) {
      await page.goto(origin + '/' + path + '/', { waitUntil: 'networkidle' });
      const main = page.locator('main');
      const body = await main.innerText();
      if (path === 'coverage') {
        const checkbox = main.getByRole('checkbox', {name: /Hide pages with only condition names/});
        await checkbox.check();
        assert(await checkbox.isChecked());
      }
      if (path === 'classes/shieldmaster') assert.match(body, /Browse compatible gear/);
      const images = { ...quarryImages, start: 16, 'quests/whispers-of-the-meadow-song': 2, 'quests/return-to-the-arcane-weaver': 1 };
      if (images[path]) {
        assert.equal(await main.locator('.preview img').count(), images[path]);
        for (const image of await main.locator('.preview img').all()) {
          await image.scrollIntoViewIfNeeded();
          await image.evaluate(el => el.decode());
          assert(await image.evaluate(el => el.naturalWidth === Number(el.getAttribute('width'))
            && el.naturalHeight === Number(el.getAttribute('height')) && el.clientWidth > 0));
        }
      }
      if (path === 'start') {
        assert.match(body, /Aradia's Camp/);
        assert.equal(await main.locator('a[href="/quests/a-bite-in-the-brew/"]').count(), 0);
        for (const [id, route] of [
          ['quest', 'npcs/aradia-stormweaver'], ['quest', 'quests/whispers-of-the-meadow-song'],
          ['quest', 'npcs/lily-meadowsong'], ['next', 'quests/dark-whispers-in-the-swamp'],
          ['next', 'quests/cleansing-the-swamp'], ['craft', 'items/pickaxe'], ['bar', 'items/iron-bar'],
        ]) {
          const link = main.locator('#' + id + ' p a[href="/' + route + '/"]');
          assert(await link.isVisible(), 'Missing inline link to ' + route);
          assert((await link.locator('.name').evaluate(el => getComputedStyle(el).textDecorationLine)).includes('underline'));
        }
        const preview = main.locator('#craft .preview');
        if (width < 1000) await preview.tap();
        else await preview.press('Enter');
        const dialog = page.getByRole('dialog');
        const close = dialog.getByRole('button', {name:'Close image'});
        const bounds = await close.boundingBox();
        const frame = await dialog.boundingBox();
        assert(bounds && frame && bounds.width === 44 && bounds.height === 44);
        assert(Math.abs(frame.x + frame.width - bounds.x - bounds.width) < 3);
        assert(await dialog.locator('.viewport').evaluate(el => el.scrollWidth <= el.clientWidth));
        if (captures) await page.screenshot({path: captures + '/viewer-' + width + '.png'});
        await dialog.getByRole('button', { name: 'Zoom in' }).click();
        await dialog.getByRole('button', { name: 'Fit image' }).waitFor();
        if (width < 1000) await close.tap();
        else await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        assert(await preview.evaluate(el => document.activeElement === el));
        if (captures) await main.locator('#quest').screenshot({path: captures + '/camp-' + width + '.png'});
        await page.evaluate(() => window.scrollTo(0,0));
      }
      if (path === 'quests/a-frosty-brew') assert.match(body, /Edda.*80.*10 at.*8/s);
      if (path === 'quests/a-taste-from-afar') assert.match(body, /Edric Waylan.*240.*3 at.*80/s);
      if (path === 'quests/a-bite-in-the-brew') assert.match(body, /A Frosty Brew.*turned in.*Gather in Oakenvale/s);
      if (path === 'items/pickaxe') assert.match(body, /Buy.*Grimforge.*50.*Search/s);
      if (path.startsWith('npcs/quartermaster')) assert.match(body, /know where this merchant is/);
      if (captures && width === 390) await page.screenshot({path: captures + '/' + path.split('/').at(-1) + '.png'});
      if (path === 'items/gold') {
        const first = main.locator('.relation-table').filter({ has: page.locator('button.show-all') }).first();
        const table = main.locator('.relation-table').filter({ has: page.getByRole('table', { name: await first.locator('table').getAttribute('aria-label'), exact: true }) }).first();
        const before = await table.locator('tbody tr').count();
        const sort = table.locator('button.c-sort').first();
        const header = sort.locator('xpath=ancestor::th');
        await sort.focus();
        for (const direction of ['ascending', 'descending']) {
          await page.keyboard.press('Enter');
          assert(await sort.evaluate(el => document.activeElement === el));
          assert.equal(await header.getAttribute('aria-sort'), direction);
          assert.equal(await table.locator('th[aria-sort]').count(), 1);
        }
        await table.locator('button.show-all').click();
        await table.locator('tbody tr').nth(before).waitFor();
      }
      for (const scale of [100, 125]) {
        await page.evaluate(percent => { document.documentElement.style.fontSize = percent + '%'; }, scale);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push({width,path,scale});
      }
    }
    await page.goto(origin + '/start/#bar', {waitUntil:'networkidle'});
    const pin = page.getByRole('link', {name:'Show the camp furnace'});
    await pin.scrollIntoViewIfNeeded();
    const id = new URL(await pin.getAttribute('href'), origin).searchParams.get('selected');
    if (width < 1000) await pin.tap();
    else await pin.press('Enter');
    const panel = page.locator('.selection-panel.open');
    await panel.waitFor({ timeout: 10000 });
    assert.equal(new URL(page.url()).searchParams.get('selected'), id);
    await panel.getByText(/Loading details/).waitFor({state:"hidden"});
    assert.match(await panel.innerText(), /Furnace/i);
    assert.match(await panel.innerText(), /Aradia's Camp/i);
    // History and scroll restoration finish independently of network activity.
    await page.goBack();
    await page.waitForURL('**/start/#bar');
    await page.waitForFunction(() => {
      const pin = document.querySelector('#bar a[href*="selected="]');
      const box = pin?.getBoundingClientRect();
      return box && box.top >= 0 && box.bottom <= innerHeight;
    }, undefined, {timeout: 5000});
    await page.close();
    console.log('Checked', paths.length, 'pages at', width);
  }
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(origin + '/items/gold/');
  const disclosure = plain.locator('details.static-more').filter({ has: plain.locator('a[href]') }).first();
  await disclosure.locator('summary').first().click();
  assert(await disclosure.locator('a[href]').first().isVisible());
  await plain.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
