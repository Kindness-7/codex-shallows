// Pre-render a still from each built-in scene once, at development time.
// No screen recording, user profile or network access is involved.
const {chromium}=require('playwright');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:require('./browser.cjs'),
  args:['--disable-background-networking','--disable-extensions']});
try{
  const p=await b.newPage({viewport:{width:860,height:625},reducedMotion:'reduce'});
  p.setDefaultTimeout(120000);
  await p.goto(pathToFileURL(resolve('场景库.html')).href+'#render-covers',{waitUntil:'domcontentloaded'});
  const ids=JSON.parse(readFileSync('.build/scenes.json','utf8')).filter(s=>!s.template).map(s=>s.id);
  mkdirSync('assets/covers',{recursive:true});
  for(const id of ids) {
    const sel='button[data-id="'+id+'"] img';
    await p.waitForFunction(selector=>document.querySelector(selector)?.src.startsWith('data:image/jpeg;'),sel);
    const jpg=await p.locator(sel).getAttribute('src');
    writeFileSync('assets/covers/'+id+'.jpg',Buffer.from(jpg.split(',')[1],'base64'));
    console.log('Generated',id);
  }
}finally{await b.close();}
})().catch(e=>{console.error(String(e).slice(0,360));process.exitCode=1;});
