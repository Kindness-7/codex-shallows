const $=id=>document.getElementById(id);
const host=window.webkit?.messageHandlers?.studio;
const post=(action,body={})=>host?.postMessage({action,...body});
const builtins=sceneCatalog.filter(s=>!s.template);
const photoType=sceneCatalog.find(s=>s.id==='photo');
const defaults=()=>({intensity:65,speed:10,density:2,interactive:true});
let model={id:builtins[0].id,profile:defaults(),visible:true,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
           economy:false,lowPower:false,mode:'browser',failure:'',inFront:true};
let stage,photos=[],loadedPhoto='',loadedID='',modePreview=false,removing='',toastTimer;
const sessionPhotos=new Map(),saved=new Map();
const precomputed=Object.assign({},/* COVERS */);
const covers=new Map(Object.entries(location.hash==='#render-covers'?{}:precomputed));
const colorMode=matchMedia('(prefers-color-scheme: dark)');
let previewDark=colorMode.matches;
const icons={
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4v.2"/>',
 up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',
 moon:'<path d="M20.5 14.8A9 9 0 0 1 9.2 3.5 9 9 0 1 0 20.5 14.8Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 pause:'<rect x="5.6" y="4" width="3.6" height="16" rx="1"/><rect x="14.8" y="4" width="3.6" height="16" rx="1"/>',
 play:'<path d="M6 4.4A1.1 1.1 0 0 1 7.7 3.5l12.1 7.6a1 1 0 0 1 0 1.8L7.7 20.5A1.1 1.1 0 0 1 6 19.6Z"/>',
 expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
 contract:'<path d="M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5"/>',
 left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',
 add:'<path d="M5 12h14M12 5v14"/>',
 reset:'<path d="M3.5 4.5v5h5m-5 0a8.5 8.5 0 1 1 .8 7.1"/>',
 opacity:'<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18Z"/>',
 speed:'<path d="M3.8 18a9.6 9.6 0 1 1 16.4 0M12 14l4.5-6"/> <circle cx="12" cy="14" r="1.5"/>',
 fish:'<path d="M7.5 12C11 5 17.5 5 22 12c-4.5 7-11 7-14.5 0ZM7.5 12 2 7.8v8.4L7.5 12Z"/><circle cx="17.5" cy="11.2" r=".55"/>',
 stars:'<path d="M10 3c0 6-2 8-8 9 6 1 8 3 8 9 1-6 3-8 9-9-6-1-8-3-9-9ZM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4"/>',
 birds:'<path d="M2 8c4 .2 7 2 10 7 2.5-4.7 6-6.5 10-7M2 13c4 .4 6 1.8 8 5"/>',
 tap:'<path d="M4 4.3 20 11l-7 1.9L10.7 20 4 4.3ZM14 14l6 6"/>',
 leaf:'<path d="M20 3C14 7 3 4 4 15c.5 6 8 7 12 3 4-4 4.5-10 4-15ZM3 21l11-11"/>',
 go:'<path d="M6 18 18 6M7 6h11v11"/>',
 cross:'<path d="M6 6l12 12M6 18 18 6"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v6m4-6v6"/>'
};
function drawIcon(target,name) {
  target.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[name]||icons.stars)+'</svg>';
  target.setAttribute('aria-hidden','true');
}
for(const i of document.querySelectorAll('i[data-icon]'))drawIcon(i,i.dataset.icon);
function iconButton(btn,name,title) {
  drawIcon(btn.querySelector('i'),name);
  btn.title=title;btn.setAttribute('aria-label',title);
}
function toast(message) {
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2650);
}
const scene=()=>builtins.find(s=>s.id===model.id)||photoType;
function error(message) {
  $('error').textContent=String(message).slice(0,140);
  $('error').hidden=!message;
}
function frameStyle() {
  const actual=host && model.mode==='integrated';
  $('paper').hidden=!modePreview;
  $('paper').classList.toggle('dark',previewDark);
  $('paper').classList.toggle('inApp',!!actual);
  $('viewer').dataset.mode=modePreview?'mock':'original';
  $('theme').hidden=!modePreview;
  $('original').setAttribute('aria-pressed',String(!modePreview));
  $('mock').setAttribute('aria-pressed',String(modePreview));
  drawIcon($('theme').querySelector('i'),previewDark?'sun':'moon');
}
function renderSettings() {
  const custom=photos.find(s=>s.id===model.id);
  const spec=scene(),p=model.profile;
  $('name').textContent=custom?.name||spec.name;
  $('desc').textContent=spec.description;
  $('picture').setAttribute('aria-label',spec.description+spec.hint);
  $('densityLabel').textContent=spec.densityLabel;
  $('actionName').textContent=spec.action;
  $('hint').textContent=spec.hint;
  drawIcon($('densityIcon'),spec.densityIcon||'stars');
  for(const name of ['speed','intensity']) {
    const field=$(name);
    field.value=String(p[name]);
    field.style.setProperty('--fill',((p[name]-Number(field.min))/(field.max-field.min)*100)+'%');
  }
  $('strengthValue').value=p.intensity+'%';
  $('speedValue').value=(p.speed/10).toFixed(1)+'×';
  for(const button of document.querySelectorAll('[data-level]')) button.setAttribute('aria-pressed',String(+button.dataset.level===p.density));
  $('interactive').checked=p.interactive;
  $('visible').checked=model.visible;
  $('economy').checked=model.economy;
  $('powerHint').textContent=model.lowPower?'系统低电量模式已将帧率限制为 15 帧。':'降低帧率，减少耗电。';
  iconButton($('pause'),model.paused?'play':'pause',model.paused?'继续播放':'暂停动画');
  for(const button of $('tiles').querySelectorAll('.pick'))button.setAttribute('aria-pressed',String(model.id===button.dataset.id));
  const labels={browser:'本地预览',waiting:'等待 Codex',overlay:'窗口模式',integrated:'应用内背景',launching:'正在连接'};
  $('status').textContent=model.failure?'连接提示':(labels[model.mode]||labels.browser);
  $('led').className=model.failure?'warning':!model.visible||model.mode==='waiting'?'idle':'';
  $('go').querySelector('span').textContent=!host?'放大预览':model.mode==='waiting'?'启动 Codex 并应用':!model.visible?'启用并查看背景':'在 Codex 中查看';
  $('go').disabled=model.mode==='launching';
  frameStyle();
}
function prefs() {
  const p=model.profile,s=scene();
  const style=modePreview?(model.mode==='integrated'?2:1):0;
  return {
    mode:style,dark:previewDark,visible:model.inFront&&!document.hidden&&!$('arcade').open,
    paused:model.paused,speed:p.speed/10,density:[.38,.68,1][p.density],
    strength:style===1?(.22+p.intensity*.0142):p.intensity*.01,
    fps:model.economy||model.lowPower?15:30,interactive:p.interactive,
    scene:s.id,photo:s.template?loadedPhoto:'',photoID:s.template?model.id:''
  };
}
function refresh() {
  renderSettings();
  if(scene().template && loadedID!==model.id) return;
  stage?.update(prefs());
}
function set(key,value) {
  const local=Object.hasOwn(defaults(),key);
  if(local)model.profile[key]=value;
  else model[key]=value;
  if(key==='intensity')modePreview=true;
  refresh();post('change',{key,value,id:model.id});
}
function select(id) {
  if(id===model.id)return;
  error('');
  if(host){post('select',{id});return;}
  saved.set(model.id,{...model.profile});
  model.id=id;model.profile={...(saved.get(id)||defaults())};
  loadedID=id;loadedPhoto=sessionPhotos.get(id)||'';
  refresh();reveal();
}
function reveal() {
  const tile=$('tiles').querySelector('[aria-pressed="true"]');
  if(tile)tile.parentElement.scrollIntoView({block:'nearest',inline:'nearest'});
}
function arrows() {
  const list=$('tiles'),extent=list.scrollWidth-list.clientWidth;
  $('prev').hidden=$('next').hidden=extent<4;
  $('prev').disabled=list.scrollLeft<3;$('next').disabled=list.scrollLeft>extent-3;
}
function gallery() {
  const list=$('tiles');
  const items=builtins.concat(photos);
  $('count').textContent=String(items.length);
  list.replaceChildren();
  for(const s of items) {
    const tile=document.createElement('div');tile.className='tile';
    const pick=document.createElement('button');
    pick.className='pick';pick.dataset.id=s.id;
    pick.setAttribute('aria-label',s.name);
    pick.setAttribute('aria-pressed',String(s.id===model.id));
    pick.onclick=()=>select(s.id);
    const card=document.createElement('span');card.className='thumbnail';
    const cover=document.createElement('img');cover.alt='';cover.draggable=false;
    const image=s.thumb||covers.get(s.id)||s.source;
    if(image)cover.src=image;
    const check=document.createElement('i');drawIcon(check,'check');check.className='check';
    card.append(cover,check);
    const caption=document.createElement('span');caption.className='tileName';caption.textContent=s.name;
    pick.append(card,caption);tile.append(pick);
    if(s.thumb) {
      const del=document.createElement('button');del.className='remove';
      del.title='移出场景库';del.setAttribute('aria-label','移出'+s.name);
      const icon=document.createElement('i');drawIcon(icon,'trash');del.append(icon);
      del.onclick=()=>{
        removing=s.id;
        $('removeText').textContent='将「'+s.name+'」从场景库移出，原始图片会保留。';
        $('removeBox').showModal();$('cancelRemove').focus();
      };
      tile.append(del);
    }
    list.append(tile);
  }
  requestAnimationFrame(()=>{reveal();arrows();});
}
// Use the real scene shaders for covers, with a single short-lived context.
async function createCovers() {
  const missing=builtins.filter(spec=>!covers.has(spec.id));
  if(!missing.length)return;
  const c=document.createElement('canvas');
  for(const spec of missing) {
    let instance;
    try {
      const image=spec.source?new Image():null;
      if(image){image.src=spec.source;await image.decode();}
      instance=await spec.create({canvas:c,width:426,height:236,image});
      instance.configure({density:.93,speed:1});
      instance.draw({mode:0,dark:false,strength:1,reading:0,left:0,right:1,sidebar:0,density:1});
      const data=c.toDataURL('image/jpeg',.9);
      covers.set(spec.id,data);
      const img=$('tiles').querySelector('[data-id="'+spec.id+'"] img');
      if(img)img.src=data;
    } catch { /* the viewer displays errors for unavailable scenes */ }
    finally {instance?.destroy();}
  }
  c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
}
function view(which){modePreview=which;refresh();}
function expand(flag) {
  document.body.classList.toggle('expanded',flag);
  iconButton($('expand'),flag?'contract':'expand',flag?'退出放大预览':'放大预览');
  $('expand').focus();
}
function details() {
  const box=$('detailsBody');box.replaceChildren();
  function note(title,text) {
    const h=document.createElement('h3');h.textContent=title;
    const p=document.createElement('p');p.textContent=text;
    box.append(h,p);
  }
  if(model.failure)note('当前状态',model.failure);
  if(!host)note('本地预览','此页面可离线体验场景，设置和导入的图片仅保留到关闭页面。在 Mac 应用「浅海 · Codex」中可以保存设置并把背景应用到 Codex。');
  else {
    note('窗口模式','打开浅海时如果 Codex 已经在运行，场景会以半透明背景显示，切换应用时自动隐藏。单击仍会执行原本的操作。');
    note('应用内背景','想要更浓的颜色，可以在任务结束后用 ⌘Q 退出 ChatGPT / Codex，再点「启动 Codex 并应用」。浅海通过本机私有管道为新开的窗口载入背景。');
    note('关闭窗口','关闭主界面后，小鱼图标仍留在菜单栏。选择「退出浅海」即可恢复。');
  }
  $('details').showModal();
}
$('dismiss').onclick=$('ok').onclick=()=>$('details').close();
$('mode').onclick=details;
$('original').onclick=()=>view(false);
$('mock').onclick=()=>view(true);
$('theme').onclick=()=>{previewDark=!previewDark;refresh();};
$('pause').onclick=()=>set('paused',!model.paused);
$('expand').onclick=()=>expand(!document.body.classList.contains('expanded'));
$('go').onclick=()=>host?post('view'):expand(true);
for(const k of ['visible','interactive','economy'])$(k).onchange=e=>set(k,e.target.checked);
for(const k of ['speed','intensity'])$(k).oninput=e=>set(k,Number(e.target.value));
for(const b of document.querySelectorAll('[data-level]'))b.onclick=()=>set('density',Number(b.dataset.level));
$('reset').onclick=()=>{
  model.profile=defaults();refresh();
  post('reset',{id:model.id});toast('已恢复当前场景的默认设置');
};
$('add').onclick=()=>host?post('add'):$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>30*1024*1024) {
    toast('请选择 30 MB 以内的 JPEG、PNG 或 WebP 图片');return;
  }
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    const makePhoto=max=>{
      const ratio=Math.min(1,max/Math.max(image.width,image.height));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(image.width*ratio));c.height=Math.max(1,Math.round(image.height*ratio));
      const ctx=c.getContext('2d');ctx.fillStyle='#253a47';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.91);
    };
    const id='local-'+crypto.randomUUID();
    photos.push({id,name:file.name.replace(/\.[^.]+$/,'').slice(0,45),thumb:makePhoto(484)});
    sessionPhotos.set(id,makePhoto(2560));gallery();select(id);toast('图片已加入本次预览');
  } catch {toast('图片无法读取，请尝试另一张。');}
  finally {URL.revokeObjectURL(url);}
};
$('cancelRemove').onclick=()=>$('removeBox').close();
$('confirmRemove').onclick=()=>{
  $('removeBox').close();
  if(host)post('remove',{id:removing});
  else {
    if(model.id===removing)select(builtins[0].id);
    photos=photos.filter(s=>s.id!==removing);saved.delete(removing);sessionPhotos.delete(removing);gallery();
  }
};
$('tiles').addEventListener('scroll',arrows,{passive:true});
new ResizeObserver(arrows).observe($('tiles'));
for(const id of ['prev','next'])$(id).onclick=()=>{
  $('tiles').scrollBy({left:$('tiles').clientWidth*(id==='prev'?-1:1),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape' && document.body.classList.contains('expanded'))expand(false);
  if(e.target.closest('.pick') && ['ArrowRight','ArrowLeft'].includes(e.key)) {
    const buttons=Array.from($('tiles').querySelectorAll('.pick'));
    const i=buttons.indexOf(e.target.closest('.pick'))+(e.key==='ArrowLeft'?-1:1);
    if(buttons[i]){buttons[i].focus();buttons[i].click();e.preventDefault();}
  }
  if(e.code==='Space' && e.target===document.body){e.preventDefault();set('paused',!model.paused);}
});
colorMode.addEventListener('change',e=>{previewDark=e.matches;refresh();});
document.body.classList.toggle('native',!!host);
$('enableRow').hidden=!host;
document.querySelector('.separator').hidden=!host;
window.shallowsStudio={
  receive(snapshot) {
    const changed=model.id!==snapshot.id;
    if(snapshot.photos){photos=snapshot.photos;delete snapshot.photos;gallery();}
    if(snapshot.photo){loadedPhoto=snapshot.photo;loadedID=snapshot.id;delete snapshot.photo;}
    if(changed){error('');if(!snapshot.id.startsWith('local-')){loadedID='';loadedPhoto='';}}
    model={...model,...snapshot};refresh();
    if(changed)requestAnimationFrame(reveal);
  },
  toast,
  status:()=>stage?.status(),
  visible(inFront){model.inFront=inFront;stage?.update({visible:inFront&&!$('arcade').open});if(!inFront)pauseArcade();}
};
/* ARCADE */
gallery();renderSettings();
if(host)post('ready');
try {
  stage=await createStage($('picture'),sceneCatalog,prefs(),error);
  refresh();
  await createCovers();
} catch(e) {error(e.message);}
