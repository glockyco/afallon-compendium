import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const [, , origin, executablePath, captures] = process.argv;
const browser=await chromium.launch({executablePath});
try {
  const failures=[];
  for(const width of [390,1440,320]){
    const page=await browser.newPage({viewport:{width,height:900}});
    page.setDefaultTimeout(12000);
    page.setDefaultNavigationTimeout(60000);
    page.on('pageerror',e=>failures.push(e.message));
    page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url());});
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const check=async name=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow at '+width);
      if(captures)await page.screenshot({path:captures+'/'+name+width+'.png'});
    };
    for(const skill of ['metallurgy','smithing','cooking','alchemy','mining','fishing','herbalism']){
      await page.goto(origin+'/skills/'+skill+'/#getting-started',{waitUntil:'networkidle'});
      const photos=page.locator('a.preview[aria-haspopup=dialog]');
      assert.equal(await photos.count(),['fishing','mining','herbalism'].includes(skill)?1:2);
      for(const img of await photos.all()){
        await img.scrollIntoViewIfNeeded();
        await img.locator('img').evaluate(i=>i.decode());
        await img.click();
        await page.locator('dialog[open] img').evaluate(i=>i.decode());
        await click('Close image');
      }
      if(skill==='metallurgy'){
        await page.getByRole('heading',{name:/Find the station/}).evaluate(el=>el.scrollIntoView({block:'start'}));
        assert(!/recipe/i.test(await page.locator('.c-steps > li').nth(1).innerText()));
      }
      await check(skill);
    }
    await page.close();
    console.log('Passed at',width);
  }
  assert.deepEqual(failures,[]);
}finally {await browser.close();}
