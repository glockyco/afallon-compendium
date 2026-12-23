// Alternate cold contexts to limit bias from browser and server warmup.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const [, , executablePath, ...origins] = process.argv;
assert(origins.length > 0);
// Use a stable table for each comparison. Pickaxe is the small-page control.
// Time from input delivery through a changed DOM and one rendering opportunity.
const tables = new Map([
  ['items/gold', 'Buys'],
  ['places/coalway-woods', 'Quests'],
  ['places/afallon', 'NPCs'],
]);

async function measureTable(page, label) {
  const table = page.locator('.relation-table:visible').filter({
    has: page.getByRole('table', { name: label, exact: true }),
  });
  assert.equal(await table.count(), 1, label);
  const rows = table.locator('tbody tr');
  const before = await rows.count();
  const header = table.locator('th').filter({ has: page.locator('button.c-sort:visible') }).first();
  const order = await header.getAttribute('aria-sort');
  const extra = table.locator('button.show-all');
  const total = before + Number((await extra.innerText()).match(/[0-9]+/)[0]);
  async function timeTap(button, action) {
    await button.evaluate((el, action) => {
      const group = el.closest('.relation-table');
      const header = el.closest('th');
      const previous = header?.getAttribute('aria-sort');
      const count = group.querySelectorAll('tbody tr').length;
      window.actionMs = null;
      el.addEventListener('click', event => {
        const observer = new MutationObserver(() => {
          const changed = action === 'sort'
            ? header.getAttribute('aria-sort') !== previous
            : group.querySelectorAll('tbody tr').length > count;
          if (!changed) return;
          observer.disconnect();
          requestAnimationFrame(() => requestAnimationFrame(() => {
            window.actionMs = Math.round(performance.now() - event.timeStamp);
          }));
        });
        observer.observe(group, { subtree: true, childList: true, attributeFilter: ['aria-sort'] });
      }, { once: true, capture: true });
    }, action);
    await button.tap();
    await page.waitForFunction(() => Number.isFinite(window.actionMs), null, {timeout: 10000});
    return page.evaluate(() => window.actionMs);
  }
  const sortMs = await timeTap(header.locator('button.c-sort'), 'sort');
  const current = await header.getAttribute('aria-sort');
  assert(['ascending', 'descending'].includes(current) && current !== order, label);
  const expandMs = await timeTap(extra, 'expand');
  await rows.nth(total - 1).waitFor();
  assert.equal(await rows.count(), total);
  return { sortMs, expandMs, rows: total };
}

const browser = await chromium.launch({executablePath});
try {
  for (const path of ['items/gold', 'items/pickaxe', 'places/coalway-woods', 'places/afallon']) {
    const samples = new Map(origins.map(origin => [origin, []]));
    for (let i = 0; i < 3; i++) {
      for (const origin of i % 2 ? [...origins].reverse() : origins) {
        const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
        const client = await page.context().newCDPSession(page);
        await client.send('Emulation.setCPUThrottlingRate', {rate:4});
        await page.addInitScript(() => {
          window.stalls = [];
          new PerformanceObserver(list => window.stalls.push(...list.getEntries().map(e => e.duration)))
            .observe({type:'longtask',buffered:true});
        });
        const response = await page.goto(origin+'/'+path+'/', {waitUntil:'networkidle'});
        assert.equal(response.status(),200);
        const metrics = await page.evaluate(() => ({
          html:performance.getEntriesByType('navigation')[0].decodedBodySize,
          longestMs:Math.max(0,...window.stalls),
          blockingMs:window.stalls.reduce((sum,t) => sum + t - 50,0),
        }));
        if (tables.has(path)) Object.assign(metrics, await measureTable(page, tables.get(path)));
        samples.get(origin).push(metrics);
        await page.close();
      }
    }
    for (const [origin, runs] of samples) {
      const median = Object.fromEntries(Object.keys(runs[0]).map(k => [k,runs.map(r=>r[k]).sort((a,b)=>a-b)[1]]));
      console.log(path, origin, JSON.stringify(median));
    }
  }
} finally { await browser.close(); }
