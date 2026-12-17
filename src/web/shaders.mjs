// GLSL ES 3.0. The animal pass uses true geometry and depth. A second pass
// refracts the sea floor and submerged animals at different depths.
export const animalVS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in vec2 texcoord;
layout(location=2) in float component;
layout(location=3) in vec4 pose;     // x, y, length, angle
layout(location=4) in vec4 motion;   // phase, curvature, color, depth
uniform vec2 size;
uniform int species;
out vec2 uv;
out vec3 ball, world;
flat out vec4 stamp;
flat out int part;
void main() {
  float a=pose.w, phase=motion.x, turn=motion.y;
  vec3 p=position;
  part=int(component+.1);
  uv=texcoord;
  stamp=motion;
  if(species<=1 || species==4) {
    float s=clamp(.43-p.x,0.,1.1);
    float bend=species==4?.092:.118;
    // A wave travels from head to tail. The centerline shortens as the
    // caudal fin bends and the local cross section rolls into a turn.
    float q=phase-s*5.35;
    float k=s*s*s;
    float slope=(2.9*s*s*sin(q)-5.35*k*cos(q))*bend;
    float sweep=k*bend*sin(q)-.012*sin(phase)*(.58-s)-turn*s*s*.137;
    p.x+=p.y*(slope-.274*s*turn)+abs(sweep)*s*.16;
    p.y+=sweep;
    p.z+=turn*.44*position.y;
    if(part==2) p.z+=uv.x*.029*sin(.57*phase);
  } else if(species==2) {
    float side=sign(p.y);
    if(part==13) {
      float u=uv.x;
      float stroke=phase-u*.62;
      float lift=sin(stroke)*.76-.07;
      float span=(abs(p.y)-.13)*cos(lift);
      float theta=.53*cos(stroke)+.035+side*turn*.24;
      float x=p.x-.195;
      p.x=.195+x*cos(theta)-span*sin(theta);
      p.y=side*(.13+x*sin(theta)+span*cos(theta));
      p.z+=(abs(position.y)-.13)*sin(lift)+.024*u*sin(phase-1.4);
    } else if(part==14) {
      p.y+=side*.032*uv.x*sin(phase+.44+side*turn);
      p.z+=uv.x*.054*cos(phase+.63);
    } else if(part==12||part==3||part==15) {
      p.y+=.01*cos(phase*.52);
    }
    p.z+=.035*sin(phase-.35)*p.x;
    p.y-=.033*turn*p.x;
  } else {
    float w=abs(p.y);
    if (part==22) {
      p.y+=.093*uv.x*uv.x*sin(phase*1.32-uv.x*3.56)-.173*turn*uv.x;
    } else {
      float beat=phase-3.4*w+.51*p.x;
      float lift=sin(beat)*.77;
      p.z+=lift*w*1.68*w;
      p.y*=1.-w*lift*lift*.63;
      p.x+=.063*w*cos(beat);
    }
  }
  ball=p;
  vec2 rotated=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
  world=vec3(rotated*pose.z,p.z*pose.z);
  vec2 xy=(world.xy+pose.xy)/size;
  gl_Position=vec4(xy.x*2.-1.,1.-xy.y*2.,.7-motion.w-.0018*world.z,1.);
}`;

export const animalFS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv;
in vec3 ball,world;
flat in vec4 stamp;
flat in int part;
uniform float clock;
uniform int species;
out vec4 outColor;
float hash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 shell(vec2 p) {
  float r=length(p),theta=atan(p.y,p.x);
  // Five vertebral and four pairs of costal scutes, each with its own
  // growth rings and a thin pale seam along the boundaries.
  vec2 q=vec2(p.x,abs(p.y));
  vec2 cp=vec2(0);
  float d=20., nextD=21.;
  for(int i=0;i<9;i++) {
    float x=i<5?(float(i)-2.)*.354:(float(i)-6.5)*.393;
    float y=i<5?0.:.57-.326*x*x;
    vec2 off=(q-vec2(x,y))*vec2(1.28,1.);
    float test=dot(off,off);
    if(test<d){nextD=d;d=test;cp=vec2(x,y);}
    else nextD=min(nextD,test);
  }
  float seam=1.-smoothstep(.004,.017,nextD-d);
  float age=hash(cp+vec2(23.7,16.21));
  vec2 v=q-cp;
  float swirl=atan(v.y,v.x);
  float grain=noise(uv*8.3)+.45*noise(uv*32.);
  float veining=sin(swirl*17.+37.*sqrt(d)+grain*5.)*.06;
  float ring=sin(61.*sqrt(d)+grain*6.)*.07;
  vec3 c=mix(vec3(.24,.139,.062),vec3(.69,.50,.19),.16+age*.27+grain*.44+veining+ring);
  c=mix(c,vec3(.97,.772,.42),seam*.94);
  if(r>.808) {
    float tiles=fract((theta+3.14159265)*3.81972+.5);
    float end=1.-smoothstep(.021,.078,min(tiles,1.-tiles));
    c=mix(vec3(.48,.321,.125),vec3(.909,.749,.354),.31+.37*grain);
    c=mix(c,vec3(1.,.901,.656),max(end,max(smoothstep(.94,.995,r),1.-smoothstep(.825,.852,r))));
  }
  return c;
}
vec3 skin(vec2 st) {
  vec2 p=st*vec2(7.9,2.61);
  p.x+=mod(floor(p.y),2.)*.5;
  vec2 tile=fract(p)-.5;
  float spot=1.-smoothstep(.31,.53,length(tile));
  float flecks=hash(floor(p));
  return mix(vec3(.88,.80,.52),mix(vec3(.194,.228,.111),vec3(.405,.364,.17),flecks),spot*.95);
}
void main() {
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  if(n.z<0.) n=-n;
  vec3 sun=normalize(vec3(-.42,-.38,1.));
  float diffuse=max(0.,dot(sun,n));
  float shine=pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),21.);
  float light=sin(gl_FragCoord.x*.061+gl_FragCoord.y*.071+clock*1.44+1.5*sin(gl_FragCoord.x*.041-clock));
  vec3 c=vec3(.5); float alpha=1.;
  if(species<=1) {
    vec3 blue=mix(vec3(.125,.51,.636),vec3(.56,.843,.96),stamp.z);
    vec3 silver=mix(vec3(.724,.91,1.),vec3(.993,1.,1.),stamp.w);
    if (species==1) {
      blue=vec3(.74,.485,.105);
      silver=vec3(1.,.927,.584);
    }
    float flash=smoothstep(.21,.89,sin(.84*clock+stamp.z*12.7+stamp.y*1.4));
    c=mix(blue,silver,.47+.48*abs(uv.y)+.19*flash);
    c+=.11*diffuse+.16*shine+.16*flash;
    if(part==1) c=mix(blue,silver,.66+uv.y*.28);
    if(part==2) c=silver*.96;
    if(part==0 && uv.x<.157) c*=.83;
    alpha=.56+.41*stamp.w;
  } else if (species==2) {
    if(part==10) c=shell(uv);
    else if(part==3) c=vec3(.013,.019,.017);
    else if(part==15) c=vec3(1.);
    else if(part==11) c=vec3(.437,.434,.25);
    else if(part==12) c=skin(uv*vec2(.38,.73));
    else c=skin(uv);
    c=c*(.76+.36*diffuse)+shine*.13;
    c=mix(c,vec3(.124,.531,.574),.078);
    alpha=.97;
  } else if (species==3) {
    float border=smoothstep(.92,1.,abs(uv.y));
    vec2 pos=ball.xy*vec2(34,31);
    pos.x+=mod(floor(pos.y),2.)*.5;
    float spot=1.-smoothstep(.07,.215,length(fract(pos)-.5));
    c=mix(vec3(.035,.128,.175),vec3(.159,.335,.356),diffuse*.67+abs(uv.y)*.28);
    c+=vec3(.51,.586,.52)*spot*step(.31,hash(floor(pos)));
    if (part==20) c+=.13*border+.28*smoothstep(.95,1.,uv.x);
    if (part==22) c=mix(vec3(.62,.748,.746),vec3(.35,.43,.47),uv.x);
    if (part==3) c=vec3(.025,.037,.049);
    alpha=.91;
  } else {
    c=mix(vec3(.203,.326,.38),vec3(.536,.714,.719),.24+.57*abs(uv.y));
    if(part==0) {
      c+=.27*smoothstep(.74,.98,abs(uv.y));
      if (uv.x>.235&&uv.x<.325&&abs(uv.y)>.46) c-=.15*smoothstep(.2,.8,sin(uv.x*342.));
    }
    if(part==1||part==2||part==4) {
      c=mix(vec3(.378,.559,.59),vec3(.865,.95,.96),smoothstep(.46,.93,uv.x));
      c*=1.-.77*smoothstep(.86,.95,uv.x);
    }
    if(part==3) c=vec3(.028,.054,.07);
    c=c*(.81+.235*diffuse)+shine*.117;
    alpha=.94;
  }
  c+=.052*light+.048*smoothstep(.93,1.,light);
  outColor=vec4(clamp(c,0.,1.)*alpha,alpha);
}`;

