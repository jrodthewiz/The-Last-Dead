import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createKeeperFuse} from '../island/keeper-fuse.js';
import {KEEPER_FUSE,createWorldData} from '../island/data.js';
import {supportHeight} from '../island/simulation.js';

test('both fuse ferrules touch the gameplay floor and picking it up hides its contact',()=>{
 const {x,z}=KEEPER_FUSE,floor=supportHeight(createWorldData(),x,z);
 const group=createKeeperFuse(KEEPER_FUSE,floor);
 group.updateMatrixWorld(true);
 assert.deepEqual(group.position.toArray(),[x,floor,z]);
 const caps=group.children.find(o=>o.isInstancedMesh);
 assert.equal(caps.count,2);
 for(let i=0;i<caps.count;i++){
  const matrix=new T.Matrix4();
  caps.getMatrixAt(i,matrix);
  const box=new T.Box3().setFromBufferAttribute(caps.geometry.attributes.position);
  box.applyMatrix4(matrix.premultiply(caps.matrixWorld));
  assert.ok(Math.abs(box.min.y-floor)<1e-6);
 }
 const shade=group.children.find(o=>o.material.transparent);
 assert.ok(shade.position.y>0&&shade.position.y<.01);
 group.visible=false;
 group.traverseVisible(()=>assert.fail('pickup left a visible part'));
});
