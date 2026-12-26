import test from 'node:test';
import assert from 'node:assert/strict';
import {reflectionPlane,reflectionRefreshDue} from '../island/planar-reflection.js';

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

test('the East Docks ramp gives the only mirror to the sea beyond the raised streets',()=>{
 for(const [x,z] of [[1170,223],[1219,290],[350,0],[790,-500]])assert.equal(reflectionPlane({x,z}),14.05);
 for(const [x,z] of [[1219.01,290],[1253,290],[1287,237],[790,-501],[790,501],[-748,284]])assert.equal(reflectionPlane({x,z}),.2);
 assert.equal(reflectionRefreshDue({allowAuto:false,planeChanged:reflectionPlane({x:1219,z:290})!==reflectionPlane({x:1220,z:290})}),true);
});
