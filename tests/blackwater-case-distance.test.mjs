import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {batchFieldCases} from '../island/field-cases.js';

test('distant cases preserve pickup state, shadow positions and close detail at optical zoom',()=>{
 const s=new T.Scene(),c=new T.PerspectiveCamera(74,1,.05,1000);
 const supplies=Array.from({length:12},(_,id)=>({id,type:'ammo',x:0,z:id<4?-4:-85}));
 const group=batchFieldCases(s,supplies,()=>0);
 const [near,far,patch]=group.meshes;
 const counts=()=>{c.updateProjectionMatrix();c.updateMatrixWorld();group.update(c);return group.meshes.map(m=>m.count);};
 assert.deepEqual(counts(),[4,8,12]);
 assert.ok(far.geometry.index.count*8<near.geometry.index.count);
 assert.equal(far.material,near.material);
 assert.equal(patch.material.depthWrite,false);
 group.sync([1,6]);assert.deepEqual(counts(),[3,7,10]);
 c.fov=32;assert.deepEqual(counts(),[10,0,10]);
 c.rotation.y=Math.PI;assert.deepEqual(counts(),[0,0,0]);
 c.rotation.y=0;c.fov=74;group.sync([]);assert.deepEqual(counts(),[4,8,12]);
});

test('skids and contact patch share a slope, while a doorstep keeps the case level',()=>{
 const floor=(x,z)=>x>2?2+Number(x>3)*.21:.12*x-.08*z;
 const cases=batchFieldCases(new T.Scene(),[0,3].map((x,id)=>({id,x,z:0,type:'ammo'})),floor);
 for(const [i,mesh] of cases.meshes.entries()){
  const m=new T.Matrix4();
  mesh.getMatrixAt(0,m);
  for(const x of [-.35,.35])for(const z of [-.2,.2]){
   const q=new T.Vector3(x,0,z).applyMatrix4(m);
   assert.ok(Math.abs(q.y-floor(q.x,q.z)-(i===0?0:.008))<1e-6);
  }
  mesh.getMatrixAt(1,m);
  assert.ok(Math.abs(m.elements[1])+Math.abs(m.elements[9])<1e-6);
 }
});
