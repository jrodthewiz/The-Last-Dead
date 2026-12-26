import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {readFile} from 'node:fs/promises';
import {bakeShuffle} from '../island/chase-pose.js';

for(const [name,style] of [['afterlife-ash-witness-motion-v07','witness'],
 ['zombie-variants/fever-runner','runner'],['zombie-variants/drowned-dockworker','dockworker']]){
 test(style+' opposes hand travel to foot travel through a seamless shuffle',async()=>{
  const loader=new GLTFLoader().register(()=>({name:'test-materials',loadMaterial:async()=>new T.MeshStandardMaterial()}));
  const bytes=await readFile(new URL('../assets/models/'+name+'.glb',import.meta.url));
  const source=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const asset=bakeShuffle(source,style);
  const clip=a=>T.AnimationClip.findByName(a.animations,'AshWitness_Shuffle');
  const a=clip(source),b=clip(asset);
  assert.equal(b.userData.shuffle,style);
  assert.equal(b.duration,a.duration);
  assert.equal(b.userData.strideMeters,a.userData.strideMeters);
  for(const t of b.tracks){
    if(/Leg|Hips|Foot|Toe|position/.test(t.name))assert.ok(a.tracks.includes(t),t.name);
    if(!a.tracks.includes(t)){
     assert.deepEqual(t.values.slice(0,4),t.values.slice(-4));
     assert.ok(t.values.every(Number.isFinite));
    }
  }
  const m=new T.AnimationMixer(asset.scene);
  m.clipAction(b).play();
  const z=joint=>asset.scene.getObjectByName(joint).getWorldPosition(new T.Vector3()).z;
  let cross=0,arms=0,feet=0;
  for(let i=0;i<48;i++){
   m.setTime(b.duration*i/48);
   const u=z('LeftHand')-z('RightHand'),v=z('LeftFoot')-z('RightFoot');
   cross+=u*v;arms+=u*u;feet+=v*v;
  }
  const correlation=cross/Math.sqrt(arms*feet);
  assert.ok(correlation<-.65,style+' '+correlation);
  m.stopAllAction();m.uncacheRoot(asset.scene);
 });
}
