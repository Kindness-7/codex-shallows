const photo=`
vec3 paint(vec2 uv) {
  vec3 c=texture(scenery,(uv-.5)*photoAspect+.5).rgb;
  vec2 p=norm(uv)*7.+vec2(0.,clock*.095);
  vec2 id=floor(p);
  float fade=hash2(id);
  vec2 delta=fract(p)-.5-.26*vec2(sin(clock*.32+fade*75.),cos(fade*932.));
  float d=length(delta);
  float halo=exp(-d*24.)+exp(-d*137.);
  float effect=halo*step(1.-density*.68,fade)*(.17+.16*sin(fade*52.+clock*.78));
  if(tap.z<1.4) {
    for(int i=0;i<10;i++) {
      float a=float(i)*2.39;
      vec2 v=norm(uv-tap.xy)-(.011+.037*tap.z)*vec2(cos(a),sin(a))*sqrt(float(i)+.17);
      effect+=exp(-length(v)*180.)*(1.-smoothstep(.12,1.32,tap.z));
    }
  }
  return c+effect*vec3(1.,.923,.697);
}`;
export function create(env) {
  return sceneryLayer(env,env.image,photo);
}
