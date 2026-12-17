// Coordinates are expressed in CSS pixels, positive y is down. Fish use a
// shared arc-length course for direction, but never share a body or a clock.
const TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const mix = (a, b, k) => a + (b - a) * k;
const mod = (n, m) => (n % m + m) % m;
const angleDiff = (a, b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));

function seeded(seed) {
  return () => {
    seed |= 0;
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Keep the beach anchored and avoid stretching the seafloor in portrait.
// The shader and the navigation boundary use the very same crop.
function viewOfSea(w,h) {
  const transpose=w/h<.85;
  const ratio=transpose?h/w:w/h;
  const rx=Math.min(1,ratio/(1672/941)),ry=Math.min(1,(1672/941)/ratio);
  const ox=(1-rx)*.14,oy=(1-ry)*.24;
  const length=1-ox/.192-oy/.328;
  const bx=length*.192/rx,by=length*.328/ry;
  return {transpose,frame:[ox,oy,rx,ry],shoreX:(transpose?by:bx)*w,shoreY:(transpose?bx:by)*h};
}

// The upper-left corner is dry sand. Project moving targets to navigable water
// in screen space. Extra clearance accounts for the length of the animal.
function wet(x, y, view, pad = 0) {
  const nx = 1 / view.shoreX, ny = 1 / view.shoreY;
  const gap = (1.04 - x*nx - y*ny) / Math.hypot(nx,ny) + pad;
  if (gap > 0) {
    const a = gap / Math.hypot(nx,ny);
    x += nx*a;
    y += ny*a;
  }
  return [x,y];
}

class Course {
  constructor(nodes, w, h) {
    this.ps = [];
    this.length = 0;
    const f = (a,b,c,d,t) => b + .5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
    let prev;
    for (let i=0; i<nodes.length; i++) {
      const [a,b,c,d] = [-1,0,1,2].map(n=>nodes[mod(i+n,nodes.length)]);
      for (let j=0; j<42; j++) {
        const p = [f(a[0],b[0],c[0],d[0],j/42)*w, f(a[1],b[1],c[1],d[1],j/42)*h];
        if (prev) this.length += Math.hypot(p[0]-prev[0],p[1]-prev[1]);
        this.ps.push({x:p[0],y:p[1],s:this.length});
        prev = p;
      }
    }
    const p = this.ps[0];
    this.length += Math.hypot(p.x-prev[0],p.y-prev[1]);
    this.ps.push({...p,s:this.length});
  }
  at(s) {
    s = mod(s,this.length);
    let l=0, r=this.ps.length-1;
    while (r-l>1) {
      const k = (l+r)>>1;
      if (this.ps[k].s>s) r=k; else l=k;
    }
    const a = this.ps[l], b = this.ps[r];
    const k = (s-a.s)/(b.s-a.s);
    return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),a:Math.atan2(b.y-a.y,b.x-a.x)};
  }
}

// Several long arcs alternate with tighter turns. Delays along these paths
// make a shoal curl around a reef instead of translating as a rigid sprite.
const courses = [
  [[.69,.115],[.78,.21],[.764,.327],[.65,.407],[.566,.33],[.595,.207],[.692,.172],[.86,.265],[.925,.49],[.818,.69],[.66,.63],[.496,.507],[.388,.33],[.449,.162]],
  [[.506,.80],[.384,.794],[.31,.68],[.393,.50],[.46,.435],[.552,.497],[.565,.627],[.439,.709],[.278,.633],[.18,.451],[.127,.526],[.103,.735],[.237,.903],[.49,.874],[.65,.81],[.721,.65],[.674,.582],[.594,.641]],
  [[.844,.785],[.936,.703],[.946,.53],[.864,.474],[.79,.56],[.81,.675],[.908,.757],[.9,.893],[.739,.917],[.622,.725],[.62,.43],[.743,.276],[.867,.15],[.958,.226],[.944,.397],[.839,.456],[.728,.616]],
  [[.425,.306],[.343,.405],[.265,.376],[.253,.237],[.329,.148],[.494,.177],[.528,.306],[.438,.457],[.313,.523],[.234,.731],[.377,.867],[.59,.806],[.733,.549],[.61,.367],[.523,.251]],
  [[.816,.576],[.88,.365],[.789,.249],[.622,.287],[.477,.51],[.347,.553],[.24,.721],[.278,.864],[.467,.83],[.623,.645],[.77,.675]],
  [[.26,.846],[.145,.766],[.156,.552],[.313,.41],[.506,.365],[.657,.182],[.819,.168],[.887,.35],[.738,.519],[.523,.71],[.42,.849]],
  [[.493,.635],[.402,.495],[.396,.353],[.503,.25],[.673,.34],[.759,.55],[.688,.755],[.536,.84],[.347,.807],[.287,.682],[.356,.604]],
  [[.638,.542],[.708,.339],[.847,.30],[.905,.474],[.76,.792],[.59,.867],[.479,.75],[.341,.617],[.253,.442],[.33,.325],[.482,.35]]
];

