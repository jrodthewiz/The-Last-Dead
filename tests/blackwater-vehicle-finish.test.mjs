import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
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
  const scene=new T.Scene();
  const batch=createParkedVehicleBatches(scene,car,[{x:465,z:-350,angle:.7},{x:475,z:-351,angle:1},{x:480,z:-352,angle:1,wreck:true}],()=>14.05);
  assert.ok(batch);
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
