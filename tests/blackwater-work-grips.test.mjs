import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {createWorldData,groundHeight} from '../island/data.js';
import {createSurvivorNPCs} from '../island/survivor-npcs.js';

test('survivor working grips, bent arms, counter height and listening transitions',async()=>{
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
 const data=readFileSync(new URL('../assets/survivor/tld-survivor-v02.glb',import.meta.url));
 const gltf=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const pop=createSurvivorNPCs(new T.Scene(),gltf,createWorldData());
 const vec=()=>new T.Vector3();
 const world=bone=>bone.getWorldPosition(vec());
 assert.equal(pop.people.length,3);
 for(const n of pop.people){
  const pos=vec().set(n.x,n.floor,n.z),last=[],lengths=[],states=new Set();
  const mesh=n.actor.userData.arms,local=new T.Matrix4(),sample=vec();
  const palmVertices=n.arms.map(arm=>{
   const indices=[],p=mesh.geometry.attributes;
   for(let i=0;i<p.position.count;i++){
    let influence=0;
    for(let j=0;j<4;j++)if(mesh.skeleton.bones[p.skinIndex.getComponent(i,j)]===arm.hand)influence+=p.skinWeight.getComponent(i,j);
    if(influence>.7)indices.push(i);
   }
   return indices;
  });
  const map=n.id==='nell',boat=n.id==='mara';
  let frames=0;
  for(let i=0;i<540;i++){
   const near=i>=396&&i<480;
   pop.update(1/60,near?{x:n.x+.8,y:n.floor,z:n.z-1}:{x:0,y:0,z:0},pos);
   states.add(n.activity);
   n.actor.updateMatrixWorld(true);
   const spread=world(n.arms[1].lower).sub(world(n.arms[0].lower)).applyAxisAngle(T.Object3D.DEFAULT_UP,-n.yaw).x;
   assert.ok(spread>.25,n.id+' crossed elbows');
   for(const [idx,arm] of n.arms.entries()){
    const a=world(arm.upper),e=world(arm.lower),h=world(arm.hand),p=arm.hand.localToWorld(arm.palm.clone());
    const lengthsNow=[a.distanceTo(e),e.distanceTo(h)];
    if(!i)lengths[idx]=lengthsNow;
    assert.ok(lengthsNow.every((length,k)=>Math.abs(length-lengths[idx][k])<.0001),n.id+' arm stretching');
    if(last[idx])assert.ok(last[idx].distanceTo(h)<.075,n.id+' wrist pop');
    last[idx]=h;
    if(boat&&idx===1){
     mesh.skeleton.update();
     n.prop.updateMatrixWorld(true);
     local.copy(n.prop.matrixWorld).invert().multiply(mesh.matrixWorld);
     let lowest=Infinity;
     for(const index of palmVertices[idx]){
      mesh.getVertexPosition(index,sample).applyMatrix4(local);
      if(Math.abs(sample.x)<.069&&Math.abs(sample.z)<.14)lowest=Math.min(lowest,sample.y);
     }
     assert.ok(lowest>.0235,'hand entered the plane base '+lowest);
     if(n.workWeight>.999)assert.ok(lowest<.034,'finger tips failed to wrap '+lowest);
    }
    if(map){
     mesh.skeleton.update();
     n.prop.updateMatrixWorld(true);
     local.copy(n.prop.matrixWorld).invert().multiply(mesh.matrixWorld);
     let highest=-Infinity;
     for(const index of palmVertices[idx]){
      mesh.getVertexPosition(index,sample).applyMatrix4(local);
      if(Math.abs(sample.x)<.145&&Math.abs(sample.z)<.112)highest=Math.max(highest,sample.y);
     }
     assert.ok(highest<0&&highest>-.009,'map clearance '+highest);
    }
    if(n.workWeight<.999)continue;
    frames++;
    const bend=e.clone().sub(a).angleTo(h.clone().sub(e));
    assert.ok(bend>.18&&bend<2.55,n.id+' elbow lock');
    assert.ok(h.clone().sub(e).angleTo(p.clone().sub(h))<.62,n.id+' folded wrist');
    if(!idx&&!map)continue;
    const surface=n.prop.userData.grip.clone();
    if(!idx)surface.x*=-1;
    surface.y+=map?(idx?-.032:-.028):boat?.007:.024;
    const contact=surface.applyQuaternion(n.prop.quaternion).add(n.prop.position);
    assert.ok(p.distanceTo(contact)<.004,n.id+' grip target');
    if(i===60||i===90)assert.ok(nearestContact(n,arm)<.005,n.id+' floating palm');
    if(!map)assert.ok(Math.abs(n.prop.position.y-.0225-(boat?groundHeight(-541,175)+1.11:15.2))<.003,n.id+' surface drift');
   }
  }
  assert.ok(frames>350&&states.has('working')&&states.has('resting')&&states.has('listening'));
 }
});
function nearestContact(n,arm){
 const hand=n.actor.userData.arms,p=hand.geometry.attributes;
 const triangles=[];
 n.prop.updateMatrixWorld(true);
 n.prop.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const geometry=mesh.geometry,position=geometry.attributes.position;
  const world=index=>new T.Vector3().fromBufferAttribute(position,geometry.index?geometry.index.getX(index):index).applyMatrix4(mesh.matrixWorld);
  for(let i=0;i<(geometry.index?.count??position.count);i+=3){const triangle=new T.Triangle(world(i),world(i+1),world(i+2));if(triangle.getArea()>1e-10)triangles.push(triangle);}
 });
 hand.skeleton.update();
 const sample=new T.Vector3(),nearest=new T.Vector3();
 let minimum=Infinity;
 for(let i=0;i<p.position.count;i++){
  let influence=0;
  for(let j=0;j<4;j++)if(hand.skeleton.bones[p.skinIndex.getComponent(i,j)]===arm.hand)influence+=p.skinWeight.getComponent(i,j);
  if(influence<.7)continue;
  hand.getVertexPosition(i,sample).applyMatrix4(hand.matrixWorld);
  for(const triangle of triangles){
   minimum=Math.min(minimum,triangle.closestPointToPoint(sample,nearest).distanceTo(sample));
   if(minimum<.001)return minimum;
  }
 }
 return minimum;
}
