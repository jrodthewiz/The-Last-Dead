import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,roadAt,terrainHeight} from '../island/data.js';
import {accessReserved} from '../island/access-plan.js';
import {cutBankPlants} from '../island/visual-details.js';

test('roadside colonies follow the steep shoulders, outside road and access widths',()=>{
 const data=createWorldData(),rows=[];
 const count=cutBankPlants({add:(...p)=>rows.push(p)},data);
 assert.ok(count===rows.length&&count>450&&count<2800,String(count));
 let steep=0;
 for(const [kind,x,y,z,w,h,d,,angle,q] of rows){
  const r=roadAt(x,z);
  assert.ok(r.distance>=r.width/2+(kind==='fern'?2.1:1.45));
  assert.ok(!accessReserved(data.accessPaths,x,z,1.1));
  assert.ok(Math.abs(terrainHeight(x,z)-y)<.06);
  assert.ok(Math.abs(q.length()-1)<1e-6);
  assert.ok([w,h,d].every(v=>v>0&&v<3));
  if(Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5))>.44)steep++;
 }
 assert.ok(steep>115, String(steep));
});
