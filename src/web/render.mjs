import { animalMeshes } from './mesh.mjs';
import { animalVS,animalFS,waterVS,waterFS } from './shaders.mjs';

function pipeline(gl,vs,fs) {
  const prog=gl.createProgram();
  for (const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,text); gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh)||'Shader compile error');
    gl.attachShader(prog,sh); gl.deleteShader(sh);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(prog)||'Shader link error');
  const slots={};
  for(let i=0; i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++) {
    const name=gl.getActiveUniform(prog,i).name;
    slots[name.split('[')[0]]=gl.getUniformLocation(prog,name);
  }
  return {prog,u:slots};
}

function texture(gl) {
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return tex;
}

export class Lagoon {
  constructor(canvas,image) {
    const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,
      depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!gl) throw Error('此设备的 WebGL 2 不可用');
    this.gl=gl; this.canvas=canvas;
    this.fish=pipeline(gl,animalVS,animalFS);
    this.water=pipeline(gl,waterVS,waterFS);
    this.meshes=animalMeshes().map(({data,idx},species)=>{
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      const buffer=(target,value,usage=gl.STATIC_DRAW)=>{
        const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,value,usage);return b;
      };
      const vertex=buffer(gl.ARRAY_BUFFER,data),index=buffer(gl.ELEMENT_ARRAY_BUFFER,idx);
      function attr(id,n,stride,offset,divisor=0) {
        gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,stride*4,offset*4);
        gl.vertexAttribDivisor(id,divisor);
      }
      attr(0,3,6,0);attr(1,2,6,3);attr(2,1,6,5);
      const poses=new Float32Array(8*(species<2?192:4));
      const instances=buffer(gl.ARRAY_BUFFER,poses.byteLength,gl.DYNAMIC_DRAW);
      attr(3,4,8,0,1);attr(4,4,8,4,1);
      gl.bindVertexArray(null);
      return {vao,vertex,index,instances,poses,count:idx.length,used:0,species};
    });
    this.photo=texture(gl);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    this.animals=texture(gl);
    this.target=gl.createFramebuffer();
    this.depth=gl.createRenderbuffer();
    // Resolve coverage at the caudal fins before sampling the surface refraction.
    this.samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    this.resolve=this.samples>1?gl.createFramebuffer():null;
    this.color=this.resolve?gl.createRenderbuffer():null;

    this.w=0;this.h=0;
    gl.clearColor(0,0,0,0);
    gl.disable(gl.BLEND);
  }
  fit(world,mode) {
    const gl=this.gl,c=this.canvas;
    const cap=mode===0?3650000:2000000;
    const ratio=Math.min(mode===0?1.7:1.28,window.devicePixelRatio||1,Math.sqrt(cap/(world.w*world.h)));
    const w=Math.max(2,Math.round(world.w*ratio)),h=Math.max(2,Math.round(world.h*ratio));
    if(this.w===w && this.h===h) return;
    this.w=w;this.h=h;c.width=w;c.height=h;
    gl.viewport(0,0,w,h);
    gl.bindTexture(gl.TEXTURE_2D,this.animals);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.resolve||this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.animals,0);
    if (this.resolve) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.target);
      gl.bindRenderbuffer(gl.RENDERBUFFER,this.color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.RGBA8,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,this.color);
    }
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);
    if(this.resolve) gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.DEPTH_COMPONENT16,w,h);
    else gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('无法创建海洋画布');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  draw(world,prefs) {
    this.fit(world,prefs.mode);
    const gl=this.gl,t=world.time;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.target);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.fish.prog);
    gl.uniform2f(this.fish.u.size,world.w,world.h);
    gl.uniform1f(this.fish.u.clock,t);
    for(const mesh of this.meshes) mesh.used=0;
    for(const a of world.actors) {
      if(a.hidden) continue;
      const m=this.meshes[a.kind],buf=m.poses;
      let i=m.used*8;m.used++;
      buf[i++]=a.x;buf[i++]=a.y;buf[i++]=a.size*world.scale;buf[i++]=a.angle;
      buf[i++]=a.phase;buf[i++]=a.turn;buf[i++]=a.shade;buf[i++]=a.depth;
    }
    for(const m of this.meshes) {
      if(!m.used) continue;
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,m.instances);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,m.poses,0,m.used*8);
      gl.uniform1i(this.fish.u.species,m.species);
      gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,m.used);
    }
    gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
    if(this.resolve) {
      gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.resolve);
      gl.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(this.water.prog);
    const u=this.water.u;
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.photo);gl.uniform1i(u.plate,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.animals);gl.uniform1i(u.fauna,1);
    gl.uniform2f(u.size,world.w,world.h);
    gl.uniform4fv(u.crop,world.view.frame);
    gl.uniform1i(u.transposeSea,world.view.transpose?1:0);
    gl.uniform1f(u.scale,world.scale);gl.uniform1f(u.clock,t);
    const tap=world.waves[0];
    if(tap) gl.uniform4f(u.tap,tap.x,tap.y,t-tap.t,tap.power);
    else gl.uniform4f(u.tap,0,0,0,0);
    const f=world.food;
    if(f) gl.uniform4f(u.food,f.x,f.y,t-f.t,Math.max(0,1-(t-f.t)*.53)); else gl.uniform4f(u.food,0,0,0,0);
    gl.uniform1i(u.mode,prefs.mode);gl.uniform1f(u.strength,prefs.strength);
    gl.uniform1f(u.reading,prefs.reading);gl.uniform1f(u.dark,prefs.dark?1:0);
    gl.uniform2f(u.focus,prefs.left,prefs.right);
    gl.uniform1f(u.sidebar,prefs.sidebar);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  destroy() {
    const g=this.gl;
    for(const m of this.meshes) {
      g.deleteVertexArray(m.vao);
      for(const b of [m.vertex,m.index,m.instances])g.deleteBuffer(b);
    }
    g.deleteProgram(this.fish.prog);g.deleteProgram(this.water.prog);
    g.deleteFramebuffer(this.target);g.deleteRenderbuffer(this.depth);
    g.deleteTexture(this.photo);g.deleteTexture(this.animals);
    if(this.resolve){g.deleteFramebuffer(this.resolve);g.deleteRenderbuffer(this.color);}
  }
}
