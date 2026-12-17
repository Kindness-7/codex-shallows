const desert = `
vec3 paint(vec2 uv) {
  float t=clock*.035;
  vec2 p=norm(uv-vec2(.28,.33));
  vec3 gold=vec3(1.,.8,.44);
  vec3 c=mix(vec3(.49,.28,.41),vec3(1.,.69,.44),smoothstep(0.,.52,uv.y));
  c+=gold*(.35*exp(-6.*length(p))+.6*(1.-smoothstep(.105,.107,length(p))));
  c+=.09*haze(uv*vec2(3.,18.)-vec2(t,0.));
  for(int i=0;i<5;i++) {
    float k=float(i),x=uv.x*5.+k*3.7;
    float y=uv.y-(.46+k*.1+.078*sin(x)+.024*sin(2.*x+.6*k));
    float wind=haze(vec2(uv.x*13.-t*4.,y*85.+k));
    float light=smoothstep(-.6,.7,cos(x)+.55*cos(2.*x+.6*k));
    vec3 sand=mix(vec3(.59,.21,.23),vec3(1.,.62,.32),light);
    sand=mix(sand,vec3(.14,.06,.16),k*.19+min(.2,max(0.,y)));
    c=mix(c,sand,smoothstep(-.001,.001,y));
    c+=gold*exp(-abs(y)*58.)*(.08+density*.46*wind);
  }
  if(tap.z<2.) {
    vec2 q=norm(uv-tap.xy)-vec2(.12,-.046)*tap.z;
    q.y+=.02*sin(30.*q.x+tap.z);
    c+=gold*haze(q*48.)*exp(-length(q*vec2(9.,40.)))*(1.-.5*tap.z);
  }
  return c;
}`;

export function create(env) {
  return sceneryLayer(env, document.createElement("canvas"), desert);
}
