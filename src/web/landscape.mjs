// Precompute the ridges at a fixed design resolution. The sky, reflections,
// glints and animals are evaluated at the current time in the fragment pass.
export function ridgeTexture(night) {
  const W=2048,H=1152,random=seeded(night?10984:52018);
  const plate=document.createElement('canvas');plate.width=W;plate.height=H;
  const ctx=plate.getContext('2d');
  const jitter=()=>random()-.5;
  function line(anchors,rough) {
    const y=new Float64Array(W+1);
    const base=anchors.map(v=>v*H);
    for(let i=0;i<=W;i++) {
      const u=i*(base.length-1)/W;
      y[i]=mix(base[Math.floor(u)],base[Math.min(base.length-1,Math.floor(u)+1)],u-Math.floor(u));
    }
    for(let d=256;d>=2;d/=2) {
      let a=jitter();
      for(let i=0;i<W;i+=d) {
        const b=jitter();
        for(let k=0;k<d;k++) y[i+k]+=mix(a,b,k/d)*rough*Math.pow(d,.73);
        a=b;
      }
    }
    return y;
  }
  function trace(y) {
    ctx.beginPath();ctx.moveTo(0,H);
    for(let i=0;i<=W;i++)ctx.lineTo(i,y[i]);
    ctx.lineTo(W,H);ctx.closePath();
  }
  function band(anchors,colors,rough=1,trees=0,snow=false) {
    const y=line(anchors,rough);
    const top=Math.min(...y),bottom=Math.max(...y);
    const g=ctx.createLinearGradient(0,top,0,Math.min(H,bottom+(night?58:100)));
    g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);
    ctx.fillStyle=g;trace(y);ctx.fill();
    if(snow) {
      // Each sun-facing facet runs downhill from its own piece of skyline.
      ctx.save();ctx.clip();
      for(let layer=0;layer<3;layer++) {
        for(let x=0;x<W;) {
          const end=Math.min(W,x+Math.ceil(1+random()*(layer===0?51:17)));
          const sun=(y[x]-y[end])/(end-x);
          const length=(layer===0?155:78)*(.28+.95*random())*clamp((.705-y[x]/H)*5,.16,1);
          let px=x,py=y[x]-1;
          ctx.beginPath();ctx.moveTo(px,py);
          for(let i=x;i<end;i++)ctx.lineTo(i,y[i]-1);
          const side=(sun>.05?-.7:.43)+jitter()*.45;
          for(let k=0;k<8;k++) {
            px+=length*(side+jitter()*.52)/8;py+=length/8;
            ctx.lineTo(px+jitter()*5,py);
          }
          ctx.lineTo(x+jitter()*8+length*side*.5,y[x]+length*.31);
          ctx.closePath();
          ctx.fillStyle=sun>-.1?
            'rgba(203,238,250,'+(.11+random()*.44)+')':
            'rgba(8,19,58,'+(.18+random()*.35)+')';
          ctx.fill();x=end;
        }
      }
      ctx.restore();
    }
    if(trees>0) {
      for(let i=0;i<W;i+=Math.max(1,Math.floor(random()*trees*.15))) {
        const h=trees*(.25+random()**1.6);
        const w=h*(.14+.11*random());
        const x=i+jitter(),base=y[i]+h*.16+2;
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,base-h);
        for(const side of [1,-1]) {
          if(side<0)ctx.moveTo(x,base-h);
          for(let j=1;j<=6;j++) {
            const k=j/6;
            ctx.lineTo(x+side*w*k,base-h*(1-k));
            ctx.lineTo(x+side*w*k*.48,base-h*(1-k*.89));
          }
          ctx.lineTo(x,base+2);ctx.closePath();
        }
        ctx.fill();
      }
    }
    return y;
  }
  if(night) {
    band([.53,.47,.57,.515,.556,.492,.56,.61,.555,.553,.603,.50,.565,.525,.46,.52,.51],['#55719e','#6295ac'],1.09,0,true);
    band([.477,.43,.527,.591,.535,.638,.588,.628,.655,.623,.646,.55,.516,.56,.494,.422,.481,.454,.422],['#162f58','#32578a'],1.27,0,true);
    band([.562,.577,.604,.648,.625,.68,.651,.681,.686,.646,.674,.62,.624,.587,.562,.572,.507],['#172749','#294770'],.49,3);
    band([.575,.633,.65,.683,.692,.703,.709,.694,.701,.687,.635,.668,.609],['#0b1834','#132644'],.42,13);
    const coast=band([.648,.67,.694,.704,.706,.711,.716,.712,.706,.71,.707,.68,.657],['#060f23','#0b213b'],.19,10);
    for(let j=0;j<68;j++) {
      const x=Math.floor((.165+random()*.154)*W),y=coast[x]+random()*6;
      ctx.fillStyle='rgba(255,200,124,'+random()+')';ctx.fillRect(x,y,1+random()*3,1.6);
    }
    // An island of near pine silhouettes on the western bank.
    const bank=line([.60,.67,.707,.724,.742,.767,.77,.75,.75],.37);
    for(let k=0;k<450;k++) {
      const x=Math.floor(random()*W*.33),h=12+random()**3*128*(1-x/(W*.33));
      const y=bank[x]+5;
      ctx.fillStyle='#051326';ctx.beginPath();ctx.moveTo(x,y-h);
      for(let i=1;i<=18;i++) {
        const u=i/18;
        ctx.lineTo(x+.17*h*u*(1+jitter()*.67),y-h+h*u);
        ctx.lineTo(x+.09*h*u,y-h+h*u*.91);
      }
      ctx.lineTo(x,y);
      for(let i=18;i>=1;i--) {
        const u=i/18;
        ctx.lineTo(x-.18*h*u*(1+jitter()*.57),y-h+h*u);
        ctx.lineTo(x-.08*h*u,y-h+h*u*.87);
      }
      ctx.fill();
    }
    ctx.fillStyle='#051326';trace(bank);ctx.fill();
  } else {
    band([.43,.46,.49,.509,.48,.54,.52,.473,.512,.459,.504,.448,.45,.421,.44,.398],['#f29481','#ffcb9b'],.44);
    band([.414,.417,.50,.52,.555,.554,.522,.562,.562,.539,.515,.57,.506,.494,.441,.449],['#c86978','#fdb28a'],.64);
    band([.492,.53,.52,.563,.578,.547,.573,.611,.633,.589,.56,.535,.536,.558,.501],['#a55473','#f1a187'],.51,3);
    band([.46,.505,.576,.595,.632,.678,.674,.631,.652,.594,.584,.617,.593,.544],['#80446b','#db8590'],.43,6);
    band([.59,.582,.635,.626,.65,.68,.718,.711,.664,.655,.598,.581],['#643764','#cf8398'],.61,8);
    band([.639,.664,.679,.714,.769,.802,.748,.721,.744,.662,.65,.59,.609],['#48305d','#975e89'],.45,11);
    band([.688,.736,.76,.811,.81,.864,.806,.79,.741,.775,.686],['#2b2450','#755484'],.63,13);
    band([.846,.795,.832,.859,.909,.945,.898,.836,.828,.732,.718],['#241f43','#4e3867'],.52,22);
    band([.74,.824,.934,.981,1.02,1.064,1.003,.979,.904,.89,.826],['#171a35','#201d3f'],.49,44);
  }
  return plate;
}

