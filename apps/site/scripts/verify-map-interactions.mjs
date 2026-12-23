// Run against a production preview with the same arguments as verify-journeys.mjs.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const [, , origin, executablePath, captures] = process.argv;
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
const boss = '5433f0234c243b2a44e0adc15728f52d8cbcd101443d424a4af8698754dac223';

async function verify(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const canvas = page.locator('canvas.ready');
  const panel = page.locator('.selection-panel.open');
  const filters = page.getByRole('button', {name:'Filters', exact:true});
  const fit = page.getByRole('button', {name:'Fit map'});
  const camera = () => ['x','y','zoom'].map(key => Number(new URL(page.url()).searchParams.get(key)));
  async function checkCamera() {
    // Let both the sheet transition and the debounced URL write finish.
    await page.waitForTimeout(400);
    assert.deepEqual(camera(), initial, 'The map moved during inspection');
    assert.deepEqual(await canvas.boundingBox(), bounds, 'The map resized during inspection');
  }
  async function capture(name) {
    if (captures) await page.screenshot({path: captures + '/' + name + width + '.png'});
  }
  await page.goto(origin + '/map/?layers=game-maps&categories=boss&x=-427.37128&y=-642.3828&z=0&zoom=-1');
  await canvas.waitFor({ timeout: 60000 });
  await page.getByRole('button', {name:'Hide Results'}).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  const initial = camera();
  assert.deepEqual(initial, [-427.37128,-642.3828,-1]);
  const bounds = await canvas.boundingBox();
  const style = button => button.evaluate(el => {
    const s = getComputedStyle(el);
    return [el.getBoundingClientRect().top, s.height, s.fontSize, s.color, s.backgroundColor, s.border, s.borderRadius];
  });
  assert.deepEqual(await style(filters), await style(fit));
  await filters.tap();
  await page.locator('#map-search').waitFor();
  await page.keyboard.press('Escape');
  await checkCamera();
  await page.keyboard.press('Control+k');
  await page.locator('#map-search:focus').waitFor();
  await page.keyboard.press('Escape');
  await checkCamera();
  await canvas.focus();
  await page.keyboard.press('Shift+=');
  await page.waitForTimeout(400);
  assert.equal(camera()[2], initial[2] + 0.5);
  await page.keyboard.press('Control+-');
  await page.waitForTimeout(400);
  assert.equal(camera()[2], initial[2] + 0.5);
  await page.keyboard.press('-');
  await checkCamera();
  // Lady Eveline is 160 world units south of the camera at half scale.
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2 + 80;
  await page.touchscreen.tap(x + 25, y);
  await checkCamera();
  assert.equal(await panel.count(), 0);
  await page.touchscreen.tap(x + 20, y);
  await panel.waitFor();
  await checkCamera();
  assert.equal(new URL(page.url()).searchParams.get('selected'), boss);
  await capture('tap');
  const handle = page.locator('.sheet-handle');
  if (await handle.isVisible()) {
    await handle.tap();
    await checkCamera();
    await handle.tap();
    await checkCamera();
  }
  await page.getByLabel('Close Selection').tap();
  await panel.waitFor({state:'hidden'});
  await checkCamera();
  await page.goBack();
  await panel.waitFor();
  await checkCamera();
  await page.goForward();
  await panel.waitFor({state:'hidden'});
  await checkCamera();
  await page.touchscreen.tap(x, y);
  await panel.waitFor();
  await checkCamera();
  await page.getByLabel('Focus on map').tap();
  await page.waitForTimeout(500);
  assert.notDeepEqual(camera(), initial);
  assert.equal(camera()[2], initial[2]);
  await capture('focus');
  await page.close();
  console.log('Passed inspection at', width, height);
}
// The Smithing station is about 6.6 world units from the Furnace and paints last.
async function verifyOverlap(width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch });
  const smithing = 'ee612c396c30422f141de8775b5682b479e263fc7c178bd067039f4b38ee0d59';
  const furnace = '56ee66beeb4cef25c966c358b053ee3062d731f0db1c78e8201af9d627d75938';
  for (const [zoom, offset, expected] of [[0, 0, smithing], [0, 12, furnace], [3, 0, furnace]]) {
    await page.goto(origin + '/map/?layers=game-maps&categories=smithingStation,furnace&x=568.1204&y=-1165.5431&z=0&zoom=' + zoom);
    const canvas = page.locator('canvas.ready');
    await canvas.waitFor({ timeout: 60000 });
    await page.getByRole('button', {name:'Hide Results'}).click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    const bounds = await canvas.boundingBox();
    const x = bounds.x + bounds.width / 2 + offset;
    const y = bounds.y + bounds.height / 2;
    if (!touch && zoom === 0 && offset === 0) {
      await page.mouse.move(x + 12, y);
      await page.locator('.hover-preview').filter({ hasText: 'Furnace' }).waitFor({ timeout: 5000 });
      await page.mouse.move(x, y);
      await page.locator('.hover-preview').filter({ hasText: 'Smithing' }).waitFor({ timeout: 5000 });
    }
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await page.locator('.selection-panel.open').waitFor({ timeout: 5000 });
    assert.equal(new URL(page.url()).searchParams.get('selected'), expected, page.url());
    console.log('Passed overlap', width, zoom, offset);
  }
  await page.close();
}

try {
  await verifyOverlap(390, 844, true);
  await verifyOverlap(1440, 900, false);
  for (const [width, height] of [[390,844],[844,390],[320,568],[768,1024]]) await verify(width, height);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
