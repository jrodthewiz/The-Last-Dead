import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {campTable} from '../island/workbench.js';

test('distant camp tables retain the supports and full supply envelope at under a quarter of the triangles',()=>{
 const bounds=new T.Box3(new T.Vector3(-1.03,.03,-.86),new T.Vector3(1.08,1.86,.91));
 const feet=[-.84,.86].flatMap(x=>[-.71,.69].map(z=>({centre:new T.Vector3(x,.03,z)})));
 const near=campTable(bounds,feet),far=campTable(bounds,feet,true);
 for(const g of [near,far]){
  g.computeBoundingBox();
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  assert.equal(g.attributes.color.count,g.attributes.position.count);
 }
 for(const k of ['min','max'])assert.ok(near.boundingBox[k].distanceTo(far.boundingBox[k])<1e-5);
 // First eight posts and their metal shoes.
 for(const k of ['position','color','normal'])assert.deepEqual(near.attributes[k].array.slice(0,8*36*3),far.attributes[k].array.slice(0,8*36*3));
 assert.ok(far.attributes.position.count*4<near.attributes.position.count);
});
