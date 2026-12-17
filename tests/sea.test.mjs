import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TapGesture} from '../src/web/gesture.mjs';
import {Sea} from '../src/web/world.mjs';
import {animalMeshes} from '../src/web/mesh.mjs';

function runFor(scene,seconds,step) {
  for(let i=0;i<Math.round(seconds*30);i++) {
    if(step) step(i);
    scene.step(1/30);
  }
}
test('geometry is finite, indexed, and includes 5 families',()=>{
  const ms=animalMeshes();
  assert.equal(ms.length,5);
  for(const {data,idx} of ms) {
    assert.ok(data.every(Number.isFinite));assert.equal(data.length%6,0);
    assert.ok(idx.every(n=>n>=0&&n<data.length/6));assert.equal(idx.length%3,0);
  }
});
test('motion remains stable after rapid movement, clicks and window resizing',()=>{
  const scene=new Sea(1492,839);
  for(const [w,h] of [[1492,839],[430,890],[2560,1080],[780,450],[300,240],[1270,870]]) {
    scene.resize(w,h);
    runFor(scene,18,i=>{
      if(i%2===0)scene.point(w*(Math.sin(i*.017)+1)*.5,h*(Math.sin(i*.073)+1)*.5,i%30===0);
      if(i%90===0)scene.setDensity([.38,.68,1][i/90%3]);
      assert.ok(scene.waves.length<=1);
      if(i%4!==0)return;
      for(const a of scene.actors.filter(f=>!f.hidden)) {
        assert.ok([a.angle,a.phase,a.turn,a.speed,a.x,a.y].every(Number.isFinite));
        assert.ok(a.x>=0&&a.x<=w&&a.y>=0&&a.y<=h);
        assert.ok(a.x/scene.view.shoreX+a.y/scene.view.shoreY>=1.039);
        assert.ok(Math.abs(a.turn)<=1.001&&a.speed>=0);
      }
    });
  }
});
test('feeding attracts a local group, leaves other shoals in motion, then ends',()=>{
  const scene=new Sea(1492,839);
  const x=808,y=406,d=a=>Math.hypot(a.x-x,a.y-y);
  scene.point(x,y,true);
  const visitors=Array.from(scene.food.visitors);
  const initial=visitors.reduce((v,a)=>v+d(a),0);
  assert.ok(visitors.length>10 && visitors.length<=16);
  runFor(scene,2.8);
  const after=visitors.reduce((v,a)=>v+d(a),0);
  assert.ok(after<initial*.57);
  assert.equal(scene.waves.length,0);
  runFor(scene,4);
  assert.equal(scene.food,null);
  assert.equal(scene.waves.length,0);
});
test('walking the pointer cannot create waves or change swimming',()=>{
  const calm=new Sea(1492,839),moving=new Sea(1492,839);
  for(let i=0;i<340;i++) {
    moving.point(662+Math.sin(i*.12)*620,404+Math.cos(i*.286)*392,false);
    moving.point(1400-i,814-i);
    calm.step(1/30);moving.step(1/30);
    assert.equal(moving.waves.length,0);assert.equal(moving.food,null);
  }
  assert.deepEqual(calm.actors.map(a=>[a.x,a.y]),moving.actors.map(a=>[a.x,a.y]));
});
test('one short ring on a valid click, no stacked waves or wake on sand',()=>{
  const sea=new Sea(1460,834);
  for(const [x,y] of [[0,0],[5,7],[-1,384],[90,950],[NaN,204],[Infinity,4]])sea.point(x,y,true);
  assert.equal(sea.waves.length,0);assert.equal(sea.food,null);
  sea.point(602,403,true);
  assert.equal(sea.waves.length,1);
  sea.point(620,420,true);
  assert.equal(sea.waves[0].x,602);
  runFor(sea,.4);
  sea.point(920,697,true);
  assert.equal(sea.waves.length,1);assert.equal(sea.waves[0].x,920);
  runFor(sea,1.2,i=>sea.point(i*10,520));
  assert.equal(sea.waves.length,0);
  sea.clearInteraction();assert.equal(sea.food,null);
});
test('a gesture fires on release and cannot be a drag, secondary pointer, hold or cancellation',()=>{
  const t=new TapGesture();
  assert.equal(t.end(1,1,20),false);
  t.start(12,23,0);assert.ok(t.end(12,24,110));
  t.start(12,23,200);t.move(26,39);assert.equal(t.end(12,23,300),false);
  t.start(5,4,400);assert.equal(t.end(5,4,980),false);
  t.start(31,41,1000,2);assert.equal(t.end(30,40,1120,3),false);
  t.start(31,41,1200);t.reset();assert.equal(t.end(31,41,1211),false);
});
test('large animals mostly keep clear of each other and corner the reef',()=>{
  const scene=new Sea(1440,850);
  let crowded=0,total=0;
  runFor(scene,120,i=>{
    if(i%10!==0)return;
    for(const f of scene.bigAnimals) {
      if(scene.bigAnimals.some(g=>f!==g&&Math.hypot(g.x-f.x,g.y-f.y)<(g.size+f.size)*.34*scene.scale))crowded++;
      total++;
    }
  });
  assert.ok(crowded/total<.025);
});
