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

  oval(128,132,73,45,'#6549aa');
  oval(128,110,65,63,'#65ede0');
  oval(106,78,13,9,milk,0);
  oval(128,135,109,28,'#ab87f6');
  for(let x=48;x<=208;x+=40)oval(x,139-Math.abs(x-128)*.08,9,7,'#fff475',3);
  g.translate(256,0);
  for(const x of [62,97,155,187])oval(x,177,11,28,ink);
  draw('M58 126 Q17 115 26 85 L32 113Z',ink);
  oval(121,139,87,54,milk,7);
  oval(81,113,27,19,ink,0);
  oval(119,166,21,17,ink,0);
  for(const x of [151,203]) {
    oval(x,64,8,16,'#ffce57');
    oval(x+(x-177)*.65,83,18,10,ink);
  }
  oval(177,110,50,46,milk);
  oval(155,104,18,19,ink,0);
  oval(156,103,5,6,milk,0);
  oval(196,103,5,6,ink,0);
  oval(177,134,39,21,'#ff93a7');
  for(const x of [166,188])oval(x,133,4,6,ink,0);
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

  float t=clock*.65;
  vec3 c=mix(vec3(.105,.07,.28),vec3(.79,.36,.69),uv.y);
  vec2 cell=norm(uv)*14.;
  float seed=hash2(floor(cell));
  vec2 v=fract(cell)-.18-.64*vec2(seed,r1(seed));
  c+=step(seed,.42*density)*exp(-length(v)*14.)*(.7+.3*sin(t+seed*44.));
  for(int i=0;i<3;i++) {
    float k=float(i);
    float y=.76+.085*k+.05*sin(uv.x*8.+k*3.);
    c=mix(c,vec3(.28,.19,.46)-vec3(.09,.055,.1)*k,smoothstep(y,y+.005,uv.y));
  }
  vec2 p=norm(uv-vec2(.63+.045*sin(t),.29+.023*sin(2.*t)));
  float lift=smoothstep(.05,1.,age)*(1.-smoothstep(1.35,1.95,age));
  float beam=1.-smoothstep(.0,.012,abs(p.x)-.064-.28*p.y);
  c+=vec3(.21,.9,.66)*beam*step(.0,p.y)*(1.-smoothstep(.44,.61,p.y))*(.42+.48*pop);
  vec2 cow=p-vec2(.014*cos(t),.36*(1.-lift)+.024*sin(t*3.));
  c=sprite(c,cow/(.29-.24*lift),1.,-.22+.1*sin(t)+6.283185*lift);
  c=sprite(c,p/.51,0.,.045*sin(t));
  return c;
}`;

export function create(env) {
  return sceneryLayer(env,atlas(),shader);
}
