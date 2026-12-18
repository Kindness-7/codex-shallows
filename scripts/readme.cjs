// Generate public demo images from a fictional workspace and our WebGL
// renderer. No desktop capture, live tabs, accounts, network or profile data.
const {chromium}=require('playwright');
const sharp=require('sharp');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
process.chdir(path.resolve(__dirname,'..'));
const icons={
 sidebar:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16"/>',
 sideRight:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M15 4v16"/>',
 down:'<path d="m7.5 10 4.5 4.5 4.5-4.5"/>',
 back:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
 bell:'<path d="M4 17c0-2.4 2.2-2.6 2.2-8a5.8 5.8 0 0 1 11.6 0c0 5.4 2.2 5.6 2.2 8ZM10 20q2 2.2 4 0"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 5 5"/>',
 edit:'<path d="M11 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-5M9 15l4-1 8-8a2.1 2.1 0 0 0-3-3l-8 8Z"/>',
 plug:'<path d="M8 3h3v4a2.5 2.5 0 0 0 5 0V3h3v6h1a2.5 2.5 0 0 1 0 5h-1v6H4v-6h1a2.5 2.5 0 1 0 0-5H4V3Z"/>',
 more:'<rect x="3" y="3" width="7" height="7" rx="2.5"/><rect x="14" y="3" width="7" height="7" rx="2.5"/><rect x="3" y="14" width="7" height="7" rx="2.5"/><rect x="14" y="14" width="7" height="7" rx="2.5"/>',
 folder:'<path d="M2 7a3 3 0 0 1 3-3h4l3 3h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3ZM2 10h20"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M10 4l1-2h2l1 2 2 1 2-1 2 2-1 2 1 2 2 1v2l-2 1-1 2 1 2-2 2-2-1-2 1-1 2h-2l-1-2-2-1-2 1-2-2 1-2-1-2-2-1v-2l2-1 1-2-1-2 2-2 2 1Z"/>',
 tune:'<path d="M3 6h2m6 0h10M3 18h10m6 0h2"/><circle cx="8" cy="6" r="3"/><circle cx="16" cy="18" r="3"/>',
 copy:'<rect x="3" y="8" width="13" height="13" rx="3"/><path d="M8 8V6a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-2"/>',
 dots:'<circle cx="4" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="20" cy="12" r="1"/>',
 plus:'<path d="M3.5 12h17M12 3.5v17"/>',up:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
 shield:'<path d="M12 2 3.5 5.2V11c0 4.8 3.2 8.1 8.5 11 5.3-2.9 8.5-6.2 8.5-11V5.2Z"/><path d="m8 12 3 3 5-6"/>'
};
const fixture=fs.readFileSync('scripts/preview-window.html','utf8')
  .replace(/<i([^<>]*) data-symbol="(\w+)"><\/i>/g,(_,attributes,key)=>{
    assert.ok(icons[key],key);
    return '<svg viewBox="0 0 24 24"'+attributes+'>'+icons[key]+'</svg>';
  });
