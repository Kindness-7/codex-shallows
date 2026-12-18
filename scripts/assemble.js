// Pure bundler, shared by macOS JavaScriptCore and Node. No imports, file
// access, shell execution or evaluation of scene code happen in this step.
function assemble(input) {
  const get=path=>{
    if(typeof input[path]!=='string')throw new Error('Missing source file: '+path);
    return input[path];
  };
  const web=name=>get('src/web/'+name);
  const includes=['world','mesh','shaders','render','landscape','gesture','engine'];
  const code=includes.map(id=>web(id+'.mjs')
    .replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
  const folders=new Set();
  for(const path of Object.keys(input)) {
    const match=/^src\/scenes\/([^/]+)\/(?:scene\.json|scene\.mjs)$/.exec(path);
    if(match)folders.add(match[1]);
  }
  const entries=Array.from(folders).map(id=>{
    const path='src/scenes/'+id+'/';
    const spec=JSON.parse(get(path+'scene.json'));
    if(!/^[a-z][a-z0-9-]{0,35}$/.test(id)||spec.id!==id||!Number.isInteger(spec.order)||
        ['name','description','action','hint','densityLabel'].some(k=>typeof spec[k]!=='string'||!spec[k].trim()))
      throw new Error('Invalid scene manifest: '+path+'scene.json');
    if((id==='photo')!==(spec.template===true))
      throw new Error('Only the local photo template can have template: true');
    if(spec.asset&&!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(spec.asset))
      throw new Error('Invalid local image name: '+path+'scene.json');
    const source=spec.asset?'data:image/'+spec.asset.split('.').pop().replace('jpg','jpeg')+';base64,'+get('assets/'+spec.asset):null;
    const body=get(path+'scene.mjs').replace(/^export /gm,'');
    if(!/function\s+create\s*\(/.test(body))throw new Error('Missing create() in '+path+'scene.mjs');
    return {spec,source,body};
  }).sort((a,b)=>a.spec.order-b.spec.order||(a.spec.id<b.spec.id?-1:1));
  if(!folders.has('photo')||!folders.has('shallows')||entries[0].spec.template)
    throw new Error('The catalog requires a default scene, shallows and the photo template.');
  const metadata=JSON.stringify(entries.map(e=>e.spec),null,2);
  const catalog='const sceneCatalog=[\n'+entries.map(({spec,source,body})=>
    'Object.freeze({...'+JSON.stringify(spec)+',source:'+JSON.stringify(source)+',create:(()=>{\n'+body+'\nreturn create;})()})'
  ).join(',\n')+'\n];';
  const bundle=code+'\n'+catalog+'\n';
  const script=text=>'(async()=>{\n"use strict";\n'+text+'\n})()';
  const covers={};
  for(const {spec} of entries){
    const image=input['assets/covers/'+spec.id+'.jpg'];
    if(image)covers[spec.id]='data:image/jpeg;base64,'+image;
  }
  function page(html,js) {
    const arcade=js==='studio.js'?web('rogue.mjs').replace('export function createRun','function createRun')+'\n'+web('arcade.js'):'';
    const main=web(js).replace('/* ARCADE */',()=>arcade).replace('/* COVERS */',()=>JSON.stringify(covers));
    const payload=script(bundle+main).replace(/<\/script/gi,'<\\/script');
    return web(html).replace('/* CSS */',()=>web('studio.css')).replace('/* SOURCE */',()=>payload);
  }
  return {
    '浅海.html':page('index.html','ui.js'),
    '场景库.html':page('studio.html','studio.js'),
    '.build/background.js':script(bundle+web('background.js')),
    '.build/scenes.json':metadata
  };
}
if(typeof module!=='undefined')module.exports=assemble;