export class Sea {
  constructor(w,h,seed=718214) {
    this.random=seeded(seed);
    this.time=0;
    this.groups=[];
    this.actors=[];
    this.waves=[];
    this.lastTap=-10;
    this.food=null;
    this.density=1;
    this.resize(w,h);
    // body types: silver baitfish, golden pilot fish, turtle, ray, reef shark
    this.addShoal(0,58, .071, 57, 345,21,0);
    this.addShoal(1,43, .014, 51, 275,22,0);
    this.addShoal(2,32, .028, 54, 255,23,0);
    this.addShoal(3,24, .027, 45, 215,18,1);
    this.addShoal(2,17, .490, 47, 165,19,0);
    this.addBig(4,2,82,18);
    this.addBig(5,2,65,16);
    this.addBig(6,3,105,27);
    this.addBig(7,4,106,39);
    this.bigAnimals=this.actors.filter(a=>!a.group);
    this.resetCounts();
  }
  resize(w,h) {
    w=Math.max(1,w); h=Math.max(1,h);
    this.scale=clamp(Math.sqrt(w*h/(1440*850)),.48,1.65);
    this.view=viewOfSea(w,h);
    const old=this.paths;
    this.paths=courses.map(ps=>new Course(ps,w,h));
    if (old) {
      for (const a of this.actors) {
        a.x*=w/this.w; a.y*=h/this.h;
        if (!a.group) a.progress*=this.paths[a.path].length/old[a.path].length;
      }
      for (const g of this.groups) g.progress*=this.paths[g.path].length/old[g.path].length;
      this.clearInteraction();
    }
    this.w=w; this.h=h;
    this.resetCounts();
  }
  addShoal(path,n,fraction,speed,length,size,kind) {
    const rand=this.random, course=this.paths[path];
    const g={path,n,speed,progress:course.length*fraction,members:[],size};
    this.groups.push(g);
    for(let i=0;i<n;i++) {
      const lag=(rand()-.5)*length;
      const width=(.42+.72*Math.cos(Math.PI*lag/length));
      const track=(rand()+rand()+rand()-1.5)*width*37;
      const sample=course.at(g.progress-lag*this.scale);
      const [x,y]=wet(sample.x-Math.sin(sample.a)*track*this.scale,sample.y+Math.cos(sample.a)*track*this.scale,this.view,16*this.scale);
      const phase=rand()*TAU;
      const a={x,y,angle:sample.a,phase,offset:phase,turn:0,index:i,kind,group:g,lag,track,
        speed:speed*(.85+rand()*.3),size:size*(.68+rand()*.64),shade:rand(),depth:rand()*.69+.23,
        accel:0,dx:0,dy:0};
      g.members.push(a); this.actors.push(a);
    }
  }
  addBig(path,kind,size,speed) {
    const p=this.paths[path].at(0);
    this.actors.push({path,kind,size,speed,cruise:speed,x:p.x,y:p.y,angle:p.a,
      turn:0,depth:[.965,.85,.57,.72][path-4],phase:this.random()*TAU,shade:this.random(),progress:0});
  }
  setDensity(value) { this.density=clamp(value,.2,1); this.resetCounts(); }
  resetCounts() {
    const weight=clamp(Math.sqrt(this.w*this.h/850000),.54,1);
    for(const g of this.groups) {
      g.count=Math.max(3,Math.round(g.n*this.density*weight));
      for (const a of g.members) {
        if (a.hidden && a.index<g.count) {
          const p=this.paths[g.path].at(g.progress-a.lag*this.scale);
          [a.x,a.y]=wet(p.x-a.track*Math.sin(p.a)*this.scale,p.y+a.track*Math.cos(p.a)*this.scale,this.view,12*this.scale);
          a.angle=p.a;
        }
        a.hidden=a.index>=g.count;
      }
    }
  }
  clearInteraction() {
    this.food=null;
    this.waves.length=0;
    this.lastTap=-10;
  }
  // Only a completed tap in water can produce a transient. A rapid double
  // click is treated as one gesture, and a fresh tap replaces the old ring.
  point(x,y,click=false) {
    if (!click || !Number.isFinite(x) || !Number.isFinite(y) ||
        x<0 || y<0 || x>this.w || y>this.h ||
        x/this.view.shoreX+y/this.view.shoreY<1 ||
        this.time-this.lastTap<.26) return;
    const t=this.time;
    this.lastTap=t;
    this.waves[0]={x,y,t,power:.66};
    const target=wet(x,y,this.view,10*this.scale);
    const distance=a=>Math.hypot(a.x-target[0],a.y-target[1]);
    const nearby=this.actors.filter(a=>a.group&&!a.hidden&&distance(a)<360*this.scale);
    nearby.sort((a,b)=>distance(a)-distance(b));
    const visitors=new Set(nearby.slice(0,16));
    this.food={x:target[0],y:target[1],t,visitors};
  }
  step(dt,speed=1) {
    this.time+=dt;
    const t=this.time, s=this.scale;
    if (this.food && t-this.food.t>4.1) this.food=null;
    if (this.waves[0] && t-this.waves[0].t>=1.18) this.waves.length=0;
    for(const g of this.groups) {
      g.progress+=g.speed*s*dt*speed*(.94+.12*Math.sin(.43*t+g.path));
      this.school(g,dt*speed);
    }
    for (const a of this.actors) if(!a.group && !a.hidden) this.large(a,dt*speed);
  }
  school(g,dt) {
    const t=this.time, s=this.scale;
    const school=g.members, food=this.food;
    const path=this.paths[g.path];
    // Pairwise, local separation and alignment. Distant schools rarely mix.
    for(let i=0;i<g.count;i++) {
      const a=school[i]; a.dx=0;a.dy=0;
    }
    for(let i=0;i<g.count;i++) {
      const a=school[i];
      for (let j=i+1; j<g.count;j++) {
        const b=school[j], dx=(a.x-b.x)/s,dy=(a.y-b.y)/s;
        const d2=dx*dx+dy*dy;
        if (d2>=1650) continue;
        const d=Math.sqrt(d2)+.01;
        const spacing=8+.23*(a.size+b.size)+2*Math.abs(Math.cos(Math.atan2(dy,dx)-a.angle));
        const force=Math.max(0,(spacing-d)*3.25)/d;
        const align=(1-d/41)*5;
        const fx=dx*force+align*(Math.cos(b.angle)-Math.cos(a.angle));
        const fy=dy*force+align*(Math.sin(b.angle)-Math.sin(a.angle));
        a.dx+=fx;a.dy+=fy; b.dx-=fx;b.dy-=fy;
      }
    }
    for(let i=0;i<g.count;i++) {
      const a=school[i], r=a.offset;
      const lag=a.lag+Math.sin(t*.51+r)*14+Math.sin(t*.21+a.lag)*11;
      const p=path.at(g.progress+(52-lag)*s);
      const width=a.track*(1+.26*Math.sin(t*.43+r))+10*Math.sin(t*.81+r);
      let tx=p.x/s-Math.sin(p.a)*width+12*Math.cos(t*.52+r);
      let ty=p.y/s+Math.cos(p.a)*width+12*Math.sin(t*.56+r);
      const x=a.x/s,y=a.y/s;
      let bold=0;
      if (food?.visitors.has(a)) {
        const dx=food.x/s-x,dy=food.y/s-y,age=t-food.t;
        const steer=clamp(.55+age,0,1)*clamp((4.1-age)/1.15,0,1);
        const angle=Math.atan2(-dy,-dx)+.82;
        const radius=16+a.shade*39;
        tx=mix(tx,food.x/s+Math.cos(angle)*radius,steer);
        ty=mix(ty,food.y/s+Math.sin(angle)*radius,steer);
        bold=steer;
      }
      for(const b of this.bigAnimals) {
        if (b.hidden) continue;
        const dx=x-b.x/s, dy=y-b.y/s, d2=dx*dx+dy*dy;
        const min=b.size*(b.kind===4?.94:.59);
        if (d2<min*min) {
          const d=Math.sqrt(d2)+.01;
          const repulse=(min-d)*(b.kind===4?4.3:2.5)/d;
          a.dx+=dx*repulse; a.dy+=dy*repulse;
          bold=Math.max(bold,1-d/min);
        }
      }
      const aimX=tx-x+a.dx,aimY=ty-y+a.dy;
      const d=Math.hypot(aimX,aimY);
      const speed=clamp(g.speed+(d-52)*.52+bold*19,18,g.speed*2.28+bold*30);
      this.swim(a,Math.atan2(aimY,aimX),speed,dt,3.05+bold*2.9,.12);
    }
  }
  large(a,dt) {
    const s=this.scale, turtle=a.kind===2, ray=a.kind===3;
    const beat=turtle?Math.sin(a.phase-.91):Math.sin(a.phase);
    const cruise=a.cruise*(1+(turtle?.32:.105)*beat);
    a.progress+=cruise*s*dt;
    const p=this.paths[a.path].at(a.progress+a.size*.93*s);
    let dx=(p.x-a.x)/s,dy=(p.y-a.y)/s;
    // Predict the closest point of approach so a slower turtle and a
    // cruising ray can pass each other without sharing the same silhouette.
    for (const b of this.bigAnimals) {
      if(b===a || b.hidden) continue;
      const relX=(a.x-b.x)/s,relY=(a.y-b.y)/s;
      const vx=Math.cos(a.angle)*a.speed-Math.cos(b.angle)*b.speed;
      const vy=Math.sin(a.angle)*a.speed-Math.sin(b.angle)*b.speed;
      const ahead=clamp(-(relX*vx+relY*vy)/(vx*vx+vy*vy+.1),0,2.5);
      const px=relX+vx*ahead,py=relY+vy*ahead,dist=Math.hypot(px,py)+.01;
      const min=(a.size+b.size)*.57;
      if(dist<min) {
        const push=(min-dist)*(turtle?1.36:2.15)/dist;
        dx+=px*push;
        dy+=py*push;
      }
    }
    const speed=clamp(cruise+.24*(Math.hypot(dx,dy)-.93*a.size),a.cruise*.45,a.cruise*1.56);
    this.swim(a,Math.atan2(dy,dx),speed,dt,turtle?.71:ray?.76:.95,.6);
  }
  swim(a,heading,desired,dt,turnRate,inertia) {
    const speedK=1-Math.exp(-dt/inertia);
    const da=angleDiff(heading,a.angle);
    const rate=clamp(da*(a.group?6.6:2.5),-turnRate,turnRate);
    a.turn=mix(a.turn,rate/turnRate,1-Math.exp(-dt*8));
    a.angle=mod(a.angle+rate*dt,TAU);
    a.speed=mix(a.speed,desired*(1-.29*Math.abs(a.turn)),speedK);
    const stride=a.speed*this.scale*dt;
    a.x+=Math.cos(a.angle)*stride; a.y+=Math.sin(a.angle)*stride;
    const pad=Math.min(.36*a.size*this.scale,.075*this.w,.075*this.h);
    [a.x,a.y]=wet(clamp(a.x,pad,this.w-pad),clamp(a.y,pad,this.h-pad),this.view,pad);
    const freq=a.kind<=1?6.9+a.speed/a.size*2.15:a.kind===2?1.8:a.kind===3?1.44:3.6;
    a.phase=mod(a.phase+dt*freq,TAU);
  }
}
