import {TapGesture} from './gesture.mjs';

// Every renderer uses the same lifecycle in the mini preview, the gallery,
// the transparent panel and the Codex renderer. Only this layer owns input,
// animation frames and cancellation. Scene code never needs the host DOM.
export async function createStage(canvas, catalog, options={}, report=()=>{}) {
  const less=matchMedia('(prefers-reduced-motion: reduce)');
  const prefs=Object.assign({mode:0,strength:1,density:1,interactive:true,paused:less.matches,
    visible:true,dark:matchMedia('(prefers-color-scheme: dark)').matches,
    reading:0,sidebar:.18,left:.31,right:.87,fps:60,speed:1,scene:'shallows',photo:''},options);
  const gesture=new TapGesture();
  let active=null,activeKey='',loadingKey='',generation=0,queued=null;
  let raf=0,stamp=0,due=0,disposed=false,lost=false,dirty=true,paintCount=0;
  let width=0,height=0;
  const abort=new AbortController();
  const listen=(el,name,fn,extra={})=>el.addEventListener(name,fn,{passive:true,signal:abort.signal,...extra});
  const getSize=()=>{
    const rect=canvas.getBoundingClientRect();
    return [Math.max(1,Math.round(rect.width||innerWidth)),Math.max(1,Math.round(rect.height||innerHeight))];
  };
  const measure=()=>{
    const [w,h]=getSize();
    if(width===w && height===h) return;
    width=w;height=h;
    gesture.reset();
    active?.resize(width,height);
    dirty=true;due=0;schedule();
  };
  [width,height]=getSize();

  function running() {
    return prefs.visible && !document.hidden && !lost && !disposed;
  }
  function schedule() {
    if(!raf && active && running() && (!prefs.paused || dirty)) raf=requestAnimationFrame(frame);
  }
  function frame(now) {
    raf=0;
    if(!running() || !active) return;
    if(!dirty && now+1<due) {schedule();return;}
    const interval=1000/prefs.fps;
    due=due<now-interval?now+interval:due+interval;
    let dt=(stamp?Math.min(.1,(now-stamp)/1000):0);
    stamp=now;
    if(!prefs.paused) while(dt>1e-7) {
      const h=Math.min(1/30,dt);
      active.step(h,prefs.speed);
      dt-=h;
    }
    active.draw(prefs);
    dirty=false;paintCount++;
    schedule();
  }
  function resetClock() {
    if(raf) cancelAnimationFrame(raf);
    dirty=true;raf=0;stamp=0;due=0;
  }
  async function activate(force=false) {
    const spec=catalog.find(c=>c.id===prefs.scene) || catalog[0];
    const key=spec.id+'@'+(spec.template?prefs.photoID||'':'');
    if(!force && key===loadingKey) return queued;
    if(!force && activeKey===key && active) {if(loadingKey){generation++;loadingKey='';} return;}
    const request=++generation;
    loadingKey=key;
    try {
      const source=spec.template?prefs.photo:spec.source;
      if(spec.template && !source?.startsWith('data:image/')) throw Error('这张图片无法读取');
      let image=null;
      if(source) {
        image=new Image();
        image.src=source;
        await image.decode();
      }
      if(disposed || request!==generation) return;
      const instance=await spec.create({canvas,width,height,image});
      if(disposed || request!==generation) {instance.destroy();return;}
      active?.destroy();
      active=instance;activeKey=key;
      active.resize(width,height);
      active.configure(prefs);
      gesture.reset();resetClock();schedule();
    } finally {
      if(request===generation) loadingKey='';
    }
  }
  function update(changes) {
    if(disposed) return;
    const wasPaused=prefs.paused,wasVisible=prefs.visible,oldFPS=prefs.fps;
    Object.assign(prefs,changes);
    if('density' in changes || 'speed' in changes) active?.configure(prefs);
    if(!prefs.interactive || !prefs.visible || prefs.paused) {
      gesture.reset();
      active?.clear();
    }
    if(wasPaused!==prefs.paused || wasVisible!==prefs.visible || oldFPS!==prefs.fps) resetClock();
    if('scene' in changes || 'photoID' in changes) queued=activate().catch(e=>report(e.message));
    dirty=true;schedule();
  }
  function point(x,y,click=false) {
    if(!click || !running() || !prefs.interactive || prefs.paused ||
       !Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>width||y>height) return;
    active?.tap(x,y);
  }
  const observer=new ResizeObserver(measure);
  observer.observe(canvas);
  function destroy() {
    disposed=true;generation++;
    observer.disconnect();abort.abort();resetClock();
    active?.destroy();active=null;
  }
  listen(window,'resize',measure);
  listen(less,'change',e=>{if(e.matches) update({paused:true});});
  listen(document,'visibilitychange',()=>{
    resetClock(); gesture.reset();
    if(document.hidden) active?.clear(); else schedule();
  });
  if(prefs.mode!==1) {
    const input=prefs.mode===2?window:canvas;
    const down=e=>{
      if(!e.isPrimary||e.button!==0||!prefs.interactive||prefs.paused) {gesture.reset();return;}
      if(prefs.mode===2 && e.target?.closest?.('input,textarea,select,button,a,[role="button"],[contenteditable="true"],[role="menu"],[role="dialog"]'))return;
      gesture.start(e.clientX,e.clientY,e.timeStamp,e.pointerId);
    };
    listen(input,'pointerdown',down);
    listen(window,'pointermove',e=>{
      if(gesture.origin)gesture.move(e.clientX,e.clientY,e.pointerId);
    });
    listen(window,'pointerup',e=>{
      if(!gesture.end(e.clientX,e.clientY,e.timeStamp,e.pointerId) || e.button!==0 || !e.isPrimary) return;
      if(prefs.mode===0 && e.target!==canvas)return;
      const rect=canvas.getBoundingClientRect();
      point(e.clientX-rect.left,e.clientY-rect.top,true);
    });
    // A toolbar button blurs between pointerdown and pointerup when clicking
    // the preview. Only leaving the whole window should cancel that tap.
    listen(window,'blur',()=>gesture.reset());
    for(const name of ['pointercancel','wheel','dragstart','scroll']) listen(window,name,()=>gesture.reset(),{capture:true});
  }
  listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;resetClock();},{passive:false});
  listen(canvas,'webglcontextrestored',()=>{
    lost=false;
    activate(true).catch(e=>report(e.message));
  });
  try {await activate();} catch(e) {destroy();throw e;}
  return {update,point,destroy,clearPointer:()=>gesture.reset(),
    status:()=>({paused:prefs.paused,interactive:prefs.interactive,visible:running(),frames:paintCount,mode:prefs.mode,
      moving:!prefs.paused&&running(),scene:activeKey.split('@')[0],width,height,
      fish:0,waves:0,...active?.stats?.()})};
}
