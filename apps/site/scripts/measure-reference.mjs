// Alternate cold contexts to limit bias from browser and server warmup.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const [, , executablePath, ...origins] = process.argv;
assert(origins.length > 0);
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
