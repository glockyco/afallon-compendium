import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const [, , origin, executablePath, captures, ...fixtures] = process.argv;
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({ viewport: { width:390, height:880 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/progress/',{waitUntil:'networkidle'});
  const picker = page.locator('input[type=file]');
  const requests = [];
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  const persisted = () => page.evaluate(() => JSON.stringify([localStorage,sessionStorage,document.cookie,location.href]));
  const before = await persisted();
  await page.getByText('Try Sample').click();
  await page.getByText('River',{exact:true}).waitFor();
  await page.getByText('A Bite in the Brew').waitFor();
  const view = page.getByRole('combobox',{name:'Progress'});
  await view.selectOption('recipes');
  await page.locator('li span').getByText('Unlearned',{exact:true}).first().waitFor();
  await picker.setInputFiles({ name:'broken.txt',mimeType:'text/plain',buffer:Buffer.from('{"bad":') });
  await page.getByRole('alert').waitFor();
  await page.getByText('River',{exact:true}).waitFor();
  await page.getByText('Clear Save').click();
  for (const fixture of fixtures) {
    await picker.setInputFiles(fixture);
    await page.locator('li span').getByText('Turned in',{exact:true}).waitFor();
    await view.selectOption('kills');
    await page.getByText('Killed × 2').waitFor();
    await view.selectOption('recipes');
    await page.getByLabel('Filter by name').fill('Venomheart');
    await page.locator('li').filter({ hasText: 'Venomheart Draught' }).getByText('Known').waitFor();
    await view.selectOption('regions');
    await page.locator('li').filter({hasText:'Oakenvale'}).getByText('Unknown').waitFor();
    await page.getByText('Clear Save').click();
  }
  await page.getByText('Try Sample').click();
  await page.getByText('River',{exact:true}).waitFor();
  if (captures) await page.screenshot({path:captures+'/progress.png'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await persisted(),before);
  assert.deepEqual(requests, []);
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.getByText('River',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('Verified sample, malformed replacement, ' + fixtures.length + ' isolated saves, storage, network and reload.');
} finally { await browser.close(); }
