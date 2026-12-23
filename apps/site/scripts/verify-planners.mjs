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
    const label=name=>['Class','Your role','Current level','Active character'].includes(name)?page.getByRole('combobox',{name,exact:true}):page.getByLabel(name,{exact:true});
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const check=async name=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow at '+width);
      if(captures)await page.screenshot({path:captures+'/'+name+width+'.png'});
    };
    await page.goto(origin+'/planner/',{waitUntil:'networkidle'});
    await label('Name').fill('Reed');
    await label('Class').selectOption({label:'Wizard'});
    await label('Level').fill('15');
    await click('Create character');
    await page.getByText('0 of 43 base points spent').waitFor();
    await click('Add rank to Magma Mastery');
    await page.getByText('1 of 43 base points spent').waitFor();
    await check('talents');
    await click('Equipment');
    await page.getByRole('button',{name:/^Waist/}).click();
    await label('Find an item or stat').fill('Adept Leather Belt');
    await click('Equip');
    await page.getByRole('button',{name:/Waist.*Adept Leather Belt/}).waitFor();
    await check('equipment');
    await click('Party');
    await label('Your role').selectOption('healer');
    await label('Find a member').fill('Alden Hawthorne');
    await click('Add');
    await label('Current level').selectOption('14');
    await check('party');
    await click('Share build');
    const url=await label('Build link').inputValue();
    assert(url.includes('#build=v1.'));
    await label('Name for a copy').fill('Willow');
    await click('Save a copy');
    await page.getByRole('heading',{name:/Willow/}).waitFor();
    await click('Remove');
    await click('Undo');
    await label('Current level').waitFor();
    await label('Active character').selectOption({label:'Reed'});
    await page.getByRole('heading',{name:/Reed/}).waitFor();
    await page.reload({waitUntil:'networkidle'});
    await page.getByText('1 of 43 base points spent').waitFor();
    const storage=()=>page.evaluate(()=>localStorage.getItem('compendium.characters.v1'));
    const before=await storage();
    await page.goto(url);
    await page.reload({waitUntil:'networkidle'});
    await page.getByText('Shared preview').waitFor();
    await click('Party');
    assert.equal(await label('Current level').inputValue(),'14');
    await click('Remove');
    assert.equal(await storage(),before);
    await click('Close preview');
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
