import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,roadAt,terrainHeight} from '../island/data.js';
import {coastalUnderstory} from '../island/visual-details.js';
import {accessReserved} from '../island/access-plan.js';

test('sheltered fern groups stay rooted under coastal trees outside roads and entrances',()=>{
  const data=createWorldData(),plants=[];
  const count=coastalUnderstory({add:(...a)=>plants.push(a)},data);
  assert.equal(count,plants.length);
  assert.ok(count>0&&count<2400,String(count));
  for(const [shape,x,y,z,w,h,d,colour,angle,rotation] of plants){
    const {distance,width}=roadAt(x,z);
    assert.ok(distance>=width*.5+2.1);
    assert.ok(['fern','sedge'].includes(shape));
    assert.ok(Math.abs(rotation.length()-1)<1e-6);
    assert.ok([w,h,d].every(v=>v>0&&v<3));
    assert.ok(Math.abs(y-terrainHeight(x,z))<.051);
    assert.equal(!!accessReserved(data.accessPaths,x,z,1.1),false);
  }
});
