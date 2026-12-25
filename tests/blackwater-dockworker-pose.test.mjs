import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {bakeWatchIdle} from '../island/chase-pose.js';

test('dockworker wrists clear the hips across a full scan of the harbor',async()=>{
  const b=await readFile(new URL('../assets/models/zombie-variants/drowned-dockworker.glb',import.meta.url));
  const loader=new GLTFLoader().register(()=>({name:'plain',loadMaterial:async()=>new T.MeshStandardMaterial()}));
  const asset=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  const {scene,animations}=bakeWatchIdle(asset,'dockworker');
  const clip=T.AnimationClip.findByName(animations,'AshWitness_Idle');
  const mixer=new T.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const grip=new T.Vector3(),hip=new T.Vector3(),elbow=new T.Vector3(),hand=new T.Vector3();
  for(let i=0;i<=96;i++){
    mixer.setTime(clip.duration*i/96);
    scene.updateMatrixWorld();
    for(const side of ['Left','Right']){
      scene.getObjectByName(side+'Grip').getWorldPosition(grip);
      scene.getObjectByName(side+'UpLeg').getWorldPosition(hip);
      scene.getObjectByName(side+'ForeArm').getWorldPosition(elbow);
      scene.getObjectByName(side+'Hand').getWorldPosition(hand);
      const clearance=(grip.x-hip.x)*(side==='Left'?1:-1);
      assert.ok(clearance>.18&&clearance<.30,side+' clearance '+clearance+' at '+i);
      assert.ok(grip.y<elbow.y&&grip.y>hip.y-.05);
      assert.ok(Math.abs(elbow.distanceTo(hand)-.254)<.015);
    }
  }
});
