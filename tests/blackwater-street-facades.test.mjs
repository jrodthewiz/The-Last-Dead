import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {streetFinish} from '../island/street-facades.js';
const blocks=createWorldData().buildings;
test('all city addresses carry a stable masonry finish and village shells keep their timber',()=>{
 const seen=new Map();
 for(const b of blocks){
  const role=streetFinish(b);
  assert.equal(role,streetFinish({...b}));
  assert.equal(role===1,b.district==='village');
  assert.ok(role>=1&&role<1.5);
  if(!seen.has(b.district))seen.set(b.district,new Set());
  seen.get(b.district).add(role);
  if(b.district!=='village')assert.equal(b.baseY,14);
 }
 for(const district of ['downtown','oldtown'])assert.ok(seen.get(district).size>=3);
});
