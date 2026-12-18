const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {readFileSync:read, mkdirSync:mkdir}=require('node:fs');
const {pathToFileURL}=require('node:url');
const sharp=require('sharp');
const output='.build/test-views';
mkdir(output,{recursive:true});
const chrome=require('../scripts/browser.cjs');
const view={width:1440,height:840};
const failures=[];
const snapshots=[];
const delay=ms=>new Promise(done=>setTimeout(done,ms));
async function snap(page,tag,transparent=false){
  const image=await page.screenshot({path:output+'/'+tag+'.png',omitBackground:transparent});
  const stats=await sharp(image).stats();
  snapshots.push(tag);
  return stats;
}
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:chrome,args:['--disable-background-networking','--disable-extensions','--no-first-run']});
  try {
    const p=await b.newPage({viewport:view});
    p.setDefaultTimeout(100000);
    p.on('pageerror',e=>failures.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push('Unexpected network request')});
    await p.goto(pathToFileURL(process.cwd()+'/浅海.html').href);
    const status=()=>p.evaluate(()=>window.__shallowSea.status());
    await p.waitForFunction(()=>window.__shallowSea?.status().frames>=5,null,{timeout:75000});
    const start=await status();
    assert.equal(start.fish,174);
    const picture=await snap(p,'sea');
    assert.ok(picture.channels[0].stdev>20);
    await p.mouse.move(930,390,{steps:14});
    assert.equal((await status()).waves,0);
    await p.mouse.down();await p.mouse.move(870,420,{steps:5});await p.mouse.up();
    assert.equal((await status()).waves,0);
    await p.mouse.click(925,385,{button:'right'});
    assert.equal((await status()).waves,0);
    await p.mouse.click(930,390);
    await delay(340);
    assert.equal((await status()).waves,1);
    await snap(p,'ripples');
    await p.waitForFunction(()=>window.__shallowSea.status().waves===0);
    await p.mouse.move(230,380,{steps:17});
    assert.equal((await status()).waves,0);
    await p.click('#gear');
    await p.selectOption('#density','.38');
    assert.equal((await status()).fish,65);
    await p.click('#pause');
    const stop=await status();
    assert.equal(stop.paused,true);
    await delay(200);
    assert.ok((await status()).frames<=stop.frames+1);
    await snap(p,'controls');
    await p.click('#interaction');
    assert.equal((await status()).interactive,false);
    await p.click('#pause');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#panel').isHidden(),true);
    await p.mouse.click(720,310);
    assert.equal((await status()).waves,0);
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>window.__shallowSea.status().width===390);
    await p.waitForTimeout(150);await snap(p,'phone');
    await p.setViewportSize({width:960,height:540});
    await p.evaluate(()=>{
      document.body.style.background='transparent';document.querySelector('#controls').hidden=true;
      window.__shallowSea.update({mode:1,density:1,dark:false,interactive:true,strength:1.25});
    });
    // Alpha is tested on a transparent panel independently of the macOS
    // ordering test. A clear or a blank white frame fails this check.
    await p.waitForTimeout(140);
    let min=255,max=0;
    for(let i=0;i<10;i++) {
      await p.mouse.click(250+i*33,160+i*15);
      const img=await p.screenshot({omitBackground:true});
      const s=await sharp(img).stats();
      assert.ok(s.channels[3] && s.channels[3].max<172 && s.channels[3].mean>27 && s.channels[3].mean<107);
      min=Math.min(min,s.channels[3].mean);max=Math.max(max,s.channels[3].mean);
    }
    console.log('10 clicks, mean opacity range:',(min/255).toFixed(3),(max/255).toFixed(3));
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(()=>window.__shallowSea.status().paused);
    await p.evaluate(()=>window.__shallowSea.destroy());
    await p.close();
    const host=await b.newPage({viewport:view});
    host.on('pageerror',e=>failures.push(e.message));
    await host.setContent(read('tests/host.html','utf8'));
    const js=read('.build/background.js','utf8');
    assert.equal(await host.evaluate(js),'unrelated');
    // Use the same controller on our local test document. The protocol check
    // remains mandatory in the shipped file, including its Swift transport.
    const marker=js.indexOf('if(window!==window.top');
    assert.ok(marker>0);
    const fixture=js.slice(0,marker)+js.slice(js.indexOf("if(window.__shallowSeaDesktop)",marker));
    assert.equal(await host.evaluate(fixture),'installed');
    await host.waitForFunction(()=>window.__shallowSeaDesktop.status().frames>1);
    await snap(host,'home-dark');
    await host.mouse.move(940,210,{steps:9});
    assert.equal(await host.evaluate(()=>window.__shallowSeaDesktop.status().waves),0);
    await host.mouse.click(940,210);
    assert.equal(await host.evaluate(()=>window.__shallowSeaDesktop.status().waves),1);
    await host.fill('textarea','光影和鱼群');
    assert.equal(await host.inputValue('textarea'),'光影和鱼群');
    await host.evaluate(()=>{window.probeHits=0;document.querySelector('#interaction-check').onclick=()=>window.probeHits++});
    await host.click('#interaction-check');
    assert.equal(await host.evaluate(()=>window.probeHits),1);
    await host.evaluate(()=>document.documentElement.dataset.theme='light'); await delay(230);
    await snap(host,'home-light');
    await host.evaluate(()=>{
      const c=document.querySelector('[role=main]');
      c.removeAttribute('role'); c.className='thread-scroll-container';
      c.querySelector('h1').hidden=true;c.querySelector('.MarkdownRoot-test').hidden=false;
      window.__shallowSeaDesktop.set({strength:.86});
    });
    await delay(160);await snap(host,'thread-light');
    await host.evaluate(()=>document.documentElement.dataset.theme='dark');await delay(230);
    await snap(host,'thread-dark');
    for(const id of ['aurora','evening','tide','dunes','orbit','quack','toast','moo','shallows']) {
      await host.evaluate(scene=>window.__shallowSeaDesktop.set({scene}),id);
      await host.waitForFunction(scene=>window.__shallowSeaDesktop.status().scene===scene,id);
      assert.equal(await host.locator('[data-ocean-water]').count(),1);
    }
    await host.evaluate(()=>window.__shallowSeaDesktop.set({visible:false}));
    assert.equal(await host.locator('[data-ocean-water]').isVisible(),false);
    await host.evaluate(()=>window.__shallowSeaDesktop.set({visible:true}));
    assert.equal(await host.locator('[data-ocean-water]').isVisible(),true);
    await host.evaluate(()=>window.__shallowSeaDesktop.destroy());
    assert.equal(await host.locator('[data-ocean-water],[data-ocean-ui],[data-ocean-clear]').count(),0);
    assert.equal(await host.evaluate(()=>document.adoptedStyleSheets.length),0);
    assert.equal(await host.inputValue('textarea'),'光影和鱼群');
    assert.deepEqual(failures,[]);
    console.log('PASS: motion, pause, feed, density, resize, reduced motion, light/dark, pointer pass-through, clean removal.',snapshots);
  } finally {await b.close()}
})().catch(e=>{console.error(String(e).slice(0,620),e.stack?.split('\n').slice(-3));process.exitCode=1});
