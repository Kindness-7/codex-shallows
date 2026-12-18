const sea = `
vec3 paint(vec2 uv) {
  vec2 p=norm(uv-vec2(.72,.32));
  float t=clock*.12, depth=uv.y-.57;
  float r=length(p);
  vec3 silver=vec3(.75,.94,1.);
  vec3 c=mix(vec3(.025,.05,.18),vec3(.35,.58,.73),pow(uv.y,1.3));
  c+=silver*(.35*exp(-8.*r)+.76*(1.-smoothstep(.078,.08,r)));
  float veil=haze(uv*vec2(3.,15.)+vec2(t*.22,0.));
  c=mix(c,vec3(.55,.67,.84),.42*smoothstep(.48,.85,veil));
  if(depth>0.) {
    float z=1./(depth+.08);
    vec2 q=vec2(p.x*z*4.,z*7.);
    float wave=noise2(q+vec2(t,t*2.))+.35*noise2(q*2.7-t);
    float path=exp(-square((p.x+.14*(wave-.65))/(.055+.3*depth)));
    c=mix(vec3(.14,.38,.5),vec3(.012,.045,.14),sqrt(depth*2.));
    c+=silver*(.11*wave+.22*path+(.12+.85*path)*smoothstep(1.12-.4*density,1.26-.4*density,wave));
  }
  if(tap.z<2.) {
    float d=length(norm(uv-tap.xy)*vec2(1.,2.));
    c+=silver*exp(-square((d-.21*tap.z)*110.))*.52*(1.-tap.z*.5);
  }
  return c;
}`;

export function create(env) {
  return sceneryLayer(env, document.createElement("canvas"), sea);
}
