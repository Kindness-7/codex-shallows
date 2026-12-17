// Shared uniforms include clock, density, size and tap (x, y, age).
// Replace paint() with the visual for this scene. Coordinates start top left.
const mist=`
vec3 paint(vec2 uv) {
  vec3 sky=mix(vec3(.175,.422,.51),vec3(.95,.82,.67),smoothstep(0.,.65,uv.y));
  vec4 ridge=texture(scenery,uv);
  vec3 color=mix(sky,ridge.rgb*vec3(.48,.79,.84)+vec3(.08,.21,.2),ridge.a);
  float fog=haze(vec2(uv.x*2.4-.042*clock,uv.y*15.));
  color=mix(color,vec3(.79,.944,.95),density*fog*exp(-square((uv.y-.68)*3.5)));
  if(tap.z<1.6) {
    float d=length(norm(uv-tap.xy));
    color+=vec3(1.,.85,.58)*exp(-d*14.)*(1.-smoothstep(.15,1.6,tap.z));
  }
  return color;
}`;
export function create(env) {
  return sceneryLayer(env,ridgeTexture(false),mist);
}
