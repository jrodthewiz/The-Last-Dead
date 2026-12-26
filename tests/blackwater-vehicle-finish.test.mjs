import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {mountVehicleContact} from '../island/contact-shadow.js';
import {coastalVehicle} from '../island/coastal-vehicle.js';
import {createParkedVehicleBatches} from '../island/parked-vehicle-batches.js';

test('car-space finish stays in metres through the terrain translation and rigid parking merge',()=>{
 const car=coastalVehicle(false),mesh=car.scene.children[0];
 const {vehicleSurface:s,position:p}=mesh.geometry.attributes;
 assert.equal(s.array.byteLength,p.count*8);
 const codes=new Set();
 for(let i=0;i<p.count;i++){
  for(const k of ['getX','getY','getZ'])assert.ok(Math.abs(s[k](i)/8192-p[k](i))<=1/16384);
  codes.add(s.getW(i));
 }
 assert.equal(codes.size,6);
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
 try{
  const root=new T.Group(),height=(x,z)=>14.05+.08*x-.05*z;
  const update=mountVehicleContact(root,height);
  for(const tilt of [0,.23,-.17]){
   root.position.set(3+tilt,14.1,2-tilt);
   root.rotation.set(tilt,1.76+tilt,-tilt*.5);
   update();root.updateMatrixWorld(true);
   const shadow=root.children[0],p=shadow.geometry.attributes.position;
   assert.equal(p.count,15);
   for(let i=0;i<p.count;i++){
    const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(shadow.matrixWorld);
    assert.ok(Math.abs(q.y-height(q.x,q.z)-.019)<1e-5);
   }
  }
  const scene=new T.Scene();
  const batch=createParkedVehicleBatches(scene,car,[{x:465,z:-350,angle:.7},{x:475,z:-351,angle:1},{x:480,z:-352,angle:1,wreck:true}],()=>14.05);
  assert.ok(batch);
  const shadow=scene.getObjectByName('Parked sedan contact shadows');
  assert.equal(shadow.count,3);
  shadow.geometry.computeBoundingBox();
  const size=shadow.geometry.boundingBox.getSize(new T.Vector3());
  assert.ok(Math.abs(size.x-2.5)<1e-5&&Math.abs(size.z-5.4)<1e-5);
  assert.equal(shadow.material.depthWrite,false);
  const bodies=scene.children.filter(o=>o.name.startsWith('Parked sedans'));
  assert.deepEqual(bodies.map(b=>b.material.userData.entityStyled).sort(),['vehicle','wreck']);
  for(const {material} of bodies){
   const shader={...T.ShaderLib.standard,uniforms:{}};
   material.onBeforeCompile(shader);
   assert.match(shader.vertexShader,/vehicleSurface.xyz/);
   assert.match(shader.fragmentShader,/abs\(vFinish-1\.\)/);
  }
  const group=scene.children.find(o=>o.name.startsWith('Parked sedans'));
  const v=group.geometry.attributes.vehicleSurface;
  assert.deepEqual(v.array.slice(0,s.array.length),s.array);
  assert.deepEqual(v.array.slice(s.array.length),s.array);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

test('turned rims stay inside the shoulder and all four tread bands touch the ground',()=>{
 for(const pickup of [false,true]){
  const g=coastalVehicle(pickup).scene.children[0].geometry;
  const {vehicleSurface:s,position:p}=g.attributes;
  const radius=pickup?.402:.36;
  const wheels=new Set();
  for(let i=0;i<p.count;i++){
   if(s.getW(i)!==(pickup?6:3))continue;
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const d=Math.hypot(y-radius,z-(z<0?-1.46:1.47));
   assert.ok(d<=radius+.0001&&Math.abs(x)<.98);
   if(y<.0001)wheels.add(Math.sign(x)+','+Math.sign(z));
  }
  assert.equal(wheels.size,4);
  assert.ok(g.attributes.position.count<4600);
 }
});

import {presentVehicle} from '../island/coastal-vehicle.js';
test('pickup nose follows travel on every compass heading, wheels turn with distance and reverse',()=>{
 let contacts=0;
 const car={x:0,z:0,root:new T.Group(),wheelTurn:{value:0},wheelRadius:.4,updateContact(){contacts++;}};
 for(let i=0;i<16;i++){
  const a=car.angle=i*Math.PI/8,dx=Math.sin(a),dz=-Math.cos(a);
  presentVehicle(car,14,0,0,true);
  const p=new T.Vector3(0,0,1).applyQuaternion(car.root.quaternion);
  assert.ok(p.distanceTo(new T.Vector3(dx,0,dz))<1e-6);
  for(const d of [1,0,-1]){
   car.x+=d*dx;car.z+=d*dz;presentVehicle(car,14,-.1,.05);
   assert.ok(Math.abs(car.wheelTurn.value-(d<0?0:2.5))<1e-6);
   assert.ok(p.set(0,0,1).applyQuaternion(car.root.quaternion).y>0);
  }
 }
 assert.equal(contacts,64);
});
