const sky=`
float stars(vec2 pos,float count,float r) {
  vec2 u=norm(pos)*count;
  vec2 k=floor(u);
  float v=hash2(k+7.91);
  vec2 delta=fract(u)-.12-.76*vec2(hash2(k+2.5),hash2(k+5.34));
  float d=length(delta);
  float radius=max(.48*count/size.y,r*(.22+.78*v));
  float shine=exp(-square(d/radius))+.15*exp(-square(d/(2.8*radius)));
  return shine*(.55+.42*sin(clock*(.18+.32*v)+v*148.))*step(1.-.39*density,v);
}
vec3 veil(vec2 uv,float k) {
  float t=clock*.105+4.36*k;
  float x=uv.x+.108*(uv.y-.48)*cos(uv.x*2.8+t*.33);
  float edge=.273+.114*sin(4.72*x+t*.36+k*4.)+.069*cos(8.4*x-.41*t)+.042*k;
  edge+=.026*sin(16.73*x+.74*t+sin(x*9.+t));
  float folds=noise2(vec2(24.*x+.54*t,t*.47));
  edge+=.021*folds;
  float col=noise2(vec2(112.*x+.8*t,.26*t));
  float fine=noise2(vec2(366.*x-1.42*t,1.64*t));
  float y=edge-uv.y;
  float v=clamp01(.5+.41*cos(x*8.+.96*t)+.18*folds);
  float tail=.064+.19*v;
  float detail=.42+.23*folds+.47*col+.18*fine;
  float ray=smoothstep(-.045,.022,y)*exp(-max(0.,y)/tail*1.42)*detail;
  float contour=exp(-abs(y)*46.)*.34;
  vec3 color=mix(vec3(.097,1.,.718),vec3(.25,.77,.99),smoothstep(.006,.129,y));
  color=mix(color,vec3(.656,.357,.97),smoothstep(.1,.25,y));
  return color*(ray+contour)*(.24+.54*v);
}
vec3 lights(vec2 uv){
  vec3 c=mix(vec3(.020,.041,.161),vec3(.185,.38,.61),smoothstep(-.1,.71,uv.y));
  c+=vec3(.38,.132,.31)*exp(-square((uv.x-.96)*2.3)-square((uv.y-.42)*4.1));
  c+=vec3(.073,.292,.24)*haze(uv*3.35+vec2(clock*.023,0.));
  c+=vec3(.84,.92,1.)*(stars(uv,42.,.042)+.51*stars(uv+.22,76.,.044));
  c+=veil(uv,0.)+.47*veil(uv+vec2(.04,-.031),1.);
  c+=vec3(.24,.65,.67)*smoothstep(.375,.789,uv.y);
  return c;
}
vec3 paint(vec2 uv) {
  float line=.722;
  bool lake=uv.y>line;
  vec2 uvSky=uv;
  float shimmer=0.;
  if(lake) {
    float depth=uv.y-line;
    float f=noise2(vec2(uv.x*39.,uv.y*436.-clock*.49));
    float g=noise2(vec2(uv.x*10.+clock*.21,uv.y*158.+clock*.19));
    shimmer=(f+g-1.)*(.31+depth*2.);
    uvSky.y=line-depth*1.23+shimmer*.068;
    uvSky.x+=shimmer*.012;
  }
  vec3 c=lights(uvSky);
  vec4 coast=texture(scenery,uvSky);
  c=mix(c,coast.rgb,coast.a);
  if(lake) {
    c=mix(c,vec3(.04,.108,.21),.28+uv.y*.16);
    c+=shimmer*vec3(.083,.14,.21);
    c+=vec3(.11,.36,.32)*pow(clamp01(shimmer+.47),6.);
    c*=1.-smoothstep(.756,1.23,uv.y)*.71;
  }
  if(tap.z<1.36) {
    float progress=tap.z/1.2;
    vec2 focus=vec2(tap.x,min(.48,tap.y));
    vec2 trail=normalize(vec2((tap.x>.68?-1.:1.),.46));
    vec2 v=norm(uv-focus)-trail*(progress-.34)*.62;
    float h=dot(v,trail),p=abs(dot(v,vec2(trail.y,-trail.x)));
    float lit=exp(-square(p/.00153))*exp(-abs(h)*15.)*step(h,0.);
    lit+=exp(-length(v)*215.)+exp(-length(v)*77.)*.29;
    c+=vec3(.71,.94,1.)*lit*smoothstep(0.,.2,progress)*(1.-smoothstep(.5,1.,progress));
  }
  c+=.009*(hash2(gl_FragCoord.xy)-.5);
  return c;
}`;
export function create(env) {
  return sceneryLayer(env,ridgeTexture(true),sky);
}
