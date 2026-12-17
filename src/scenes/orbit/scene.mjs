const cosmos = `
vec3 paint(vec2 uv) {
  vec2 p=norm(uv-vec2(.73,.41));
  float t=.024*clock;
  float gas=haze(p*3.+vec2(t,0.));
  vec3 c=vec3(.035,.035,.12)+vec3(.39,.19,.54)*gas*gas;
  vec2 grid=norm(uv)*62.;
  float seed=hash2(floor(grid));
  float star=length(fract(grid)-.15-.7*vec2(seed,r1(seed)));
  c+=step(1.-density*.24,seed)*exp(-star*16.)*(.7+.3*sin(clock+seed*153.));
  vec2 q=mat2(.94,.342,-.342,.94)*p;
  float r=length(q)/.207;
  vec3 ice=vec3(.39,.8,1.);
  c+=ice*.32*exp(-abs(r-1.)*7.);
  if(r<1.) {
    vec3 n=vec3(q/.207,sqrt(1.-r*r));
    float sun=max(0.,dot(n,normalize(vec3(-.7,-.64,.26))));
    float bands=haze(vec2(n.x-t,n.y*18.));
    c=vec3(.055,.047,.16)+ice*sun*(.51+.44*bands)+ice*.52*pow(1.-n.z,4.);
  }
  float d=length(q*vec2(1.,4.6));
  if(q.y>0. || r>=1.) {
    float ring=smoothstep(.244,.26,d)*(1.-smoothstep(.38,.395,d));
    ring*=smoothstep(.002,.005,abs(d-.322));
    c=mix(c,vec3(.98,.77,.68),ring*(.23+.54*noise2(vec2(380.*d,t))));
  }
  if(tap.z<2.) {
    vec2 a=abs(norm(uv-tap.xy));
    c+=vec3(1.,.8,.69)*exp(-length(a)*15.-a.x*a.y*4800.)*(2.-tap.z);
  }
  return c;
}`;

export function create(env) {
  return sceneryLayer(env, document.createElement("canvas"), cosmos);
}
