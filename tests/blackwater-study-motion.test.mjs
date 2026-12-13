import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {chaseMotion} from '../blackwater-study-motion.js';
import {directions} from '../blackwater-study-weather.js';

// Use the shipped vertex weights and animation. Only image decoding and
// drawing the soft shadow are omitted from this CPU-side motion test.
const bytes=await readFile(new URL('../assets/models/afterlife-ash-witness-motion-v07.glb',import.meta.url));
const loader=new GLTFLoader().register(()=>({
  name:'study-materials',loadMaterial:async()=>new T.MeshStandardMaterial(),
}));
const asset=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const actor=asset.scene,scene=new T.Scene();
const bounds=new T.Box3().setFromObject(actor,true);
const scale=1.83/(bounds.max.y-bounds.min.y);
actor.scale.multiplyScalar(scale);
actor.position.set(216,.05-bounds.min.y*scale,58.4);
actor.rotation.y=1.14;
scene.add(actor);
const pose=chaseMotion(actor,scene,T.AnimationClip.findByName(asset.animations,'AshWitness_Chase'),()=>{});
const hero=directions.find(p=>p.finalist);
const bones=[];
actor.traverse(o=>{if(o.isBone)bones.push(o)});
function matrices(p,phase){
  pose(p,phase,0);
  actor.updateMatrixWorld(true);
  return bones.flatMap(b=>b.matrixWorld.toArray());
}

test('Study chase can be scrubbed repeatedly and loops without pose drift',()=>{
  for(const p of directions){
    const before=matrices(p,.315);
    for(let i=0;i<60;i++) matrices(p,.315);
    const after=matrices(p,.315);
    const start=matrices(p,0),end=matrices(p,1);
    assert.ok(before.every((x,i)=>Math.abs(x-after[i])<1e-7),p.name);
    assert.ok(start.every((x,i)=>Math.abs(x-end[i])<1e-7),p.name);
  }
});

test('Broken Rush limits horizontal toe movement during both planted intervals',t=>{
  for(const [side,from,to] of [['Left',.35,.465],['Right',.84,.93]]){
    const toe=actor.getObjectByName(side+'ToeBase'),points=[];
    for(let i=0;i<=20;i++){
      const target=from+i*(to-from)/20;
      let phase=target;
      // Invert the monotonic time warp to sample actual clip contacts.
      for(let k=0;k<8;k++)phase=target-hero.lurch*Math.sin(phase*2*Math.PI)/(2*Math.PI);
      pose(hero,phase,3-phase);
      const v=toe.getWorldPosition(new T.Vector3());
      points.push(new T.Vector2(v.x,v.z));
    }
    const drift=Math.max(...points.map(v=>v.distanceTo(points[0])));
    t.diagnostic(side+' toe travel from plant: '+Math.round(1000*drift)+' mm');
    assert.ok(drift<.02);
  }
});

test('All exterior vertices stay above asphalt with contact and flight',()=>{
  const body=actor.getObjectByName('Ash_Witness_Articulated_Exterior_And_Oral_Anatomy');
  const v=new T.Vector3();
  let contacts=0,flight=0;
  for(let i=0;i<96;i++){
    matrices(hero,i/96);
    let gap=Infinity;
    for(let j=0;j<body.geometry.attributes.position.count;j++){
      body.getVertexPosition(j,v).applyMatrix4(body.matrixWorld);
      gap=Math.min(gap,v.y-.05);
    }
    assert.ok(gap>=-.001,'Ground penetration at sample '+i);
    if(gap<.005)contacts++;
    if(gap>.05)flight++;
  }
  assert.ok(contacts>20&&flight>20);
});
