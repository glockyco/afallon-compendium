// Moves between pages the way a reader does, inside the running site, and lets downloads fail. The other checks open
// each page fresh, so they can't see state that one page leaves behind for the next.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { siteOnly } from './site-only.mjs';

const [, , origin, executablePath] = process.argv;
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader', siteOnly(origin)] });
const pageErrors = [];

async function check(name, run) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 850 } });
  page.setDefaultTimeout(60_000);
  page.on('pageerror', (error) => pageErrors.push(`${name}: ${error.message}`));
  try { await run(page); } catch (error) { throw new Error(`${name}: ${error.message}`, { cause: error }); }
  await page.close();
  console.log(`${name}: passed`);
}
const open = async (page, path) => { await page.goto(origin + path, { waitUntil: 'networkidle' }); };
/** Follows a search result, which changes the page without a reload. */
async function searchTo(page, query, path) {
  await page.locator('#compendium-search').click();
  await page.locator('#compendium-search').fill(query);
  await page.locator(`.compendium-search li a[href="${path}"]`).first().click();
  await page.waitForURL(`**${path}`);
  await page.waitForLoadState('networkidle');
}
/** Follows a link that the page itself doesn't have, through the site's router. */
async function follow(page, path) {
  await page.evaluate((href) => {
    const link = Object.assign(document.createElement('a'), { href, textContent: 'x' });
    document.querySelector('main').append(link);
    link.click();
  }, path);
  await page.waitForURL(`**${path}`);
}
async function cardTitle(page, link) {
  await page.mouse.move(2, 2);
  await page.locator('.entity-tooltip').waitFor({ state: 'detached' });
  await link.scrollIntoViewIfNeeded();
  await link.hover();
  await page.locator('.entity-tooltip:not(:has(.tooltip-status:not(.error)))').waitFor();
  return page.locator('.entity-tooltip').innerText();
}

try {
  await check('Hover cards follow their links', async (page) => {
    await open(page, '/npcs/gravemaw-the-risen/');
    const drops = page.locator('.answer .relation-table tbody tr .entity-link');
    for (const index of [0, 1, 2]) await cardTitle(page, drops.nth(index));
    await searchTo(page, 'aquarius', '/npcs/aquarius/');
    for (const index of [0, 1, 2]) {
      const name = await drops.nth(index).innerText();
      assert((await cardTitle(page, drops.nth(index))).includes(name), `The card of ${name} shows something else.`);
    }
  });

  await check('A new page starts fresh', async (page) => {
    await open(page, '/items/pickaxe/');
    await searchTo(page, "adventurer's supply pack", '/items/adventurers-supply-pack/');
    await page.locator('[role=tab][aria-selected=false]').first().click();
    assert.equal(new URL(page.url()).pathname, '/items/adventurers-supply-pack/');
    await page.reload({ waitUntil: 'networkidle' });
    assert.match(await page.locator('h1').innerText(), /Adventurer's Supply Pack/);

    await open(page, '/places/chillwind-heights/');
    const rows = () => page.locator('.relation-table tbody tr').count();
    const fresh = await rows();
    await open(page, '/places/coalway-woods/');
    // A pressed button disappears.
    const more = page.locator('.relation-table .show-all');
    for (let left = await more.count(); left > 0; left--) await more.first().click();
    await searchTo(page, 'chillwind heights', '/places/chillwind-heights/');
    assert.equal(await rows(), fresh, 'A table stayed expanded from the page before.');
  });

  await check('The map leaves no styles behind', async (page) => {
    const look = () => page.evaluate(() => ['.results', 'main input', 'main summary', '.hint', '.muted'].map((selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const { overflow, color, fontSize, padding, borderTopWidth, backgroundColor } = getComputedStyle(element);
      return { selector, overflow, color, fontSize, padding, borderTopWidth, backgroundColor };
    }));
    for (const path of ['/items/', '/mechanics/character-progression/']) {
      await open(page, path);
      const fresh = await look();
      await open(page, '/map/');
      await follow(page, path);
      await page.locator('h1').first().waitFor();
      await page.waitForLoadState('networkidle');
      await page.mouse.move(2, 2);
      assert.deepEqual(await look(), fresh, `${path} looks different after the map.`);
    }
  });

  await check('Back from the map keeps the address of the list', async (page) => {
    await open(page, '/items/?itemType=MOUNT');
    const shown = page.locator('.result-bar p[aria-live]');
    const before = await shown.innerText();
    await searchTo(page, 'interactive map', '/map/');
    await page.locator('canvas.ready').waitFor();
    await page.mouse.move(650, 400);
    await page.mouse.down();
    await page.mouse.move(400, 250, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    await page.route('**/items/__data.json*', async (route) => { await new Promise((done) => setTimeout(done, 800)); await route.continue(); });
    await page.evaluate(() => history.back());
    await page.locator('.result-bar').waitFor();
    await page.waitForTimeout(500);
    assert.equal(new URL(page.url()).search, '?itemType=MOUNT');
    assert.equal(await shown.innerText(), before);
  });

  await check('A failed download runs again', async (page) => {
    let offline = true;
    await page.route('**/data/publication.json*', (route) => offline ? route.abort() : route.continue());
    await open(page, '/items/pickaxe/');
    const links = page.locator('main .entity-link:visible');
    assert.match(await cardTitle(page, links.first()), /unavailable/);
    offline = false;
    assert.doesNotMatch(await cardTitle(page, links.first()), /unavailable/);

    let requests = 0;
    await page.route('**/map-marker-icons.png', (route) => ++requests === 1 ? route.abort() : route.continue());
    await open(page, '/map/');
    assert.match(await page.locator('.map-unavailable').innerText(), /symbols could not be loaded/);
    await page.locator('.home-link').click();
    await page.locator('.map-action').click();
    await page.locator('canvas.ready').waitFor();
  });

  await check('An open page explains missing files after an update', async (page) => {
    await page.route('**/data/resources/*', (route) => route.fulfill({ status: 404, body: 'missing' }));
    await open(page, '/map/');
    await page.getByText('Reload the page to see it.').first().waitFor();
  });

  await check('The keyboard can skip to the content', async (page) => {
    await open(page, '/items/');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to Content');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'content');
  });
  assert.deepEqual(pageErrors, []);
} finally { await browser.close(); }
