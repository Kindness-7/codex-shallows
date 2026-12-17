// Verify automatic discovery using a disposable copy, without touching the
// working scene library or the user's signed application.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'shallows-template-'));
  let b;
  try {
    for(const dir of ['src','assets','scripts','examples'])fs.cpSync(dir,path.join(temp,dir),{recursive:true});
    const run=(file,...args)=>execFileSync(process.execPath,['scripts/'+file,...args],{cwd:temp,stdio:'pipe'});
    run('new-scene.mjs','test-morning-mist','晨雾');
    assert.throws(()=>run('new-scene.mjs','test-morning-mist','第二份'));
    assert.throws(()=>run('new-scene.mjs','../other','无效路径'));
    run('build.mjs');
    const manifest=JSON.parse(fs.readFileSync(path.join(temp,'.build/scenes.json')));
    assert.ok(manifest.some(s=>s.id==='test-morning-mist'));
    b=await chromium.launch({headless:true,executablePath:require('../scripts/browser.cjs')});
    const p=await b.newPage({viewport:{width:930,height:635}});
    p.setDefaultTimeout(90000);
    await p.goto(pathToFileURL(path.join(temp,'场景库.html')).href,{waitUntil:'domcontentloaded'});
    await p.locator('[data-id=test-morning-mist]').click();
    await p.waitForFunction(()=>window.shallowsStudio?.status()?.scene==='test-morning-mist');
    assert.equal(await p.innerText('#name'),'晨雾');
    assert.equal(await p.innerText('#densityLabel'),'雾气浓度');
    assert.ok(await p.locator('#error').isHidden());
    await p.locator('#picture').click({position:{x:90,y:120}});
    assert.equal(await p.evaluate(()=>window.shallowsStudio.status().effect),true);
    console.log('PASS: generated scene loads without editing the main app, gallery, or menu definitions');
  }finally{await b?.close();fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(String(e).slice(0,420));process.exitCode=1});
