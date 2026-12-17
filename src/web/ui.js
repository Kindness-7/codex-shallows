const get=id=>document.getElementById(id);
const host=window.webkit?.messageHandlers?.ocean;
const notify=data=>host?.postMessage(data);
const mode=host?1:0;
if(host) document.body.dataset.host='true';
function failure(message) {
  get('error').textContent=message;
  get('error').hidden=false;
  notify({state:'error',message:String(message).slice(0,200)});
}
const options=sceneCatalog.filter(s=>!s.template);
const current=options.find(s=>s.id===location.hash.slice(1))||options[0];
createStage(get('water'),sceneCatalog,{scene:current.id,mode,fps:host?30:60,visible:!host},failure).then(ocean=>{
  window.__shallowSea=ocean;
  if(host){notify({state:'ready'});return;}
  for(const spec of options)get('scene').add(new Option(spec.name,spec.id));
  function describe(spec) {
    get('scene').value=spec.id;
    get('name').textContent=spec.name;
    get('hint').textContent=spec.hint;
    get('densityName').textContent=spec.densityLabel;
    get('actionName').textContent=spec.action;
    get('water').setAttribute('aria-label',spec.description+spec.hint);
    document.title=spec.name+' · 浅海';
  }
  describe(current);
  get('scene').onchange=e=>{
    const spec=options.find(scene=>scene.id===e.target.value);
    describe(spec);ocean.update({scene:spec.id});
  };
  function panel(show) {
    get('panel').hidden=!show;
    get('gear').setAttribute('aria-expanded',String(show));
  }
  function label(){get('pause').textContent=ocean.status().paused?'继续播放':'暂停动画';}
  function pause(){ocean.update({paused:!ocean.status().paused});label();}
  label();
  get('gear').onclick=()=>panel(get('panel').hidden);
  get('water').addEventListener('pointerdown',()=>panel(false));
  get('interaction').onchange=e=>ocean.update({interactive:e.target.checked});
  get('density').onchange=e=>ocean.update({density:+e.target.value});
  get('pause').onclick=pause;
  if(!document.fullscreenEnabled)get('full').hidden=true;
  get('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    panel(false);
  };
  document.addEventListener('fullscreenchange',()=>get('full').textContent=document.fullscreenElement?'退出全屏':'全屏观赏');
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();pause();}
    if(e.key==='Escape')panel(false);
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',label);
}).catch(e=>failure(e.message));
