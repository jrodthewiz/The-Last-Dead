import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {orderSkinFaces} from '../island/skin-cache.js';
import {coastalVehicle} from '../island/coastal-vehicle.js';

function misses(ids){
 const cache=[];let n=0;
 for(const id of ids)if(!cache.includes(id)){
   cache.push(id);if(cache.length>24)cache.shift();n++;
 }
 return n;
}
function faces(ids){
 const result=[];
 for(let i=0;i<ids.length;i+=3)result.push(ids[i]*2**32+ids[i+1]*65536+ids[i+2]);
 return result.sort((a,b)=>a-b);
}
for(const name of ['afterlife-ash-witness-motion-v07','zombie-variants/drowned-dockworker','zombie-variants/fever-runner']){
 test(name+' preserves every oriented face and improves simulated cache reuse',async()=>{
   const b=await readFile(new URL('../assets/models/'+name+'.glb',import.meta.url));
   const n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n));
   const p=g.meshes[0].primitives[0],a=g.accessors[p.indices];
   const offset=b.byteOffset+28+n+g.bufferViews[a.bufferView].byteOffset+(a.byteOffset??0);
   const ids=new (a.componentType===5125?Uint32Array:Uint16Array)(b.buffer,offset,a.count);
   const size=g.accessors[p.attributes.POSITION].count;
   assert.ok(size<65535);
   const ordered=orderSkinFaces(ids,size);
   assert.deepEqual(faces(ids),faces(ordered));
   assert.ok(misses(ordered)<.7*misses(ids));
 });
}
for(const pickup of [true,false])test((pickup?'pickup':'sedan')+' has one opaque mesh and level tyres',()=>{
 const {scene}=coastalVehicle(pickup),bounds=new T.Box3().setFromObject(scene);
 assert.equal(scene.children.length,1);
 assert.ok(Math.abs(bounds.min.y)<.001);
 const mesh=scene.children[0];
 assert.ok(mesh.geometry.attributes.color.array.every(Number.isFinite));
 assert.ok(mesh.geometry.index.count<12000);
 assert.equal(mesh.material.transparent,false);
});

import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {boundSkin} from '../island/skin-cache.js';

test('per-mesh bounds enclose indexed teeth, skin and eyes during animated attacks',async()=>{
 const loader=new GLTFLoader().register(()=>({name:'bounds-test',loadMaterial:async()=>new T.MeshStandardMaterial()}));
 const bytes=await readFile(new URL('../assets/models/afterlife-ash-witness-motion-v07.glb',import.meta.url));
 const {scene,animations}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const mixer=new T.AnimationMixer(scene);
 const attack=animations.find(a=>a.name==='AshWitness_AttackLunge');
 mixer.clipAction(attack).play();scene.rotation.y=-1;scene.position.set(-685,14,260);
 boundSkin(scene);
 const point=new T.Vector3();
 for(const t of [0,.16,.375,.6]){
   mixer.setTime(t);scene.updateMatrixWorld(true);
   let checked=0;
   scene.traverse(mesh=>{
     if(!mesh.isSkinnedMesh)return;
     const indices=mesh.geometry.index.array;
     for(const index of new Set(indices)){
       mesh.getVertexPosition(index,point);
       assert.ok(mesh.boundingSphere.containsPoint(point));
     }
     checked++;
   });
   assert.ok(checked>=3);
 }
});