const landscapeShader=`#version 300 es
precision highp float;
precision highp int;
in vec2 texcoord;
out vec4 outColor;
uniform sampler2D scenery;
uniform vec2 size,photoAspect,focus;
uniform float clock,density,reading,sidebar,strength,dark;
uniform int mode;
uniform vec3 tap;
float clamp01(float x) {return clamp(x,0.,1.);}
float hash2(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.10319,.10302,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p) {
  vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
             mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y);
}
vec2 norm(vec2 delta) {return delta*vec2(size.x/size.y,1.);}
float r1(float x) {return fract(sin(x*5.327)*3152.42);}
float square(float x){return x*x;}
float haze(vec2 p) {
  float f=.5*noise2(p);p=p*2.09+15.42;
  f+=.27*noise2(p);p=p*2.17-9.3;
  f+=.14*noise2(p);p=p*2.04+12.54;
  return f+.09*noise2(p);
}
`;
const landscapeOutput=`
void main(){
  vec2 uv=texcoord;
  vec3 picture=paint(uv);
  float a=1.;
  if(mode==1) {
    float gutter=max(1.-smoothstep(.04,.35,uv.x),smoothstep(.73,1.,uv.x));
    float ledge=max(gutter,.8*smoothstep(.75,1.,uv.y));
    a=min(.43,(.115+.17*ledge)*strength);
    if(dark>.5) picture=mix(picture,vec3(.85,.84,1.),.047);
  } else if(mode==2) {
    float col=smoothstep(focus.x-.15,focus.x+.1,uv.x)*(1.-smoothstep(focus.y-.1,focus.y+.15,uv.x));
    float header=1.-smoothstep(.05,.22,uv.y);
    float mask=max(header,max(col*mix(.46,1.,reading),1.-smoothstep(sidebar-.03,sidebar+.01,uv.x)));
    float paper=clamp(.18+.5*mask+.07*reading,0.,.91);
    vec3 pale=mix(picture,vec3(.975,.989,1.),paper);
    vec3 ink=mix(picture,vec3(.012,.029,.084),.056+mask*.54);
    picture=mix(mix(vec3(.975,.989,1.),vec3(.013,.028,.07),dark),mix(pale,ink,dark),strength);
  }
  outColor=vec4(a*clamp(picture,0.,1.),a);
}`;

