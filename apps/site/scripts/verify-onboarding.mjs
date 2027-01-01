import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { browserArguments } from './browser-arguments.mjs';

const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: browserArguments(origin) });
const errors = [];
try {
  for (const width of [390, 1440, 320, 768]) {
    const touch = width < 1000;
    const page = await browser.newPage({ viewport: { width, height: 850 }, hasTouch: touch });
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/', { waitUntil: 'networkidle' });
    await page.locator('.hero-actions a[href="/start/"]').click();
    const cave = page.locator('#cave');
    await cave.waitFor();
    assert.doesNotMatch(await page.locator('article').innerText(), /skip|portal/i);
    assert.deepEqual(await cave.locator('a[href^="/quests/"]').evaluateAll(links => links.map(a => a.pathname)),
      ['web-of-danger','scorched-silk','wrath-of-the-matriarch','explosive-escape'].map(slug => '/quests/' + slug + '/'));
    const photos = cave.locator('.preview');
    assert.equal(await photos.count(), 10);
    for (let i = 0; i < 10; i += 2) {
      const first = await photos.nth(i).boundingBox();
      const second = await photos.nth(i + 1).boundingBox();
      assert(Math.abs(first.height - second.height) < 1 && first.height > 0);
      assert(Math.abs(first.width - second.width) < 1);
      if (width === 1440) assert.equal(first.y, second.y);
      if (width <= 390) assert(second.y >= first.y + first.height);
    }
    const web = cave.getByRole('link', {name: 'Enlarge The web across the arch'});
    if (touch) await web.tap();
    else await web.press('Enter');
    const viewer = cave.getByRole('dialog', {name: 'The web across the arch'});
    await viewer.waitFor();
    await viewer.locator('img').evaluate(image => image.decode());
    await viewer.getByRole('button', {name: 'Close image'}).click();
    assert(await web.evaluate(el => document.activeElement === el));
    for (const fontSize of ['125%', '100%']) {
      const isolated = await page.evaluate(size => {
        document.documentElement.style.fontSize = size;
        return [...document.querySelectorAll('article a.prose img')].filter(image => {
          const first = image.nextElementSibling.getClientRects()[0];
          const bounds = image.getBoundingClientRect();
          return first.top >= bounds.bottom || first.bottom <= bounds.top;
        }).map(image => image.parentElement.textContent);
      }, fontSize);
      assert.deepEqual(isolated, [], 'Icon separated from name at ' + width + ' and ' + fontSize);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    const tip = page.getByRole('tooltip');
    async function preview(selector, name, keyboard = false) {
      const link = page.locator(selector);
      await link.scrollIntoViewIfNeeded();
      if (keyboard) await link.focus();
      else if (touch) await link.tap();
      else await link.hover();
      await tip.filter({ hasText: name }).waitFor();
      const bounds = await tip.boundingBox();
      assert(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1, name);
      assert.equal(await tip.getAttribute('id'), await link.getAttribute('aria-describedby'));
      if (captures && name === 'Aradia Stormweaver') await page.screenshot({path: captures + '/tooltip-' + width + '.png'});
      return link;
    }
    const quest = await preview('#cave a[href="/quests/explosive-escape/"]', 'Explosive Escape');
    if (touch) await quest.tap();
    else await quest.click();
    await page.waitForURL('**/quests/explosive-escape/');
    await page.locator('#directions a[href="/start/#quest"]').click();
    await page.waitForURL('**/start/#quest');
    await page.waitForFunction(() => document.getElementById('quest')?.getBoundingClientRect().top < 200);
    await preview('#quest a[href="/npcs/aradia-stormweaver/"]', 'Aradia Stormweaver');
    if (touch) await page.locator('#quest h3').tap();
    else await page.mouse.move(0,0);
    await tip.waitFor({state:'hidden'});
    if (!touch) {
      await page.keyboard.press('Tab');
      await preview('#quest a[href="/quests/whispers-of-the-meadow-song/"]', 'Whispers of the Meadow Song', true);
      await page.keyboard.press('Escape');
      await tip.waitFor({state:'hidden'});
    }
    const tool = await preview('#craft a[href="/items/pickaxe/"]', 'Pickaxe');
    if (touch) await tool.tap();
    else await tool.click();
    await page.waitForURL('**/items/pickaxe/');
    await page.goBack({waitUntil:'networkidle'});
    await page.waitForFunction(() => {
      const box = document.querySelector('#craft a[href="/items/pickaxe/"]')?.getBoundingClientRect();
      return box && box.bottom > 0 && box.top < innerHeight;
    });
    if (captures) await cave.screenshot({path: captures + '/quarry-' + width + '.png'});
    for (const slug of ['whispers-of-the-meadow-song', 'webbed-in-the-dark']) {
      await page.goto(origin + '/quests/' + slug + '/#quest-chain', {waitUntil:'networkidle'});
      const chain = page.locator('#quest-chain');
      const current = chain.locator('[aria-current="step"]');
      const title = await current.innerText();
      const more = chain.getByRole('button', {name: /Show .* More/});
      if (await more.count()) {
        const before = await chain.locator('li').count();
        await more.click();
        assert(await chain.locator('li').count() > before);
        assert.equal(await current.innerText(), title);
      }
      for (const size of ['100%', '125%']) {
        await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
        const clipped = await chain.locator('.step-name, .step-name *').evaluateAll(elements =>
          elements.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
        assert.deepEqual(clipped, []);
        if (captures && slug === 'whispers-of-the-meadow-song') {
          await chain.screenshot({path: captures + '/chain-' + width + '-' + size + '.png'});
        }
      }
    }
    await page.close();
    console.log('Passed at',width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
