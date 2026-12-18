function pauseArcade(){arcadeUI.pause()}
const arcadeUI=(()=>{
  const modal=$('arcade'),canvas=modal.querySelector('canvas'),controls=$('arcadeControls');
  const g=canvas.getContext('2d'),ink='#203f4b',white='#fffcf0',coral='#ff806c',mint='#9de5cd';
  const ratio=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(960*ratio);canvas.height=Math.round(540*ratio);
  g.scale(canvas.width/960,canvas.height/540);
  const keys=new Set();
  let run,paused=false,aim=null,dash=false,last=0,raf=0,clock=0,dirty=true;
  const phase=()=>!run?'menu':paused?'pause':run.phase;
  const resetInput=()=>{keys.clear();aim=null;dash=false};
  function change(fn) {
    resetInput();fn();dirty=true;last=0;
    canvas.focus({preventScroll:true});
  }
  const begin=fish=>change(()=>{run=createRun(fish);paused=false});
  const menu=()=>change(()=>{run=null;paused=false});
  const pause=()=>{if(phase()==='play')change(()=>paused=true)};
  const resume=()=>change(()=>paused=false);
  function button(x,y,w,h,title,fn,style='',disabled=false,sub='',tag='') {
    const el=document.createElement('button');
    el.type='button';el.className=style;el.disabled=disabled;el.textContent=title;
    Object.assign(el.style,{left:x/9.6+'%',top:y/5.4+'%',width:w/9.6+'%',height:h/5.4+'%'});
    for(const [type,value] of [['span',sub],['b',tag]])if(value){
      const child=document.createElement(type);child.textContent=value;el.append(child);
    }
    el.onclick=()=>{if(fn===boost){boost();canvas.focus()}else change(fn)};controls.append(el);
  }
  function box(x,y,w,h,r,fill) {
    g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  function oval(x,y,w,h,color,line=0) {
    g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill();
    if(line){g.lineWidth=line;g.strokeStyle=ink;g.stroke()}
  }
  function path(d,fill,line=0) {
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(line){g.lineWidth=line;g.strokeStyle=ink;g.stroke(p)}
  }
  function label(str,x,y,size=18,color=ink,align='center',weight=700) {
    g.fillStyle=color;g.textAlign=align;g.textBaseline='middle';
    g.font=weight+' '+size+'px -apple-system,"PingFang SC",sans-serif';g.fillText(str,x,y);
  }
  function actor(x,y,r,fish,role,face=1,kind=0) {
    g.save();g.translate(x,y);g.scale(r/30*face,r/30);g.lineJoin=g.lineCap='round';
    const fill=role==='hero'?(fish?'#ffce56':'#f8be78'):role==='snack'?mint:
      role==='boss'?'#b597ef':[coral,'#f997b3','#c199ee'][kind%3];
    if(fish) {
      g.save();g.rotate(.15*Math.sin(clock*7+x*.03));
      path('M-18 0 Q-50 -32 -40 -3 Q-50 31 -18 0Z',fill,2.5);g.restore();
      path('M-16 -14 Q-17 -37 9 -17Z',fill,2.5);
      oval(0,0,30,22,fill,2.5);
      path('M-16 4 Q-2 -5 -6 12 Q-14 13 -16 4Z',white,1.8);
      oval(11,-3,6,8,white,2);oval(13,-3,2.8,4,ink);oval(8,7,5,2.5,'#f58779');
      path(role==='danger'?'M4 -13 L17 -9 M19 9 Q23 5 27 8':'M18 6 Q22 12 27 5',null,2);
    } else {
      const kick=3*Math.sin(clock*10+x*.05);
      oval(-11,24+kick,7,5,ink);oval(11,24-kick,7,5,ink);
      if(role==='hero'){
        path('M0 -23 Q-24 -25 -18 -39 Q0 -40 0 -23 Q1 -43 18 -39 Q19 -26 0 -23Z','#74cb83',2.4);
        path('M-26 -1 C-24 -36 21 -37 24 -6 C41 34 -39 37 -26 -1Z',fill,2.5);
        oval(-15,-13,3,2,'#bc7d4e');oval(-9,-17,2,1.5,'#bc7d4e');
      } else {
        path('M-28 10 Q-31 -20 -12 -21 L-4 -30 L3 -21 Q29 -24 28 11 Q31 32 0 23 Q-31 31 -28 10Z',fill,2.5);
        path('M-16 -10 L-6 -6 M6 -6 L16 -10',null,3);
      }
      for(const a of [-1,1]){oval(a*10,0,3.2,5,ink);oval(a*16,7,5,2.5,'#ee7c71')}
      path('M-5 6 Q0 13 5 6',null,2.3);
    }
    if(role==='boss')path('M-14 -25 L-20 -42 L-7 -35 L0 -48 L7 -35 L20 -42 L14 -25Z','#ffdb59',2);
    g.restore();
  }
  function gun(x,y,a,i,scale=1) {
    g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);
    box(-7,-6,24,12,4,ink);box(-5,-4,17,8,3,['#8de38b',coral,'#ffc955','#aa9aff'][i]);
    oval(-4,0,6,6,white,2);g.restore();
  }
  function field(fish) {
    const grad=g.createLinearGradient(0,0,0,540);
    grad.addColorStop(0,fish?'#ccf5ed':'#fff3ce');grad.addColorStop(1,fish?'#68c9d1':'#ecd59c');
    g.fillStyle=grad;g.fillRect(0,0,960,540);
    for(let i=0;i<46;i++){
      const x=i*137.2%970,y=fish?540-(i*77+clock*10)%550:i*83%540;
      if(fish){oval(x,y,3+i%6,3+i%6,'#ffffff55');oval(x+1,y+1,2+i%6,2+i%6,'#7fd7d844')}
      else {oval(x,y,6,3,'#b68a4925');oval(x+9,y+4,3,2,'#b68a4925')}
    }
    for(let i=0;i<19;i++){
      g.save();g.translate(i*55,548);g.rotate(.12*Math.sin(i+clock));
      for(const a of [-.5,.1,.6]){
        g.save();g.rotate(a);oval(0,-13,8,14+(i%4)*6,fish?'#419c9d88':'#97ad6288');g.restore();
      }
      g.restore();
    }
  }
  function lobby() {
    box(0,0,960,540,0,'#fff9ed');
    label('浅海游乐场',48,51,30,ink,'left');
    label('每局五波  ·  随机成长  ·  一命到底',48,86,16,'#607572','left',500);
    for(const fish of [true,false]) {
      const x=fish?44:492;
      g.save();g.beginPath();g.roundRect(x,119,424,349,26);g.clip();
      g.save();g.translate(x-80,60);g.scale(.72,.82);field(fish);g.restore();
      const y=219+Math.sin(clock*2+(fish?0:2))*6;
      oval(x+205,286,62,8,'#14364d1a');
      if(fish){
        actor(x+84,188,19,true,'snack');actor(x+325,235,24,true,'snack',-1);
        actor(x+364,180,13,true,'snack',-1);
      }else{
        actor(x+78,242,24,false,'danger');actor(x+332,185,26,false,'danger',-1,2);
        gun(x+265,222,-.4,0,1.6);gun(x+139,212,2.7,1,1.4);
      }
      actor(x+202,y,fish?61:53,fish,'hero');
      box(x,311,424,157,0,'#fffdf8');
      label(fish?'一口一个':'发芽小队',x+23,342,25,ink,'left');
      label(fish?'吃薄荷色小鱼，躲开大鱼，最后吞掉鱼王。':'自动射击，捡材料，最多装备六把武器。',x+23,378,16,ink,'left',500);
      g.restore();
    }
    label('WASD / 方向键移动   ·   也可按住拖动   ·   空格冲刺   ·   P 暂停',480,506,16);
  }
  function arena() {
    const s=run,h=s.hero;
    field(s.fish);
    for(const d of s.drops){oval(d.x,d.y,7,7,'#32755c');oval(d.x,d.y-2,5,5,'#a1f58f')}
    for(const e of s.enemies){
      const edible=s.fish&&h.r>e.r;
      g.globalAlpha=e.hit>0?.5:1;
      actor(e.x,e.y,e.r,s.fish,e===s.boss?'boss':edible?'snack':'danger',e.face,e.kind);
      g.globalAlpha=1;
      if(e===s.boss)label(s.fish?(edible?'快吞！':'还差 '+(Math.floor(e.r-h.r)+1)):'果冻王',e.x,e.y-e.r*1.6-10,16);
    }
    for(const b of s.shots)oval(b.x,b.y,6,6,b.hostile?coral:'#fffdf5',2);
    if(h.inv>0)oval(h.x,h.y,h.r*1.35,h.r*1.35,'#ffffff88',1);
    actor(h.x,h.y,h.r,s.fish,'hero',h.face);
    s.gear.forEach((gunSpec,i)=>{
      const a=i*6.283/s.gear.length+clock*.9;
      gun(h.x+Math.cos(a)*30,h.y+Math.sin(a)*30,a,gunSpec.i);
    });
    for(const p of s.sparks)oval(p.x,p.y,12*p.life,12*p.life,p.color);
    box(12,10,936,48,17,white);
    label('♥ '+h.hp+'/'+h.max,31,32,18,'#ce4645','left');
    label('Lv.'+s.level,133,32,16);
    box(163,27,100,10,5,'#dae5df');box(163,27,100*s.xp/s.goal,10,5,'#229d8d');
    label('第 '+s.wave+' / 5 波',332,32,17);
    label(s.wave===5?(s.fish?'吞掉鱼王':'首领 '+Math.ceil(s.boss?.hp||0)+' HP'):
      s.fish?'吞噬 '+s.count+' / '+s.quota:'生存 '+Math.ceil(20-s.time)+' 秒',461,32,17);
    label(s.fish?'体型 '+h.r.toFixed(1):'材料 '+s.coins+' · 武器 '+s.gear.length,616,32,16);
    label(s.dash>0?s.dash.toFixed(1)+'s':'冲刺就绪',765,32,15,'#21776c');
    if(phase()==='play')return;
    box(0,0,960,540,0,'#16303a88');
    const state=phase();
    box(63,88,834,382,30,'#fff9ed');
    const title={draft:'升级啦，选一项！',shop:'补给小铺',rest:'吃饱了，继续长大！',pause:'休息一下',won:'首领已击败！',lost:'这局先到这里'}[state];
    label(title,480,134,29);
    const shop=state==='shop';
    label(shop?'材料 '+s.coins+'    ·    武器 '+s.gear.length+'/6    ·    过波奖励 +4':
      '第 '+s.wave+' 波    ·    '+(s.fish?'吞噬 ':'击败 ')+s.kills+'    ·    等级 '+s.level,480,175,17);
    if(!shop&&state!=='draft'){
      actor(480,248,40,s.fish,'hero');
      label(s.build.slice(-5).join('  ·  ')||'每次升级可以选择一种能力',480,322,17);
      label(state==='rest'?'下一波恢复 1 点生命':s.fish?'薄荷色可以吃，红色要躲开':'自动瞄准最近的敌人，靠近绿色材料即可拾取',480,354,16,'#557777');
    }else label(shop?s.gear.map(v=>v.name).join(' · '):'按 1 / 2 / 3 选择，本局持续生效',480,369,16);
  }
  const boost=()=>dash=true;
  function buttons() {
    controls.replaceChildren();
    const state=phase(),s=run;
    if(state==='menu') {
      button(838,29,78,38,'关闭',()=>modal.close());
      button(66,405,380,44,'开始吞噬',()=>begin(true),'primary');
      button(514,405,380,44,'开始生存',()=>begin(false),'primary');
    } else if(state==='play') {
      button(818,16,63,35,'冲刺',boost,'primary');
      button(885,16,56,35,'暂停',pause);
    } else if(state==='draft'||state==='shop') {
      s.cards.forEach((c,i)=>button(94+i*264,207,244,133,c.name,()=>s.choose(i),'card',
        c.sold||c.cost>s.coins,c.desc,c.sold?'已购':c.cost?c.cost+' 材料':'选择 '+(i+1)));
      if(state==='shop') {
        button(206,398,240,46,'刷新 · '+(2+s.rerolls)+' 材料',s.reroll,'',s.coins<2+s.rerolls);
        button(514,398,240,46,'下一波  +1 生命',s.next,'primary');
      }
    } else {
      button(212,390,242,48,'返回大厅',menu);
      button(506,390,242,48,state==='pause'?'继续游戏':state==='rest'?'下一波':'再来一局',
        state==='pause'?resume:state==='rest'?s.next:()=>begin(s.fish),'primary');
    }
    if(state!=='menu'&&state!=='play')button(810,106,66,36,'关闭',()=>modal.close());
  }
  function frame(now) {
    if(!modal.open)return;
    raf=requestAnimationFrame(frame);
    if(!model.inFront||document.hidden){last=0;return}
    const before=phase();
    if(!dirty&&before!=='play'&&before!=='menu')return;
    let dt=last?Math.min(.08,(now-last)/1000):0;last=now;clock+=dt;
    if(before==='play'){
      const held=(a,b)=>Number(keys.has(a)||keys.has(b));
      let x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
      let y=held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
      if(aim){x=(aim.x-run.hero.x)/18;y=(aim.y-run.hero.y)/18}
      while(dt>0){const h=Math.min(dt,1/60);run.tick(h,x,y,dash);dash=false;dt-=h}
      if(phase()!==before){resetInput();dirty=true}
    }
    if(run)arena();else lobby();
    if(dirty){buttons();dirty=false}
  }
  function point(e) {
    const b=canvas.getBoundingClientRect();
    aim={x:(e.clientX-b.left)*960/b.width,y:(e.clientY-b.top)*540/b.height};
  }
  canvas.onpointerdown=e=>{
    if(phase()!=='play')return;
    canvas.setPointerCapture(e.pointerId);point(e);
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))point(e)};
  canvas.onlostpointercapture=()=>aim=null;
  modal.onkeydown=e=>{
    if(e.code==='Escape')return;
    if(['KeyP','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
    if(e.repeat)return;
    if(e.code==='KeyP'){if(paused)resume();else pause();return}
    if(phase()==='draft'&&/^Digit[123]$/.test(e.code))change(()=>run.choose(Number(e.code.slice(-1))-1));
    if(phase()!=='play')return;
    keys.add(e.code);if(e.code==='Space')dash=true;
  };
  modal.onkeyup=e=>keys.delete(e.code);
  modal.oncancel=e=>{if(phase()==='play'){e.preventDefault();pause()}};
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  modal.onclose=()=>{pause();resetInput();cancelAnimationFrame(raf);stage?.update(prefs())};
  $('arcadeOpen').onclick=()=>{
    stage?.update({visible:false});modal.showModal();canvas.focus();dirty=true;last=0;
    raf=requestAnimationFrame(frame);
  };
  if(location.hash==='#arcade')$('arcadeOpen').click();
  return {pause};
})();
