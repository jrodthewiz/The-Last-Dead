import test from 'node:test';
import assert from 'node:assert/strict';
import {ferryTopside} from '../island/ferry-topside.js';

test('ferry exhaust seats on the boat deck and the mast ties into the wheelhouse roof',()=>{
  const boxes=[],rods=[];
  const x=1250;
  ferryTopside({box:(...b)=>boxes.push(b),rod:(...r)=>rods.push(r)},x);
  const near=(a,b)=>Math.abs(a-b)<1e-6;
  const stack=boxes.filter(([u,,z])=>u===x&&z>294.8);
  let top=18.6;
  for(const [u,y,z,w,h,d] of stack){
    assert.ok(z-d/2>294.775,'keep the eyebrow over the bridge clear');
    assert.ok(y-h/2<=top+.00001,'no daylight under the funnel');
    top=Math.max(top,y+h/2);
  }
  assert.ok(near(top,26.04));
  assert.equal(rods.filter(([a])=>near(a[1],top)).length,2);
  assert.equal(rods.filter(([a,b])=>near(a[1],23.5)&&near(b[1],28.35)).length,3);
  for(const [a,b,r] of rods){
    assert.ok(a.concat(b).every(Number.isFinite)&&r>0);
    if(near(a[1],23.5))assert.ok(Math.abs(x-a[0])<6.85&&Math.abs(a[2]-288.85)<5.925);
  }
  assert.ok(boxes.length+rods.length<48);
});
