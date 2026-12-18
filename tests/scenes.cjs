// Compare actual pixels at the same simulation time. A click flag can turn
// true even when the fragment shader ignores tap events or fails to draw.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const sharp=require('sharp');
const fs=require('node:fs');

const testScenes=['tide','dunes','orbit','quack','toast','moo'];
const captureDir='.build/test-views';
const width=768,height=432;
const sampleKey=async (p,key,tap,settings={})=>p.evaluate(async({key,tap,settings,width,height})=>{
  const env=window.__shallowSea;
  env.update({scene:'evening'});
  await new Promise(r=>setTimeout(r,0));
  env.update({scene:key,visible:true,paused:false,density:1,speed:1,mode:0,interactive:true,...settings});
  await new Promise(r=>setTimeout(r,0));
  if(env.status().scene!==key)throw new Error('Failed to load '+key+' '+document.querySelector('#error').textContent);
  const canvas=document.querySelector('#water'),gl=canvas.getContext('webgl2');
  const render=window.renderTest;
  render(100);
  if(tap)env.point(.47*width,.44*height,true);
  for(let i=1;i<=8;i++)render(100+70*i);
  const pixels=canvas.toDataURL();
  const glError=gl.getError();
  return {data:pixels.split(',')[1],glError,status:env.status()};
},{key,tap,settings,width,height});

(async()=>{
  fs.mkdirSync(captureDir,{recursive:true});
  const browser=await chromium.launch({executablePath:require('../scripts/browser.cjs'),headless:true,
    args:['--disable-background-networking','--disable-extensions']});
  try {
    const p=await browser.newPage({viewport:{width,height},offline:true,deviceScaleFactor:1,reducedMotion:'no-preference'});
    const messages=[];
    p.on('pageerror',e=>messages.push(e.message));
    p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))messages.push('Unexpected request')});
    await p.addInitScript(()=>{
      const tasks=new Map();let counter=0;
      window.requestAnimationFrame=f=>{tasks.set(++counter,f);return counter;};
      window.cancelAnimationFrame=id=>tasks.delete(id);
      window.renderTest=ms=>{const pending=[...tasks.values()];tasks.clear();for(const f of pending)f(ms)};
    });
    await p.goto(pathToFileURL(resolve('浅海.html')).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!window.__shallowSea,null,{polling:50,timeout:60000});
    for(const key of testScenes){
      async function sample(tap,settings) {
        const frame=await sampleKey(p,key,tap,settings);
        assert.equal(frame.glError,0,key);
        const buf=Buffer.from(frame.data,'base64');
        if(!settings)fs.writeFileSync(captureDir+'/'+key+(tap?'-click':'')+'.png',buf);
        const pixels=await sharp(buf).ensureAlpha().raw().toBuffer();
        return {pixels,status:frame.status};
      }
      const calm=await sample(false);
      const clicked=await sample(true);
      const off=await sample(true,{interactive:false});
      assert.equal(calm.status.effect,false,key);
      assert.equal(clicked.status.effect,true,key);
      assert.equal(off.status.effect,false,key);
      assert.ok(calm.pixels.equals(off.pixels),'Disabled click still changes '+key);
      const overlay=await sample(false,{mode:1,strength:1.2});
      let count=0,minAlpha=255,maxAlpha=0;
      for(let i=0;i<calm.pixels.length;i+=4) {
        const delta=Math.max(...[0,1,2].map(k=>Math.abs(calm.pixels[i+k]-clicked.pixels[i+k])));
        if(delta>8)count++;
        minAlpha=Math.min(minAlpha,overlay.pixels[i+3]);
        maxAlpha=Math.max(maxAlpha,overlay.pixels[i+3]);
      }
      assert.ok(count>50,'Missing click feedback in '+key);
      assert.ok(minAlpha>0 && maxAlpha<135,'Overlay alpha out of range for '+key);
      const inApp=await sample(false,{mode:2,strength:1,dark:true,reading:1});
      assert.ok(!calm.pixels.equals(inApp.pixels),'Missing in-app compositing for '+key);
      console.log(key,'changed pixels',count,'alpha',minAlpha,maxAlpha);
    }
    assert.deepEqual(messages,[]);
    console.log('PASS: six interactive scenes with WebGL compositing and click suppression');
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,380),e.stack?.split('\n').slice(-3));process.exitCode=1});
