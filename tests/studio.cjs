const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:require('../scripts/browser.cjs'),
    args:['--disable-background-networking','--disable-extensions']});
try {
  const p=await b.newPage({viewport:{width:1080,height:720},colorScheme:'light',reducedMotion:'no-preference'});
  p.setDefaultTimeout(120000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network access')});
  await p.goto(pathToFileURL(resolve('场景库.html')).href,{waitUntil:'domcontentloaded'});
  const ready=id=>p.waitForFunction(expected=>{
    const s=window.shallowsStudio?.status();
    return s?.frames>=1&&s.scene===expected;
  },id);
  const stats=()=>p.evaluate(()=>window.shallowsStudio.status());
  const state=async(id,x)=>{await p.locator('#'+id).evaluate((field,v)=>{field.value=String(v);field.dispatchEvent(new Event('input',{bubbles:true}))},x)};
  const clickTile=async key=>{await p.locator('.pick[data-id="'+key+'"]').click();await ready(key)};
  const views='.build/test-views';
  fs.mkdirSync(views,{recursive:true});
  const snap=id=>p.screenshot({path:views+'/'+id+'.png'});
  await ready('shallows');
  assert.equal(await p.locator('.pick[aria-pressed=true]').count(),1);
  const builtin=JSON.parse(fs.readFileSync('.build/scenes.json','utf8')).filter(s=>!s.template);
  assert.ok(builtin.length>=9);
  assert.equal(await p.locator('.pick').count(),builtin.length);
  assert.equal(await p.locator('#count').textContent(),String(builtin.length));
  assert.ok(await p.locator('img').evaluateAll(images=>images.every(i=>i.complete&&i.naturalWidth>100)));
  // Verify paging in both directions. Reading during a smooth scroll can
  // produce a partial tile, so wait for the expected card to snap first.
  for(const [arrow,first] of [['next',3],['next',6],['prev',3],['prev',0]]) {
    await p.click('#'+arrow);
    await p.waitForFunction(index=>{
      const strip=document.getElementById('tiles');
      const left=strip.getBoundingClientRect().left+parseFloat(getComputedStyle(strip).paddingLeft);
      return Math.abs(strip.querySelectorAll('.pick')[index].getBoundingClientRect().left-left)<1.5;
    },first,{timeout:12000});
  }
  await snap('gallery');
  await p.click('#arcadeOpen');
  const game=p.locator('#arcade');
  const press=name=>game.getByRole('button',{name,exact:true}).click({timeout:4000});
  await game.screenshot({path:views+'/arcade.png'});
  for(const [start,id] of [['开始吞噬','fish'],['开始生存','sprout']]) {
    await press(start);
    await p.keyboard.down('ArrowRight');
    await p.keyboard.press('Space');
    await p.waitForTimeout(370);
    await p.keyboard.up('ArrowRight');
    await game.screenshot({path:views+'/'+id+'.png'});
    await p.keyboard.press('p');
    await press('继续游戏');
    await press('暂停');
    await press('返回大厅');
  }
  await press('关闭');
  await p.waitForFunction(()=>window.shallowsStudio.status().visible);
  const frame=await p.locator('#picture').boundingBox();
  const cx=frame.x+frame.width*.64,cy=frame.y+frame.height*.42;
  await p.mouse.move(cx,cy,{steps:12});assert.equal((await stats()).waves,0);
  await p.mouse.click(cx,cy);assert.equal((await stats()).waves,1);
  await p.click('#interactive');
  await p.mouse.click(cx,cy);assert.equal((await stats()).waves,0);
  await state('speed',6);await state('intensity',41);
  await p.click('[data-level="0"]');
  assert.equal((await stats()).mode,1);
  await snap('gallery-mock');
  await p.click('#theme');await p.click('#original');
  await clickTile('aurora');assert.equal((await stats()).interactive,true);
  await p.emulateMedia({colorScheme:'dark'});
  await p.mouse.click(cx,cy);
  assert.ok((await stats()).effect);
  await snap('gallery-aurora');
  for(const id of ['tide','dunes','orbit','quack','toast','moo']) {
    await clickTile(id);
    await p.mouse.click(cx,cy);
    assert.ok((await stats()).effect,id);
    await snap('gallery-'+id);
  }
  await clickTile('evening');
  await p.click('#pause');assert.ok((await stats()).paused);
  await p.click('#expand');assert.equal(await p.locator('body').evaluate(e=>e.classList.contains('expanded')),true);
  await p.keyboard.press('Escape');await p.click('#pause');
  await clickTile('shallows');assert.equal((await stats()).interactive,false);
  assert.equal(await p.inputValue('#intensity'),'41');assert.equal(await p.inputValue('#speed'),'6');
  assert.equal(await p.locator('[data-level="0"]').getAttribute('aria-pressed'),'true');
  await p.click('#reset');assert.equal((await stats()).interactive,true);
  await p.setInputFiles('#file',resolve('assets/covers/evening.jpg'));
  await ready('photo');
  await p.waitForFunction(()=>document.querySelector('.remove')!=null);
  assert.equal(await p.locator('.pick[aria-pressed=true]').textContent(),'evening');
  await snap('gallery-photo');
  await p.click('.remove');await p.click('#cancelRemove');
  assert.ok(await p.locator('.remove').isVisible());
  await p.click('.remove');await p.click('#confirmRemove');
  await ready('shallows');
  assert.equal(await p.locator('.remove').count(),0);
  await p.click('#mode');assert.ok(await p.locator('#details').isVisible());
  await p.click('#ok');
  for(const [width,height] of [[880,620],[1080,720],[1340,855],[390,844],[365,700]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const dim=await p.evaluate(()=>{
      const frame=document.querySelector('.viewer').getBoundingClientRect();
      const panel=document.querySelector('aside');
      return {right:frame.right,left:frame.left,overflow:panel.scrollHeight-panel.clientHeight,
        page:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(dim.right<=width+.1 && dim.left>=0 && dim.page<=1,JSON.stringify(dim));
    if(width>800) assert.ok(dim.overflow<=1,JSON.stringify(dim));
    if(width===390)await p.screenshot({path:views+'/phone-studio.png',fullPage:true});
  }
  await p.setViewportSize({width:1080,height:720});
  for(let i=0;i<3;i++) {
    await clickTile('evening');await clickTile('aurora');await clickTile('shallows');
  }
  assert.deepEqual(errors,[]);
  assert.ok(await p.locator('#error').isHidden());
  console.log('PASS: gallery, click only, profile controls, simulated host, pause, expand, import/remove, responsive layout and scene switching');
}finally{await b.close()}
})().catch(e=>{console.log(String(e).slice(0,640),e.stack?.split('\n').slice(-2));process.exitCode=1;});
