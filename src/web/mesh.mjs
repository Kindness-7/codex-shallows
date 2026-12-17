// Local +X points towards the nose, +Z is up. All species are 3D surfaces
// with articulated fins. No sprite frames or screen-space shape morphing.
function makeSurface() {
  const vertices=[], indices=[];
  function grid(part, cols, rows, sample) {
    const base=vertices.length/6;
    for (let j=0;j<=rows;j++) {
      for (let i=0;i<=cols;i++) {
        const u=i/cols,v=j/rows;
        const [x,y,z,s=u,t=v]=sample(u,v);
        vertices.push(x,y,z,s,t,part);
        if (i<cols && j<rows) {
          const a=base+i+j*(cols+1), b=a+cols+1;
          indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
  }
  function oval(part,x,y,z,w,h,d,n=12,custom) {
    grid(part,n,Math.max(5,n/2),(u,v)=>{
      const b=(v-.5)*Math.PI, a=u*2*Math.PI;
      const xx=Math.cos(a)*Math.cos(b), yy=Math.sin(a)*Math.cos(b),zz=Math.sin(b);
      return custom?custom(xx,yy,zz):[x+xx*w,y+yy*h,z+zz*d,xx,yy];
    });
  }
  return {grid,oval,finish:()=>({data:new Float32Array(vertices),idx:new Uint16Array(indices)})};
}

function fishMesh(shark=false) {
  const {grid,oval,finish}=makeSurface();
  // The fusiform body narrows to the caudal peduncle. Longitudinal s is
  // reused by the lateral line, paired fins, gill slits and tail oscillator.
  grid(0,shark?34:13,shark?16:8,(s,t)=>{
    const b=t*Math.PI*2;
    const r=Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(s,.73))),.62)*(1-.34*s)+.17*s*s;
    const x=.43-.825*s;
    return [x,Math.cos(b)*r*(shark?.084:.101),Math.sin(b)*r*(shark?.082:.112),s,Math.cos(b)];
  });
  for(const side of [-1,1]) {
    // Forked caudal fin, two swept lobes, separate paired pectorals.
    grid(1,5,3,(u,v)=>{
      const tip=shark?.64:.60;
      const x=-.354-(tip-.354)*u+.06*v*u;
      const y=side*(.012+u*(.14-.145*v)+.015*Math.sin(u*Math.PI));
      return [x,y,(shark?.034:.017)*(1-v)*Math.sin(u*Math.PI),u,v];
    });
    grid(2,shark?10:4,3,(u,v)=>{
      const x=(shark?.176:.204)-u*(shark?.16:.17)-v*(shark?.184:.118)*(1-u);
      const y=side*(.048 + (shark?.174:.089)*u+.016*Math.sin(v*Math.PI)*u);
      return [x,y,.009-.037*u+.021*Math.sin(v*Math.PI),u,v];
    });
    if(shark) {
      grid(2,6,2,(u,v)=>[-.095-.11*u-.087*v*(1-u),side*(.028+.064*u),-.014-.022*u,u,v]);
      oval(3,.314,.06*side,.029,.010,.009,.009,10);
    }
  }
  if (shark) {
    grid(4,8,4,(u,v)=>[.101-.154*v*(1-u)-.138*u,(v-.5)*.032*(1-u),.055+.119*u,u,v]);
    grid(4,4,3,(u,v)=>[-.201-.059*v*(1-u)-.058*u,(v-.5)*.02*(1-u),.022+.046*u,u,v]);
  }
  return finish();
}

function turtleMesh() {
  const {grid,oval,finish}=makeSurface();
  // Arched, slightly heart-shaped carapace, tapered tail and ridged rim.
  grid(10,72,18,(t,r)=>{
    const b=t*Math.PI*2, x=r*Math.cos(b), y=r*Math.sin(b);
    const scallop=1+.011*r*r*r*Math.cos(24*b);
    return [x*.347-.058-.025*y*y,y*.281*(1+.20*x)*scallop,.043+.139*Math.pow(1-r*r,.67),x,y];
  });
  oval(11,-.043,0,.01,.35,.275,.087,26);
  oval(11,.274,0,.008,.107,.076,.054,16);
  oval(12,.377,0,.041,.114,.081,.073,22,(x,y,z)=>[.376+.113*x,.085*y*(1-.19*x),.031+z*.072+.019*x,x,y]);
  oval(11,-.393,0,.012,.058,.024,.024,12);
  for (const side of [-1,1]) {
    oval(3,.433,side*.057,.074,.015,.011,.012,12);
    oval(15,.438,side*.056,.085,.004,.004,.003,8);
    // Long tapered front flippers have a pronounced shoulder and a thin tip.
    grid(13,23,10,(u,t)=>{
      const a=t*2*Math.PI, c=Math.cos(a);
      const r=Math.pow(Math.max(0,1-u),.62)*(.075+.053*Math.sin(u*Math.PI));
      const x=.195+.128*Math.sin(u*Math.PI*.95)-.202*u*u+r*c;
      const y=side*(.13+.47*u+.017*c);
      return [x,y,.028+.062*Math.sin(u*Math.PI)+Math.sin(a)*r*.35,u,c];
    });
    grid(14,13,10,(u,t)=>{
      const a=t*2*Math.PI;
      const r=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.46);
      return [-.20-.235*u,side*(.118+.11*u+Math.cos(a)*.067*r),.018+Math.sin(a)*r*.026-.022*u,u,Math.cos(a)];
    });
  }
  return finish();
}

function rayMesh() {
  const {grid,oval,finish}=makeSurface();
  // The low, continuous disc joins directly to the ray's broad wings.
  grid(20,32,48,(u,v)=>{
    const span=v*2-1, a=Math.abs(span);
    const leading=.342-.552*Math.pow(a,1.25)+.035*Math.cos(a*5.9);
    const trailing=-.29+.104*Math.sin(a*Math.PI*.86)+.046*a;
    const x=leading*(1-u)+trailing*u;
    const z=(.109*Math.exp(-span*span*17)+.034*(1-a))*Math.sin(u*Math.PI);
    return [x,.541*span,z,u,span];
  });
  for(const side of [-1,1]) {
    oval(20,.302,side*.075,.037,.088,.054,.041,14,(x,y,z)=>[.30+x*.086,side*(.075+y*.054),.033+z*.033,x*.085,.138+y*.081]);
    oval(3,.293,.104*side,.073,.016,.013,.011,10);
    grid(21,8,3,(u,v)=>[.284+.146*u-.046*v*(1-u),side*(.094-.049*u+.047*v),.029+.013*Math.sin(Math.PI*u),u,v]);
  }
  grid(22,36,7,(u,t)=>{
    const r=.026*Math.pow(1-u,2.9)+.0035;
    return [-.226-.697*u,Math.cos(t*Math.PI*2)*r,Math.sin(t*Math.PI*2)*r+.013,u,t];
  });
  return finish();
}
export function animalMeshes() {
  const fish=fishMesh();
  return [fish,fish,turtleMesh(),rayMesh(),fishMesh(true)];
}
