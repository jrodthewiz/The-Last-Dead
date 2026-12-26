import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,roadAt,terrainHeight} from '../island/data.js';
import {accessReserved} from '../island/access-plan.js';
import {coastalThickets} from '../island/visual-details.js';
import {shrubSprays} from '../island/leaf-sprays.js';

test('evergreen thickets have rooted stems and preserve clear walking routes',()=>{
 const data=createWorldData(),plants=[];
 const n=coastalThickets({geometries:{},add:(...a)=>plants.push(a)},data);
 assert.ok(n===plants.length&&n>400&&n<1550,String(n));
 for(const [shape,x,y,z,w,h] of plants){
  const road=roadAt(x,z),edge=road.distance-road.width/2;
  assert.ok(shape==='thicket'&&edge>=2.18);
  assert.ok(!accessReserved(data.accessPaths,x,z,1.85));
  assert.ok(h>0&&h<=(edge<4?.68:1.44));
  assert.ok(Math.abs(y-terrainHeight(x,z))<.051);
 }
 const g=shrubSprays();
 assert.equal(g.index.count,120*3);
 assert.ok(g.attributes.position.array.every(Number.isFinite));
 for(let i=0;i<6;i++)assert.equal(g.attributes.position.getY(i*40),0);
});
