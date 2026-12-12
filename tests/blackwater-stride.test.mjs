import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {SpatialGrid} from '../island/data.js';
import {setEnemyAction, updateEnemies} from '../island/actors.js';

// Decode the shipped skeleton and clips, without a GPU or texture decoder.
async function load(name) {
  const self=globalThis.self, bitmap=globalThis.createImageBitmap;
  globalThis.self=globalThis; globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  try {
    const file=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    return await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
  } finally {
    if(self===undefined) delete globalThis.self; else globalThis.self=self;
    if(bitmap===undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap=bitmap;
  }
}

for(const name of ['afterlife-ash-witness-motion-v07','zombie-variants/drowned-dockworker','zombie-variants/fever-runner']) {
  test(name+' bases shuffle phase on travel and remembers the paused stride',async()=>{
    const asset=await load(name);
    for(const fps of [30,60,120])for(const speed of [.55,1.3]){
      const grid=new SpatialGrid([]); grid.floorAt=()=>14;
      const mixer=new THREE.AnimationMixer(asset.scene);
      const actions=Object.fromEntries(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
      const actor={id:11,x:500,z:0,phase:.32,alive:true,home:{x:500,z:0},hit:0,notice:speed===1.3?8:0,lastKnown:{x:530,z:0},
        sightTimer:10,cooldown:0,navTimer:5,path:[],attackTimer:0,actions,state:'',mixer,
        role:name.includes('runner')?'runner':'shambler',root:new THREE.Group()};
      actor.root.add(asset.scene); setEnemyAction(actor,'idle');
      actor.action.time=.61;
      setEnemyAction(actor,'walk');
      const clip=actor.action.getClip(), stride=clip.userData.strideMeters;
      const phase=()=>actor.action.time/actor.action.getClip().duration;
      const start=phase();
      let travel=0;
      for(let i=0;i<fps;i++){
        const {x,z}=actor;
        updateEnemies([actor],{x:545,y:14,z:6},grid,1/fps,i/fps,()=>{});
        assert.equal(actor.state,'walk');
        travel+=Math.hypot(x-actor.x,z-actor.z);
      }
      assert.ok(Math.abs(travel-speed)<1e-5);
      assert.ok(Math.abs((phase()-start+1)%1*stride-travel%stride)<1e-5,'planted step distance must follow actual movement');
      const stoppedAt=phase();
      setEnemyAction(actor,'idle');
      assert.ok(Math.abs(actor.action.time-.61)<1e-5);
      mixer.update(.4);
      setEnemyAction(actor,'walk');
      assert.ok(Math.abs(phase()-stoppedAt)<1e-5);
      setEnemyAction(actor,'run');
      assert.ok(Math.abs(phase()-stoppedAt)<1e-5);
      mixer.stopAllAction(); mixer.uncacheRoot(asset.scene);
    }
  });
}
