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

  for(let i=0;i<2;i++) {
    const lemon='#ffda36';
    draw('M74 112 Q24 131 23 107 Q10 206 116 213 Q222 222 209 153 Q202 133 184 126 C233 21 77 9 86 106Z',lemon);
    draw('M40 138 Q93 116 126 162 Q79 199 40 138Z','#ffaf21');
    draw('M70 188 Q165 216 208 164 Q195 222 88 205Z','#ffa326',0);
    oval(121,58,12,6,milk,0);
    if(i) {
      for(const x of [119,171]) {
        oval(x,93,21,24,milk);
        oval(x,98,5,7,ink,0);
      }
      oval(157,138,29,24,'#ff782d');
      oval(157,139,20,16,ink,0);
      oval(157,149,12,5,'#ff7891',0);
    } else {
      draw('M160 113 Q182 104 192 110 L228 108 Q228 138 179 133Z','#ff7929');
      draw('M79 80 L212 80 Q211 127 177 111 L159 91 L149 109 Q105 128 100 89Z',ink);
      for(const x of [119,177]) draw('M'+x+' 87 l9 0 -12 16 -6 -2Z','#90edee',0);
    }
    g.translate(256,0);
  }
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

  float t=clock*.8;
  vec3 c=mix(vec3(.21,.81,.81),vec3(.025,.35,.59),uv.y);
  vec2 grid=norm(uv)*7.-vec2(0.,-t*.26);
  float seed=hash2(floor(grid));
  float r=length(fract(grid)-.5);
  c+=step(seed,density*.61)*.28*exp(-square((r-.08-.23*seed)*54.));
  for(int i=0;i<3;i++) {
    float k=float(i);
    float y=uv.y-.54-.14*k+.022*sin(uv.x*17.+t+k*2.);
    c=mix(c,vec3(.09,.65-.11*k,.82),smoothstep(0.,.006,y));
    c+=.32*exp(-abs(y)*140.);
    if(i==0) {
      vec2 p=norm(uv-vec2(.66+.08*sin(.4*t),.474+.015*sin(2.*t)));
      c=sprite(c,p/.55,0.,.06*sin(t*2.));
    }
  }
  if(pop>0.)c=sprite(c,(norm(uv-tap.xy)+vec2(0.,age*.08))/(.35*pop),1.,.14*sin(age*27.));
  return c;
}`;

export function create(env) {
  return sceneryLayer(env,atlas(),shader);
}