export const waterVS = `#version 300 es
precision highp float; precision highp int;
out vec2 texcoord;
void main() {
  vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  texcoord=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

export const waterFS = `#version 300 es
precision highp float; precision highp int;
in vec2 texcoord;
out vec4 outColor;
uniform sampler2D plate;
uniform sampler2D fauna;
uniform vec4 crop;
uniform bool transposeSea;
uniform vec2 size;
uniform float clock;
uniform float scale;
uniform vec4 tap;
uniform vec4 food;
uniform int mode;       // 0 full sea, 1 click-through, 2 in-app
uniform float strength;
uniform float dark;
uniform float reading;
uniform float sidebar;
uniform vec2 focus;

const vec3 foam=vec3(.83,.986,1.);
const vec3 deep=vec3(.018,.126,.213);
float saturate(float x) {return clamp(x,0.,1.);}
float hash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float band(float x, float a, float b) { return smoothstep(a-.12,a+.12,x)*(1.-smoothstep(b-.12,b+.12,x)); }
void main() {
  vec2 uv=texcoord;
  vec2 pixel=uv*size;
  vec2 p=pixel/scale;
  vec2 inv=scale/size;
  float t=clock;
  vec2 area=crop.xy+(transposeSea ? uv.yx:uv)*crop.zw;
  float ocean=smoothstep(.95,1.21,area.x/.184+area.y/.314);
  float shallows=1.-smoothstep(.20,1.13,area.x*.86+area.y*.79);
  // Intersecting short capillary waves drift past a longer ocean swell.
  vec2 q=p*.021;
  float swell=sin(q.x*.86+q.y*1.42+t*.73+.84*sin(q.x*.66-t*.27));
  float broad=noise(q*.39+vec2(t*.121,-t*.21));
  float b=noise(q*1.23+vec2(t*.31,t*.33));
  vec2 current=vec2(
    sin(q.x*1.94+2.87*q.y+t*1.48+2.8*b)+swell*.61+1.4*(b-.5),
    cos(q.y*2.28-q.x*.83-t*.94+4.6*b)+1.35*(broad-.5)
  );
  vec2 wave=vec2(0.); float crest=0.;
  if(tap.w>0.) {
    vec2 delta=p-tap.xy/scale;
    float d=length(delta)+.01, age=tap.z;
    float x=d-103.*age-3.;
    float env=tap.w*exp(-.013*x*x-1.28*age)*smoothstep(0.,6.,d)*(1.-smoothstep(.69,1.18,age));
    wave=delta/d*(sin(x*.32)*env*5.);
    crest=cos(x*.32)*env;
  }
  vec2 drift=(current*(.26+shallows*.38)+wave)*ocean;
  vec2 offset=inv*drift;
  vec2 uvSea=area+(transposeSea ? offset.yx:offset)*crop.zw;
  vec3 base=texture(plate,uvSea).rgb;
  // Moving light paths cross the stationary caustics on the sandy shelf.
  vec2 ca=q*1.91+2.33*broad+current*.083;
  float l=sin(ca.x+sin(ca.y+clock*.43))+cos(ca.y+sin(1.32*ca.x-clock*.46))+.57*sin(ca.y*.82-ca.x+t*.63);
  float caustic=pow(1.-saturate(abs(l)*1.59),4.);
  float spec=pow(saturate((current.x-current.y*.7)*.27+.19),11.);
  base*=1.+(.014*swell+.019*(broad-.5))*ocean;
  base+=foam*ocean*(.044*caustic*shallows+.023*spec);
  vec2 fishUV=uv+inv*(.34*current+.57*wave);
  fishUV.y=1.-fishUV.y;
  vec2 shadowPos=fishUV+vec2(-4.8,7.8)*inv;
  float shadow=texture(fauna,shadowPos).a*.36;
  shadow+=.16*(texture(fauna,shadowPos+inv*vec2(1.8,.7)).a+
       texture(fauna,shadowPos+inv*vec2(-1.8,-.7)).a+
       texture(fauna,shadowPos+inv*vec2(-.5,1.8)).a+
       texture(fauna,shadowPos+inv*vec2(.5,-1.8)).a);
  base*=1.-(.13+.31*shallows)*shadow;
  vec4 animal=texture(fauna,fishUV);
  vec3 creature=animal.rgb/max(.001,animal.a);
  float coverage=animal.a*ocean;
  creature=mix(creature,foam,.059*caustic+.043*spec);
  vec3 scene=mix(base,creature,coverage);
  float crumbs=0.;
  if(food.w>0.) {
    for(int i=0;i<8;i++) {
      float a=float(i)*2.4+.8*food.z;
      vec2 pt=food.xy/scale+(3.+float(i)*2.6)*vec2(cos(a),sin(a))*(.4+food.z*.57);
      float d=length(p-pt);
      crumbs+=1.-smoothstep(.57,1.93,d);
    }
    crumbs*=food.w*ocean;
    scene=mix(scene,vec3(1.,.884,.47),saturate(crumbs));
  }
  crest=clamp(crest,-.92,.92);
  scene+=foam*(.33*max(0.,crest)+.15*min(0.,crest))*ocean;
  float alpha=1.;
  if(mode==1) {
    // NSPanel mode must work above both black and white text. Keep the
    // center nearly clear and reserve the strongest paint for open gutters.
    float gutter=max(1.-smoothstep(.04,.344,uv.x),smoothstep(.77,.995,uv.x));
    float bottom=smoothstep(.81,1.,uv.y);
    float edges=max(max(gutter,bottom*.62),.45*(1.-smoothstep(.018,.21,uv.y)));

    float fine=clamp(.128+.177*edges+.043*bottom*gutter,0.,.43);
    float visible=clamp(.248+.269*edges,0.,.57);
    float ink=saturate(coverage+crumbs+max(0.,crest)*1.7);

    vec3 lightFish=mix(creature*.8+vec3(.0,.06,.03),vec3(.015,.197,.301),.79*smoothstep(.6,.9,creature.b));
    vec3 darkFish=mix(creature,vec3(.72,.962,1.),.12);
    vec3 fg=mix(lightFish,darkFish,dark);
    vec3 bg=mix(base,base*vec3(.93,1.06,1.09),dark);
    scene=mix(bg,fg,coverage)+(mix(-.23,.41,dark)*crest+.2*crumbs)*ocean;
    alpha=min(.61,mix(fine,visible,ink)*strength);
  } else if(mode==2) {
    // Real background under the host UI. The target text column may be
    // narrower than the window, leaving open water on both sides.
    float content=band(uv.x,focus.x,focus.y);
    float side=1.-smoothstep(sidebar-.012,sidebar+.012,uv.x);
    float controls=1.-smoothstep(.038,.16,uv.y);
    float middle=smoothstep(.04,.33,uv.y)*(1.-smoothstep(.62,.96,uv.y));
    float focusMask=max(max(controls,.28*side),content*mix(.58*middle,1.,reading));
    float lift=clamp(.035+.10*side+.31*focusMask+.015*smoothstep(.84,1.,uv.y),.0,.56);
    float brightness=dot(scene,vec3(.27,.58,.15));
    vec3 inked=scene*(1.-(.08+.34*focusMask+.14*side)*smoothstep(.24,.84,brightness));
    float paper=clamp(.18+.15*side+.52*focusMask+.06*reading,0.,.89);
    vec3 lightUI=mix(scene,vec3(.959,.992,1.),paper);
    vec3 darkUI=mix(inked,vec3(.016,.072,.137),lift*.96);
    scene=mix(mix(vec3(.972,.99,1.),vec3(.017,.058,.104),dark),mix(lightUI,darkUI,dark),strength);
  }
  outColor=vec4(clamp(scene,0.,1.)*alpha,alpha);
}`;
