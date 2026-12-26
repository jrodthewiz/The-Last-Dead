import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorldData} from '../island/data.js';
import {acrossStreet} from '../island/street-glazing.js';

test('each facade sees the nearest overlapping roof or an unobstructed horizon',()=>{
 const base={x:0,z:0,w:10,d:12,baseY:14,tiers:[{y:0,h:10}]};
 const targets=[base,{...base,z:57},{...base,z:32,tiers:[{y:0,h:12},{y:12,h:21}]},{...base,z:20,x:12},{...base,x:-26}];
 assert.deepEqual(acrossStreet(targets,base,0),{distance:20,roof:47});
 assert.deepEqual(acrossStreet(targets,base,1),{distance:64,roof:14});
 assert.deepEqual(acrossStreet(targets,base,2),{distance:64,roof:14});
 assert.deepEqual(acrossStreet(targets,base,3),{distance:16,roof:24});
 const blocks=createWorldData().buildings;
 let facades=0,water=0;
 for(const b of blocks.filter(b=>b.district!=='village'))for(let side=0;side<4;side++){
  const {distance,roof}=acrossStreet(blocks,b,side);
  assert.ok(distance>1&&distance<=64&&roof>=14&&Number.isFinite(roof),b.id);
  if(roof>14)facades++;else water++;
 }
 assert.ok(facades>300&&water>10);
});
