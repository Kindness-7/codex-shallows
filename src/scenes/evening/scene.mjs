const dusk=`
float bird(vec2 uv,vec2 pos,float t,float span,float bank) {
  vec2 u=norm(uv-pos)/span;
  if(abs(u.x)>1.15||abs(u.y)>1.04)return 0.;
  float q=u.x+u.y*.18;
  float beat=sin(t);
  float s=abs(q);
  float flap=.41*beat+.13;
  float y=u.y+flap*s+.18*sin(3.5*s)+bank*q;
  float thick=.088*(1.-s*s)+.02;
  float aa=max(.023,.64/(span*size.y));
  float feathers=(1.-smoothstep(thick-aa,thick+aa,abs(y)))*(1.-smoothstep(.82,1.,s));
  float body=1.-smoothstep(.086,.086+aa,length(vec2(u.x,u.y*.67)));
  return max(body,feathers);
}
vec3 paint(vec2 uv) {
  float t=clock;
  vec3 c=mix(vec3(.247,.256,.535),vec3(.875,.513,.592),smoothstep(-.096,.372,uv.y));
  c=mix(c,vec3(1.,.741,.457),smoothstep(.216,.502,uv.y));
  float cloud=haze(vec2(uv.x*5.4-.021*t,uv.y*15.6)+vec2(0.,haze(uv*2.4)*2.37));
  float layer=haze(vec2(uv.x*7.34+.012*t,uv.y*39.7));
  float wind=smoothstep(.42,.81,cloud*.65+.35*layer);
  c=mix(c,vec3(1.,.589,.51)+.14*layer,wind*.85);
  vec2 solar=norm(uv-vec2(.672,.367));
  float d=length(solar);
  c+=vec3(.34,.284,.103)*exp(-d*5.6);
  c+=vec3(.113,.159,.064)*exp(-d*11.);
  c=mix(c,vec3(1.,.95,.731),1.-smoothstep(.071,.073,d));
  c+=vec3(.11,.15,.079)*smoothstep(.48,.76,layer)*smoothstep(.11,.44,uv.y);
  vec4 land=texture(scenery,uv);
  c=mix(c,land.rgb,land.a);
  c+=vec3(.18,.08,.038)*exp(-d*5.83);
  // Ribbons of coloured air between the foothills.
  float dust=haze(vec2(uv.x*3.5+t*.022,uv.y*30.8));
  c+=vec3(.17,.125,.10)*smoothstep(.36,.76,dust)*exp(-square((uv.y-.62)*6.3))*land.a;
  float mask=0.;
  for(int i=0;i<18;i++) {
    float j=float(i);
    if(j>16.5*density)break;
    float set=floor(j/7.);
    float xx=fract(.277+.395*set+t*(.013+.003*set))*1.59-.21;
    xx-=abs(mod(j,7.)-3.)*(.032+.014*r1(j+18.))+r1(j+4.)*.016;
    float yy=.355-.076*set+.023*(mod(j,7.)-3.)+.018*sin(.54*t+j*3.)+.032*sin(xx*9.+set);
    float shape=bird(uv,vec2(xx,yy),t*(3.14+r1(j)*.93)+j*37.,.010+.012*r1(j+88.),.22*sin(j+xx*3.));
    mask=max(mask,shape*(.69+.27*r1(j+6.)));
  }
  if(tap.z<2.) {
    float age=tap.z;
    for(int i=0;i<5;i++) {
      float j=float(i);
      vec2 vel=vec2((j-2.)*.063+sin(j)*.054,-.092-r1(j+45.)*.069);
      vec2 offset=vel*(age+.08)+vec2(sin(j+.73*age)*.033,-.037*sin(age*1.6));
      float b=bird(uv,tap.xy+offset,t*5.5+j*22.,(.012+.011*r1(j+16.))*(.72+.3*age),.3*sin(j));
      mask=max(mask,b*smoothstep(0.,.16,age)*(1.-smoothstep(1.26,1.98,age)));
    }
  }
  c=mix(c,vec3(.095,.074,.16),mask);
  c+=.016*(hash2(gl_FragCoord.xy)-.5);
  return c;
}`;
export function create(env) {
  return sceneryLayer(env,ridgeTexture(false),dusk);
}
