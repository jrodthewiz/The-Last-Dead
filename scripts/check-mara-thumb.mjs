import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {createWorldData} from '../island/data.js';
import {createSurvivorNPCs} from '../island/survivor-npcs.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const data=readFileSync(new URL('../assets/survivor/tld-survivor-v02.glb',import.meta.url));
const gltf=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const pop=createSurvivorNPCs(new T.Scene(),gltf,createWorldData());
const n=pop.people.find(p=>p.id==='mara');
const vec=()=>new T.Vector3();
const pos=vec().set(n.x,n.floor,n.z);
const frames=[];
for(let i=0;i<540;i++){
  const near=i>=396&&i<480;
  pop.update(1/60,near?{x:n.x+.8,y:n.floor,z:n.z-1}:{x:0,y:0,z:0},pos);
if(n.workWeight<.999)continue;
n.actor.updateMatrixWorld(true);
const arm=n.arms[1], mesh=n.actor.userData.arms;
mesh.skeleton.update(); n.prop.updateMatrixWorld(true);
const g=mesh.geometry, p=g.attributes, skeleton=mesh.skeleton, index=skeleton.bones.indexOf(arm.hand);
const matrix=new T.Matrix4().copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(arm.hand.matrixWorld).multiply(skeleton.boneInverses[index]).multiply(mesh.bindMatrix);
const origin=arm.hand.getWorldPosition(vec());
const forward=arm.hand.localToWorld(arm.palm.clone()).sub(origin).normalize();
const across=new T.Vector3().crossVectors(forward,T.Object3D.DEFAULT_UP).normalize();
const propInv=n.prop.matrixWorld.clone().invert();
const ray=new T.Raycaster(), dir=new T.Vector3(1,0,0).applyQuaternion(n.prop.quaternion);
const tote=n.prop.children.find(k=>k.name.endsWith('planeDark'));
const sample=vec(),vertex=vec();
let minMm=Infinity,hits=0;
for(let k=0;k<p.position.count;k++){
  let influence=0;
  for(let j=0;j<4;j++)if(p.skinIndex.getComponent(k,j)===index)influence+=p.skinWeight.getComponent(k,j);
  if(influence<.7)continue;
  sample.fromBufferAttribute(p.position,k).applyMatrix4(matrix).sub(origin);
  if(sample.dot(across)>=-.038)continue;
  mesh.getVertexPosition(k,vertex).applyMatrix4(mesh.matrixWorld).applyMatrix4(propInv);
  if(vertex.y<=.024)continue;
  sample.copy(vertex);sample.x=-.20;
  ray.set(sample.applyMatrix4(n.prop.matrixWorld),dir);
  const hit=ray.intersectObject(tote,false)[0];
  if(!hit)continue;
  hits++;
  minMm=Math.min(minMm,(hit.distance-.20-vertex.x)*1000);
}
frames.push({frame:i,hits,minMm});
}
const source=createHash('sha256').update(readFileSync(new URL('../island/grip-curve.js',import.meta.url))).digest('hex');
const ranked=frames.slice().sort((a,b)=>a.minMm-b.minMm);
console.log({source,held:frames.length,closest:ranked[0],farthest:ranked.at(-1),sample:frames.find(f=>f.frame===60)});
assert(frames.length>250);
for(const frame of frames)assert(frame.hits&&frame.minMm>=0&&frame.minMm<5, JSON.stringify(frame));
