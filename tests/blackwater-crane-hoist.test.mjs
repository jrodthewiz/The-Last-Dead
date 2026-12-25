import test from 'node:test';
import assert from 'node:assert/strict';
import {craneHoist} from '../island/crane-hoist.js';

test('all hoists hang from the beam with parallel falls, a shared hook and walking clearance',()=>{
  const parts=[],lines=[];
  const kit={geometries:{},box(x,y,z,w,h,d){parts.push({shape:'box',x,y,z,w,h,d});},
    add(shape,x,y,z,w,h,d){parts.push({shape,x,y,z,w,h,d});},
    rod(a,b,r){lines.push({a,b,r});}};
  for(const x of [1180,1200])for(const z of [182,372]){
    parts.length=0;lines.length=0;
    const prior=kit.geometries['gantry-hook'];
    craneHoist(kit,x,z);
    const g=kit.geometries['gantry-hook'];
    if(prior)assert.equal(g,prior);
    g.computeBoundingBox();
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    const hook=parts.find(p=>p.shape==='gantry-hook');
    assert.ok(hook.y+g.boundingBox.min.y-14.7>2.2);
    assert.ok(hook.y+g.boundingBox.max.y>17.8);
    const wheel=parts.find(p=>p.shape==='dial'&&p.y===18.4&&p.z===z);
    const ropes=lines.filter(l=>l.a[1]-l.b[1]>10);
    assert.equal(ropes.length,2);
    assert.ok(ropes[0].a[0]<x&&ropes[1].a[0]>x);
    for(const {a,b,r} of ropes){
      assert.equal(a[0],b[0]);assert.equal(a[2],z);assert.equal(b[2],z);
      assert.equal(b[1],wheel.y);
      assert.ok(Math.abs(Math.abs(b[0]-x)-wheel.w)<r);
      assert.ok(parts.some(p=>p.shape==='box'&&Math.abs(p.y-a[1])<p.h/2&&Math.abs(p.x-a[0])<p.w/2));
    }
  }
});
