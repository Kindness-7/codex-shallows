// Runs only in an isolated renderer world in the Codex window launched by
// the companion. This is a private decoration layer. Host settings and files
// are never changed. Only structural attributes and geometry are inspected.
if(window!==window.top || location.protocol!=='app:' || location.hostname!=='-' ||
   !/^\/(index\.html)?$/.test(location.pathname) ||
   new URLSearchParams(location.search).get('initialRoute')?.startsWith('/avatar-overlay')) return 'unrelated';
if(window.__shallowSeaDisabled) return 'disabled';
if(window.__shallowSeaDesktop) return 'installed';
const doc=document, root=doc.documentElement;
const active=':not([hidden],[hidden] *,[data-app-shell-active-page="false"],[data-app-shell-active-page="false"] *)';
const mainSelector='main:is([data-app-shell-main-surface],.main-surface,[class*="MainContentSurface"])'+active;
const findMain=()=>doc.querySelector(mainSelector);
if(!doc.body || !findMain()) return 'waiting';
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
  html[data-ocean-ui] body {
    isolation:isolate;
    background:transparent!important;
  }
  html[data-ocean-ui] canvas[data-ocean-water] {
    position:fixed!important;inset:0!important; width:100vw!important; height:100vh!important;
    pointer-events:none!important; user-select:none!important; z-index:-1!important;
    display:block!important; margin:0!important; border:none!important;
  }
  html[data-ocean-ui] [data-ocean-clear],
  html[data-ocean-ui] main:is([data-app-shell-main-surface],.main-surface,[class*="MainContentSurface"]),
  html[data-ocean-ui] aside.app-shell-left-panel :is(nav,.sidebar-navigation),
  html[data-ocean-ui] main[data-ocean-clear] > header,
  html[data-ocean-ui] main[data-ocean-clear] [class*="MainContentTopFade"]:empty {
    background:transparent!important;
  }
  html[data-ocean-ui] {
    --ocean-panel:rgba(244,253,255,.46);
    --ocean-composer:rgba(249,253,255,.84);
    --ocean-border:rgba(1,69,86,.13);
  }
  html[data-ocean-ui="dark"] {
    --ocean-panel:rgba(4,29,47,.38);
    --ocean-composer:rgba(6,30,47,.80);
    --ocean-border:rgba(216,247,255,.18);
  }
  html[data-ocean-ui] aside.app-shell-left-panel[data-ocean-clear] {
    background:var(--ocean-panel)!important;
    border-color:var(--ocean-border)!important;
  }
  html[data-ocean-ui] main[data-ocean-clear] [class*="ComposerLayoutRoot"]:has([class*="ComposerLayoutBody"]) {
    background:transparent!important;
  }
  html[data-ocean-ui] main[data-ocean-clear] :is([class*="ComposerLayoutBody"],[data-composer-surface-variant][data-composer-radius-variant]:not(:has([class*="ComposerLayoutBody"]))) {
    background:var(--ocean-composer)!important;
    border-color:var(--ocean-border)!important;
  }
`);
const canvas=doc.createElement('canvas');
canvas.setAttribute('data-ocean-water',''); canvas.setAttribute('aria-hidden','true');canvas.inert=true;
canvas.hidden=true;
const abort=new AbortController();
const opts={signal:abort.signal,passive:true};
const settings={visible:true,interactive:true,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
  density:1,strength:1,fps:30};
let ocean=null, marked=new Set(), alive=true, refresh=0, interval=0, last='',broken=false;
function clearMarks() {
  root.removeAttribute('data-ocean-ui');
  for(const e of marked)e.removeAttribute('data-ocean-clear');
  marked.clear(); canvas.hidden=true;
}
function sync() {
  if(!alive || !ocean) return;
  const main=findMain();
  if (!settings.visible || !main || broken || doc.querySelector('[data-settings-panel-slug]'+active)) {
    if(last!=='idle') {clearMarks();ocean.update({visible:false});last='idle';}
    return;
  }
  const side=doc.querySelector('aside.app-shell-left-panel'+active);
  const thread=main.querySelector('.thread-scroll-container'+active);
  const home=main.querySelector('[role="main"]'+active);
  const composer=main.querySelector('[class*="ComposerLayoutRoot"]'+active);
  const content=main.querySelector('[class*="MarkdownRoot"]'+active);
  const sb=side?.getBoundingClientRect();
  const box=(composer||content||main).getBoundingClientRect();
  const sidebar=sb?Math.max(0,sb.right/innerWidth):0;
  const left=Math.max(sidebar,box.left/innerWidth);
  const right=Math.min(1,box.right/innerWidth);
  const reading=thread||content||!home?1:0;
  const dark=root.dataset.theme?root.dataset.theme==='dark':
    root.classList.contains('electron-dark')||(!root.classList.contains('electron-light')&&matchMedia('(prefers-color-scheme: dark)').matches);
  const next=new Set();
  function markTree(node) {
    for(let n=node;n&&n!==doc.body&&n!==root;n=n.parentElement) {
      if(n.matches('dialog,[role="dialog"],[role="menu"],pre,code'))break;
      next.add(n);
    }
  }
  markTree(side);markTree(main);markTree(home);markTree(thread);
  if(composer)markTree(composer.parentElement);
  for(const n of marked)if(!next.has(n))n.removeAttribute('data-ocean-clear');
  for(const n of next)if(!n.hasAttribute('data-ocean-clear'))n.setAttribute('data-ocean-clear','');
  marked=next;
  if(!canvas.isConnected)doc.body.append(canvas);
  canvas.hidden=false;
  const theme=dark?'dark':'light';
  if(root.dataset.oceanUi!==theme)root.dataset.oceanUi=theme;
  const config={...settings,dark,reading,sidebar,left,right,paused:settings.paused||!doc.hasFocus()};
  // A photo ID changes with its pixels. Avoid serializing a full JPEG on
  // the recurring layout check when there is no change to the composition.
  const key=JSON.stringify({...config,photo:undefined});
  if(last!==key){ocean.update(config);last=key;}
}
function soon() {
  clearTimeout(refresh);refresh=setTimeout(sync,80);
}
const observer=new MutationObserver(soon);
function destroy() {
  alive=false;observer.disconnect();abort.abort();
  clearTimeout(refresh);clearInterval(interval);
  clearMarks();ocean?.destroy();canvas.remove();
  doc.adoptedStyleSheets=doc.adoptedStyleSheets.filter(s=>s!==sheet);
  delete window.__shallowSeaDesktop;
}
try {
  ocean=await createStage(canvas,sceneCatalog,{...settings,visible:false,mode:2},()=>{broken=true;sync();});
  if(window.__shallowSeaDisabled) {destroy();return 'disabled';}
  doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
  observer.observe(root,{attributes:true,attributeFilter:['data-theme','class']});
  for(const name of ['resize','focus','blur','popstate','hashchange'])window.addEventListener(name,soon,opts);
  doc.addEventListener('visibilitychange',soon,opts);
  // A bounded structural check also catches page cache swaps and sidebar
  // changes without observing conversation text or streaming mutations.
  interval=setInterval(()=>{if(!doc.hidden && settings.visible)sync();},900);
  window.__shallowSeaDesktop={
    set(values){Object.assign(settings,values);sync();return !broken;},
    status(){return {...ocean.status(),mounted:canvas.isConnected&&!canvas.hidden,broken};},
    destroy
  };
  sync();
  return 'installed';
} catch(error) {
  destroy();
  return 'unavailable';
}
