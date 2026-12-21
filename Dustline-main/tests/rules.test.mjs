import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,stepMatch,reload,fire,blocked,segmentBlocked,WORLD} from '../rules.mjs';

test('movement follows yaw, normalizes diagonals and respects obstacles',()=>{
  const walls=[{x:0,z:11,w:6,d:1}];const m=createMatch(walls);
  for(let i=0;i<100;i++)stepMatch(m,.016,{forward:1});
  assert(m.player.z>11.8&&m.player.z<12.2);
  stepMatch(m,.1,{forward:1,yaw:Math.PI/2});assert(m.player.x<-.5);
  assert(blocked(walls,WORLD,.2,.43));assert(segmentBlocked(walls,0,15,0,0));assert(!segmentBlocked(walls,4,15,4,0));
});
test('fire, cooldown, kill reward, reload and victory',()=>{
  const m=createMatch();assert.equal(m.drones.filter(x=>x.alive).length,10);
  assert(fire(m,-1));assert(!fire(m,-1));assert(reload(m));assert(!fire(m,0));
  for(let i=0;i<24;i++)stepMatch(m,.05);
  assert.equal(m.player.ammo,24);assert.equal(m.player.reserve,119);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){if(m.player.ammo===0){reload(m);for(let k=0;k<24;k++)stepMatch(m,.05)}assert(fire(m,i)); for(let k=0;k<4;k++)stepMatch(m,.05)}
  assert.equal(m.kills,10);assert.equal(m.phase,'won');assert(m.events.some(e=>e.type==='win'));assert(!fire(m,-1));
});
test('shrinking zone eventually deals lethal damage outside the ring',()=>{
  const m=createMatch();m.player.x=77;m.player.z=77;
  for(let i=0;i<720;i++)stepMatch(m,.05);
  assert.equal(m.phase,'lost');assert(m.events.some(e=>e.source==='zone'));
  const safe=createMatch();safe.drones.forEach(d=>{d.alive=false});
  for(let i=0;i<960;i++)stepMatch(safe,.05);
  assert(safe.zone.radius<60);assert(safe.zone.next<35);assert.equal(safe.player.health,100);
});