// Shared compositor for independent scene shaders. The GPU is idle when
// hidden. Switching to a new scene releases the old shader and texture.
export function sceneryLayer({canvas,width,height},source,shader) {
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,
      depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
  if(!gl)throw Error('此设备的 WebGL 2 不可用');
  const program=pipeline(gl,waterVS,landscapeShader+shader+landscapeOutput);
  const tex=texture(gl);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  const ratio=source.width/source.height;
  let clock=0,eventAge=20,x=0,y=0;
  return {
    resize(w,h){width=w;height=h;},
    configure(){},
    step(dt,speed){clock+=dt*speed;eventAge+=dt;},
    tap(px,py){if(eventAge<.26)return;eventAge=0;x=px/width;y=py/height;},
    clear(){eventAge=20;},
    stats:()=>({effect:eventAge<2}),
    draw(p) {
      const dpr=Math.min(devicePixelRatio||1,p.mode===0?1.6:1.2,Math.sqrt(2400000/(width*height)));
      const w=Math.max(2,Math.round(width*dpr)),h=Math.max(2,Math.round(height*dpr));
      if(w!==canvas.width || h!==canvas.height){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
      gl.useProgram(program.prog);
      const u=program.u;
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(u.scenery,0);
      gl.uniform2f(u.size,width,height);
      if(u.photoAspect)gl.uniform2f(u.photoAspect,Math.min(1,width/height/ratio),Math.min(1,ratio*height/width));
      gl.uniform3f(u.tap,x,y,eventAge);
      gl.uniform1f(u.clock,clock);gl.uniform1i(u.mode,p.mode);
      gl.uniform1f(u.density,p.density);gl.uniform1f(u.reading,p.reading);
      gl.uniform2f(u.focus,p.left,p.right);
      gl.uniform1f(u.sidebar,p.sidebar);gl.uniform1f(u.strength,p.strength);gl.uniform1f(u.dark,p.dark?1:0);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    destroy(){gl.deleteProgram(program.prog);gl.deleteTexture(tex);}
  };
}