const dir='docs/preview',width=1260,height=720;
const logging='.build/preview-audit';
fs.mkdirSync(logging,{recursive:true});fs.mkdirSync(dir,{recursive:true});
sharp.concurrency(3);
sharp.cache(false);
async function prepare(browser,theme,dpr=1,scene=null) {
  const page=await browser.newPage({viewport:scene?{width:588,height:336}:{width,height},deviceScaleFactor:dpr,reducedMotion:'no-preference',offline:true});
  page.setDefaultTimeout(120000);
  const url=pathToFileURL(path.resolve('浅海.html')).href;
  await page.route('**/*',route=>route.request().url()===url?route.continue():route.abort());
  await page.addInitScript(()=>{
    const queue=new Map();let id=0;
    window.requestAnimationFrame=f=>{queue.set(++id,f);return id};
    window.cancelAnimationFrame=k=>queue.delete(k);
    window.renderFrame=time=>{
      const frames=[...queue.values()];queue.clear();for(const f of frames)f(time);
    };
  });
  await page.goto(url+(scene?'#'+scene:''),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__shallowSea,null,{polling:70});
  if(scene) {
    assert.equal(await page.evaluate(()=>window.__shallowSea.status().scene),scene);
    return page;
  }
  await page.evaluate(async({fixture,theme})=>{
    document.documentElement.dataset.theme=theme;
    document.body.insertAdjacentHTML('afterbegin',fixture);
    const dark=theme==='dark';
    window.__shallowSea.update({mode:dark?2:1,dark,strength:dark?1:1.60,density:1,
      left:.247,right:.78,sidebar:.19,reading:1,speed:1,fps:60,paused:false,interactive:true});
    window.renderFrame(1);
    await document.fonts.ready;
  },{fixture,theme});
  const positions=await page.evaluate(()=>({
    lights:document.querySelectorAll('#demo .lights i').length,
    box:document.querySelector('#demo .box').getBoundingClientRect().bottom,
    settings:document.querySelector('#demo .settings').getBoundingClientRect().bottom,
    icons:document.querySelectorAll('#demo [data-symbol]').length,
    requests:performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).length
  }));
  assert.equal(positions.lights,3);
  assert.equal(positions.icons,0);
  assert.equal(positions.requests,0);
  assert.ok(Math.abs(positions.box-height+17)<2 && positions.settings>height-40,JSON.stringify(positions));
  const stats=await page.evaluate(()=>window.__shallowSea.status());
  assert.equal(stats.fish,174);
  assert.ok(stats.visible && stats.frames>0);
  return page;
}
async function step(page,frame,cursor) {
  return page.evaluate(({frame,cursor})=>{
    const t=frame/15,target=[803,294];
    const arrow=document.getElementById('tap-cursor');
    if(cursor) {
      const phase=Math.max(0,Math.min(1,(t-.42)/.92));
      const path=phase*phase*(3-2*phase);
      arrow.style.left=(target[0]+(1-path)*85)+'px';
      arrow.style.top=(target[1]+(1-path)*61)+'px';
      arrow.style.opacity=String(Math.max(0,Math.min(1,(t-.47)*6,(2.7-t)*4)));
      arrow.style.transform='scale('+((frame===22||frame===23) ? .79 : 1)+')';
    }
    if(frame===24)window.__shallowSea.point(...target,true);
    window.renderFrame(1+frame*1000/15);
    return window.__shallowSea.status().waves;
  },{frame,cursor});
}
async function still(browser,theme) {
  const p=await prepare(browser,theme,2);
  for(let i=1;i<=(theme==='light'?33:67);i++)await step(p,i,false);
  const img=await p.screenshot({type:'png'});
  await sharp(img).resize(1890,1080).jpeg({quality:94,mozjpeg:true,chromaSubsampling:'4:4:4'}).toFile(dir+'/codex-'+theme+'.jpg');
  await sharp(img).resize(1050).png().toFile(logging+'/'+theme+'.png');
  await p.close();
}
async function animate(browser){
  const frames=99,w=1050,h=600,bytes=w*h*3;
  const samples=Buffer.allocUnsafe(bytes*frames);
  const p=await prepare(browser,'light',1);
  for(let i=0;i<frames;i++){
    const waves=await step(p,i+1,true);
    if(i===5||i===60)assert.equal(waves,0);
    if(i===29)assert.equal(waves,1);
    const shot=await p.screenshot({type:'png'});
    const data=await sharp(shot).resize(w,h).removeAlpha().raw().toBuffer();
    assert.equal(data.length,bytes); data.copy(samples,i*bytes);
    if(i===0||i===32||i===85)fs.writeFileSync(logging+'/frame'+i+'.png',shot);
  }
  await p.close();
  const delays=Array.from({length:frames},(_,i)=>i%3===1?60:70);
  const data=await sharp(samples,{raw:{width:w,height:h*frames,channels:3,pageHeight:h}})
   .gif({loop:0,delay:delays,effort:5,dither:0.10,colours:256,interFrameMaxError:7,interPaletteMaxError:10})
   .toBuffer();
  const info=await sharp(data,{animated:true}).metadata();
  console.log('Animation',data.length,'bytes',info.pages,'frames',info.delay.reduce((a,b)=>a+b,0),'ms');
  assert.equal(info.pages,frames);
  assert.equal(info.delay.reduce((sum,ms)=>sum+ms,0),6600);
  fs.writeFileSync(dir+'/codex-shallows.gif',data);
}

async function mini(browser,scene) {
  const n=48,w=336,h=192,bytes=w*h*3;
  const raw=Buffer.allocUnsafe(n*bytes);
  const page=await prepare(browser,null,1,scene);
  for(let f=0;f<n;f++) {
    const encoded=await page.evaluate(({f,scene})=>{
      if(f===12) {
        const clicks={
          shallows:[360,130],aurora:[385,77],evening:[247,149],
          tide:[395,259],dunes:[245,208],orbit:[216,116],
          quack:[207,176],toast:[347,164],moo:[377,222]
        };
        window.__shallowSea.point(...(clicks[scene]||[294,168]),true);
      }
      window.renderFrame(1+80*f);
      return document.querySelector('#water').toDataURL('image/png').split(',')[1];
    },{f,scene});
    const rgb=await sharp(Buffer.from(encoded,'base64')).resize(w,h).removeAlpha().raw().toBuffer();
    assert.equal(rgb.length,bytes);
    rgb.copy(raw,f*bytes);
  }
  await page.close();
  const gif=await sharp(raw,{raw:{width:w,height:n*h,pageHeight:h,channels:3}})
    .gif({loop:0,delay:Array(n).fill(80),keepDuplicateFrames:true,colours:256,dither:.055,effort:3,interFrameMaxError:11,interPaletteMaxError:16}).toBuffer();
  const meta=await sharp(gif,{animated:true}).metadata();
  assert.equal(meta.pages,n);
  assert.equal(meta.delay.reduce((sum,ms)=>sum+ms,0),n*80);
  fs.writeFileSync(dir+'/'+scene+'.gif',gif);
  console.log(scene,meta.pages,'frames',gif.length,'bytes');
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:require('./browser.cjs'),
     args:['--disable-background-networking','--disable-extensions','--no-first-run']});
  try {
    const all=process.argv.length===2;
    if(all||process.argv.includes('--stills-only')){
      await still(browser,'light');await still(browser,'dark');console.log('Still previews ready.');
    }
    if(all||process.argv.includes('--animated-only'))await animate(browser);
    if(all||process.argv.includes('--covers-only')){
      const scenes=JSON.parse(fs.readFileSync('.build/scenes.json','utf8')).filter(s=>!s.template).map(s=>s.id);
      const requested=process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
      for(const id of requested)assert.ok(scenes.includes(id),'Unknown scene: '+id);
      for(const scene of requested.length?requested:scenes)await mini(browser,scene);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,420),e.stack?.split('\n').slice(-3));process.exitCode=1});
