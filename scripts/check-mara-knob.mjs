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
const arm=n.arms[0], mesh=n.actor.userData.arms;
mesh.skeleton.update(); n.prop.updateMatrixWorld(true);
const g=mesh.geometry, p=g.attributes, skeleton=mesh.skeleton, index=skeleton.bones.indexOf(arm.hand);
const propInv=n.prop.matrixWorld.clone().invert();
const ray=new T.Raycaster(), dir=new T.Vector3(0,-1,0).applyQuaternion(n.prop.quaternion);
const tote=n.prop.children.find(k=>k.name.endsWith('planeLight'));
const sample=vec(),vertex=vec();
const steel=n.prop.children.find(k=>k.name.endsWith('planeSteel'));
const blade=steel.geometry,verts=blade.attributes.position,tri=new T.Triangle();
blade.computeBoundingBox();
const steelLocal=steel.matrix.clone().invert(),point=vec();
let minMm=Infinity,hits=0,steelMm=20;
for(let k=0;k<p.position.count;k++){
  let influence=0;
  for(let j=0;j<4;j++)if(p.skinIndex.getComponent(k,j)===index)influence+=p.skinWeight.getComponent(k,j);
  if(influence<.7)continue;
  mesh.getVertexPosition(k,vertex).applyMatrix4(mesh.matrixWorld).applyMatrix4(propInv);
  point.copy(vertex).applyMatrix4(steelLocal);
  if(blade.boundingBox.distanceToPoint(point)*1000<steelMm){
    for(let t=0;t<(blade.index?.count??verts.count);t+=3){
      tri.a.fromBufferAttribute(verts,blade.index?.getX(t)??t);
      tri.b.fromBufferAttribute(verts,blade.index?.getX(t+1)??t+1);
      tri.c.fromBufferAttribute(verts,blade.index?.getX(t+2)??t+2);
      tri.closestPointToPoint(point,sample);
      steelMm=Math.min(steelMm,sample.distanceTo(point)*1000);
    }
  }
  if(Math.hypot(vertex.x,vertex.z+.112)>.026)continue;
  sample.copy(vertex);sample.y=.25;
  ray.set(sample.applyMatrix4(n.prop.matrixWorld),dir);
  const hit=ray.intersectObject(tote,false)[0];
  if(!hit)continue;
  hits++;
  minMm=Math.min(minMm,(hit.distance-.25+vertex.y)*1000);
}
frames.push({frame:i,hits,minMm,steelMm});
}
const source=createHash('sha256').update(readFileSync(new URL('../island/survivor-npcs.js',import.meta.url))).digest('hex');
const ranked=frames.slice().sort((a,b)=>a.minMm-b.minMm);
console.log({source,held:frames.length,nearestSteelMm:Math.min(...frames.map(f=>f.steelMm)),closest:ranked[0],farthest:ranked.at(-1),sample:frames.find(f=>f.frame===60)});
assert(frames.length>250);
for(const frame of frames)assert(frame.steelMm>3&&frame.hits&&frame.minMm>=0&&frame.minMm<5, JSON.stringify(frame));
