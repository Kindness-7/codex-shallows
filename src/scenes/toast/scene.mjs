// Paint the two sprite cells once. Motion and compositing run on the GPU.
function atlas() {
  const sheet=document.createElement('canvas');
  sheet.width=1024; sheet.height=512;
  const g=sheet.getContext('2d');
  g.scale(2,2);
  g.lineJoin=g.lineCap='round';
  const ink='#302039',milk='#fff9e6';
  function draw(shape,color,width=5) {
    const path=typeof shape==='string'?new Path2D(shape):shape;
    g.fillStyle=color; g.fill(path);
    if(width){g.lineWidth=width; g.strokeStyle=ink; g.stroke(path);}
  }
  function oval(x,y,w,h,color,width=5) {
    const path=new Path2D();
    path.ellipse(x,y,w,h,0,0,Math.PI*2);
    draw(path,color,width);
  }

  draw('M38 104 C-46 -5 302 -5 218 104 L218 205 Q218 228 196 228 H60 Q38 228 38 205Z','#c96b32',7);
  draw('M52 99 C-15 19 271 19 204 99 L204 210 H52Z','#ffdf99',0);
  oval(129,139,68,59,'#ab512d');
  draw('M65 132 L67 64 Q67 55 108 93 Q131 85 150 93 Q192 55 192 64 L193 133 C216 214 43 214 65 132Z','#ff9c40');
  draw('M113 92 L119 112 L127 90 L135 112 L143 92Z','#b9542e',0);
  for(const x of [94,164]) {
    oval(x,134,6,10,ink,0);
    oval(x,151,12,6,'#ff7860',0);
    oval(x,188,21,15,milk);
  }
  draw('M112 145 Q119 157 129 145 Q138 157 146 145','#ff9c40',3);
  draw('M124 139 h10 l-5 6Z',ink,2);
  g.translate(256,0);
  draw('M128 31 Q137 118 214 128 Q138 138 128 225 Q115 140 42 128 Q117 117 128 31Z','#ffef6f',10);
  return sheet;
}

const shader=`
vec3 sprite(vec3 bg,vec2 p,float cell,float angle) {
  float s=sin(angle),c=cos(angle);
  vec2 q=mat2(c,s,-s,c)*p+.5;
  if(any(greaterThan(abs(q-.5),vec2(.495))))return bg;
  vec4 pixel=texture(scenery,vec2((cell+q.x)*.5,q.y));
  return mix(bg,pixel.rgb,pixel.a);
}
vec3 paint(vec2 uv) {
  float age=min(tap.z,2.);
  float pop=smoothstep(0.,.22,age)*(1.-smoothstep(1.2,2.,age));

  vec2 p=norm(uv-vec2(.62,.48));
  float t=clock*.55;
  vec2 tile=norm(uv)*9.+t*.12;
  vec2 cloth=smoothstep(.485,.515,fract(tile));
  vec3 c=mix(vec3(1.,.76,.72),vec3(.91,.34,.44),.32*(cloth.x+cloth.y)+.23*uv.y);
  c*=1.-.23*exp(-square(p.x*4.)-square((p.y-.31)*23.));
  p.y+=.03*sin(t*2.)+.115*pop;
  float turn=smoothstep(.05,1.42,age);
  c=sprite(c,p/.65,0.,.11*sin(t)+6.283185*turn);
  vec2 cell=norm(uv)*4.+vec2(.05,.13)*t;
  float seed=hash2(floor(cell));
  if(seed<density*.55)c=sprite(c,(fract(cell)-.5)/(.28+.1*sin(t+seed*50.)),1.,.2);
  if(pop>0.) {
    for(int i=0;i<12;i++) {
      float a=float(i)*2.4;
      vec2 d=norm(uv-tap.xy)-vec2(cos(a),sin(a))*.28*age;
      d.y-=age*(age-.9)*.24;
      c=mix(c,vec3(1.,.85,.39),pop*(1.-smoothstep(.006,.01,length(d))));
    }
  }
  return c;
}`;

export function create(env) {
  return sceneryLayer(env,atlas(),shader);
}
