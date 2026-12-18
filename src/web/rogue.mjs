// Logical arena coordinates stay independent of screen size.
export function createRun(fish,random=Math.random) {
  const pick=n=>Math.floor(random()*n);
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const hero={x:480,y:292,r:fish?20:19,hp:fish?6:8,max:fish?6:8,speed:212,inv:0,face:1,
    power:1,rate:1,magnet:80,crit:.06,armor:0,reach:0,growth:1,thorns:0};
  const s={fish,hero,phase:'play',wave:1,time:0,kills:0,coins:0,xp:0,goal:6,level:1,
    enemies:[],shots:[],drops:[],sparks:[],gear:[],cards:[],build:[],dash:0,boost:0,
    count:0,quota:8,boss:null,rerolls:0};
  const weapons=[
    ['豌豆炮','快速连射',.34,3,1],['散花筒','近距离三连发',.92,2,3],
    ['萝卜弩','重击穿透',1.15,6,1],['蜂蜜弹','命中后减速',.65,3,1]
  ];
  function equip(i) {
    const [name,,delay,damage,n]=weapons[i];
    s.gear.push({name,i,delay,damage,n,cool:0});
  }
  if(!fish)equip(0);
  const perks=[
    ['厚实一点','生命上限 +2，恢复 2',()=>{hero.hp+=2;hero.max+=2}],
    ['轻快脚步','移动速度 +15%',()=>hero.speed*=1.15],
    ['幸运护符','闪避概率 +12%',()=>hero.armor+=.12,()=>hero.armor<.48],
    ['紧急补给','恢复 4 点生命',()=>hero.hp=Math.min(hero.max,hero.hp+4),()=>hero.hp<hero.max-1],
    ...(fish?[
      ['大胃王','永久长大 4 点',()=>hero.r+=4],
      ['超强消化','吞噬成长 +50%',()=>hero.growth+=.5],
      ['一口闷','吞噬范围 +9',()=>hero.reach+=9],
      ['滑溜溜','受伤无敌时间 +0.5 秒',()=>hero.thorns+=.5]
    ]:[
      ['辣椒粉','所有武器伤害 +35%',()=>hero.power+=.35],
      ['发条','所有武器攻速 +25%',()=>hero.rate+=.25],
      ['吸铁石','材料吸取范围 +65',()=>hero.magnet+=65],
      ['一击入魂','暴击率 +15%',()=>hero.crit+=.15,()=>hero.crit<.85],
      ['刺刺背心','碰撞反伤 +8',()=>hero.thorns+=8]
    ])
  ];
  function offer(shop=false) {
    s.phase=shop?'shop':'draft';
    const pool=perks.filter(v=>!v[3]||v[3]()).map(([name,desc,apply])=>({name,desc,apply,cost:shop?9:0}));
    const guns=weapons.map(([name,desc],i)=>({name,desc,apply:()=>equip(i),cost:6+i,gun:true}));
    s.cards=[];
    if(shop && s.gear.length<6)s.cards.push(guns.splice(pick(4),1)[0]);
    if(shop && s.gear.length<6)pool.push(...guns);
    while(s.cards.length<3)s.cards.push(pool.splice(pick(pool.length),1)[0]);
  }
  function level() {
    if(s.xp<s.goal)return;
    s.xp-=s.goal;s.goal+=fish?3:4;s.level++;offer();
  }
  s.choose=i=>{
    const item=s.cards[i],shop=s.phase==='shop';
    if(!item||(!shop&&s.phase!=='draft')||item.cost>s.coins||item.sold)return;
    s.coins-=item.cost;item.apply();item.sold=true;s.build.push(item.name);
    if(shop && s.gear.length===6)for(const c of s.cards)if(c.gun)c.sold=true;
    if(!shop){s.phase='play';level()}
  };
  s.reroll=()=>{
    if(s.phase!=='shop'||s.coins<2+s.rerolls)return;
    s.coins-=2+s.rerolls++;offer(true);
  };
  let spawn=0,fire=0;
  function enemy(boss=false,initial=false) {
    const side=pick(fish?2:4),w=s.wave;
    let x=side<2?(side?1000:-40):random()*960,y=side<2?85+random()*395:(side===2?12:579);
    if(initial){x=side?670+random()*240:50+random()*240;y=105+random()*365}
    const kind=boss?3:pick(w===1?2:3);
    const r=boss?(fish?hero.r+10:43):fish?
      (random()<.69?Math.max(9,hero.r-7-pick(13)):hero.r+3+pick(10)):[14,18,23][kind];
    const hp=boss?150:1+w*1.2+kind*1.4;
    const e={x,y,r,kind,hp,max:hp,slow:0,hit:0,seed:random()*6,
      speed:boss?57:fish?62+random()*52+w*6:45+9*w+random()*23-kind*10,face:x<480?1:-1};
    if(boss)s.boss=e;
    s.enemies.push(e);
  }
  function wave() {
    s.time=0;s.count=0;s.quota=6+s.wave*2;s.rerolls=0;
    s.boss=null;s.enemies=[];s.shots=[];s.drops=[];s.phase='play';
    spawn=.5;fire=2;hero.inv=1;hero.x=480;hero.y=292;
    for(let i=0;i<(fish?10:4);i++)enemy(false,true);
    if(s.wave===5)enemy(true);
  }
  s.next=()=>{
    if(s.phase!=='shop'&&s.phase!=='rest')return;
    s.wave++;hero.hp=Math.min(hero.max,hero.hp+1);wave();
  };
  wave();
  function burst(e,color) {
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      s.sparks.push({x:e.x,y:e.y,vx:Math.cos(a)*84,vy:Math.sin(a)*84,life:.32,color});
    }
  }
  function hurt(e) {
    if(hero.inv>0)return;
    hero.inv=1.15+(fish?hero.thorns:0);
    if(random()<hero.armor){burst(hero,'#ffffff');return}
    hero.hp--;burst(hero,'#ff7264');
    if(!fish&&e)e.hp-=hero.thorns;
    if(hero.hp<=0)s.phase='lost';
  }
  function shoot(e,a,speed,damage,kind,hostile=false) {
    s.shots.push({x:e.x,y:e.y,vx:speed*Math.cos(a),vy:speed*Math.sin(a),
      damage,kind,hostile,life:2,hits:new Set()});
  }
  function combat(dt) {
    let target=null;
    for(const e of s.enemies)if(!target||dist(e,hero)<dist(target,hero))target=e;
    for(const gun of s.gear) {
      gun.cool-=dt*hero.rate;
      if(!target||gun.cool>0)continue;
      gun.cool=gun.delay;
      const a=Math.atan2(target.y-hero.y,target.x-hero.x);
      for(let i=0;i<gun.n;i++)shoot(hero,a+(i-(gun.n-1)/2)*.24,490,
        gun.damage*hero.power*(random()<hero.crit?2:1),gun.i);
    }
    if(s.boss && (fire-=dt)<=0) {
      fire=2.2;
      for(let i=0;i<10;i++)shoot(s.boss,i*Math.PI/5+s.time,115,1,0,true);
    }
    for(const b of s.shots) {
      b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(b.hostile){if(dist(hero,b)<hero.r+5){hurt();b.life=0}continue}
      for(const e of s.enemies) {
        if(e.hp<=0||b.hits.has(e)||dist(e,b)>e.r+5)continue;
        e.hp-=b.damage;e.hit=.09;b.hits.add(e);
        if(b.kind===3)e.slow=2;
        if(b.kind!==2){b.life=0;break}
      }
    }
    s.shots=s.shots.filter(b=>b.life>0);
    s.drops=s.drops.filter(d=>{
      const n=dist(hero,d);
      if(n<hero.r+10){s.xp++;s.coins++;return false}
      if(n<hero.magnet){d.x+=(hero.x-d.x)*dt*10;d.y+=(hero.y-d.y)*dt*10}
      return true;
    });
  }
  s.tick=(dt,dx,dy,dash=false)=>{
    if(s.phase!=='play')return;
    s.time+=dt;hero.inv-=dt;s.dash=Math.max(0,s.dash-dt);s.boost-=dt;
    if(dash&&!s.dash){s.dash=3;s.boost=.19;hero.inv=Math.max(hero.inv,.23)}
    const step=dt*hero.speed*(s.boost>0?3:1)/Math.max(1,Math.hypot(dx,dy));
    hero.x=clamp(hero.x+dx*step,hero.r,960-hero.r);
    hero.y=clamp(hero.y+dy*step,62+hero.r,540-hero.r);
    if(dx)hero.face=Math.sign(dx);
    if((spawn-=dt)<=0) {
      spawn=fish?.48:1/(.84+s.wave*.42);
      if(s.enemies.length<(fish?18:65))enemy();
    }
    if(!fish)combat(dt);
    s.enemies=s.enemies.filter(e=>{
      e.slow-=dt;e.hit-=dt;
      const d=dist(hero,e)||1,move=dt*e.speed*(e.slow>0?.48:1);
      if(fish&&e!==s.boss) {
        e.x+=move*e.face;e.y+=dt*24*Math.sin(s.time*2+e.seed);
        if(e.x< -100||e.x>1060)return false;
      } else {
        e.face=hero.x>e.x?1:-1;
        e.x+=(hero.x-e.x)*move/d;e.y+=(hero.y-e.y)*move/d;
      }
      const edible=fish&&hero.r>e.r;
      if(d<(hero.r+e.r)*.82+(edible?hero.reach:0)&&e.hp>0) {
        if(edible)e.hp=0;else hurt(e);
      }
      if(e.hp>0)return true;
      burst(e,fish?'#ffed97':'#ffeae2');s.kills++;s.count++;
      if(fish){hero.r+=.59*hero.growth;s.xp++}
      else s.drops.push({x:e.x,y:e.y});
      if(e===s.boss)s.boss=null;
      return false;
    });
    s.sparks=s.sparks.filter(p=>{p.x+=dt*p.vx;p.y+=dt*p.vy;return (p.life-=dt)>0});
    if(s.phase==='lost')return;
    if(s.wave===5&&!s.boss){s.phase='won';return}
    level();
    if(s.phase!=='play'||s.wave===5)return;
    if(fish&&s.count>=s.quota)s.phase='rest';
    if(!fish&&s.time>=20){s.coins+=4;offer(true)}
  };
  return s;
}
