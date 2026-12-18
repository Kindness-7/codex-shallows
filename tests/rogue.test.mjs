import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun} from '../src/web/rogue.mjs';

function seededRun(fish,seed=1) {
  return createRun(fish,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
}

for(const fish of [true,false]) {
  const name=fish?'fish':'sprout';
  test(name+' can win a complete seeded run with movement and card choices',()=>{
    const s=seededRun(fish),h=s.hero;
    const distance=e=>Math.hypot(h.x-e.x,h.y-e.y);
    for(let j=0;j<14400;j++){
      if(s.phase==='draft'){
        assert.equal(new Set(s.cards.map(c=>c.name)).size,3);
        s.choose(0);continue;
      }
      if(s.phase==='shop'){s.choose(0);s.next();continue}
      if(s.phase==='rest'){s.next();continue}
      if(s.phase!=='play')break;
      const a=s.time*1.65;
      const target=fish?s.enemies.filter(e=>e.r<h.r).sort((a,b)=>distance(a)-distance(b))[0]:
        {x:480+212*Math.cos(a),y:300+165*Math.sin(a)};
      s.tick(1/60,target?target.x-h.x:0,target?target.y-h.y:0);
    }
    assert.equal(s.phase,'won');
    assert.equal(s.wave,5);
    assert.ok(s.level>1);
    assert.ok(fish?h.r>30:s.gear.length>1);
  });
  test(name+' death ends combat and a fresh run resets progression',()=>{
    const s=seededRun(fish);
    s.hero.hp=1;s.hero.inv=0;
    Object.assign(s.enemies[0],{x:480,y:292,r:35,hp:99});
    s.tick(.01,0,0);
    assert.equal(s.phase,'lost');
    s.tick(.1,1,0);
    assert.equal(s.time,.01);
    assert.equal(seededRun(fish).level,1);
    assert.equal(seededRun(fish).coins,0);
  });
}
test('shop charges for rerolls and prevents overspending and duplicate purchases',()=>{
  const s=seededRun(false);
  s.time=20;s.tick(.01,0,0);
  assert.equal(s.phase,'shop');
  s.choose(0);assert.equal(s.gear.length,1);
  s.coins=50;s.reroll();assert.equal(s.coins,48);
  s.choose(0);s.choose(0);assert.equal(s.gear.length,2);
  assert.equal(s.coins,48-s.cards[0].cost);
});
