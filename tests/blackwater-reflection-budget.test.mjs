import test from 'node:test';
import assert from 'node:assert/strict';
import {reflectionRefreshDue} from '../island/planar-reflection.js';

test('reflection budget adapts to load without starving forced refreshes',()=>{
  const frame={moved:true,now:90,lastRenderAt:0};
  assert.equal(reflectionRefreshDue(frame),true);
  assert.equal(reflectionRefreshDue({...frame,pressure:1}),false);
  assert.equal(reflectionRefreshDue({...frame,pressure:1,now:150}),true);
  assert.equal(reflectionRefreshDue({now:899,lastRenderAt:0,pressure:1}),false);
  assert.equal(reflectionRefreshDue({now:900,lastRenderAt:0,pressure:1}),true);
  for(const key of ['force','dirty','exitingWater','planeChanged']){
    assert.equal(reflectionRefreshDue({...frame,allowAuto:false,pressure:1,[key]:true}),true);
  }
});
