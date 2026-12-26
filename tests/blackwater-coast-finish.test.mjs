import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData,roadAt,terrainHeight} from '../island/data.js';
import {fieldCases,batchFieldCases} from '../island/field-cases.js';
import {coastalVerge,coastalBotany,landingScrub} from '../island/visual-details.js';
import {advancePartner} from '../island/coop-world.js';
import {renderReturn} from '../island/tidal-air.js';
import {Soundscape} from '../island/actors.js';

test('landing ledges sit below the soil, leave the carriageway open and use bounded cover',()=>{
 const data=createWorldData(),trees=data.trees.length;
 let draws=0;
 const crew=landingScrub({add(shape,x,y,z,w,h,d,c,a,q){
   const road=roadAt(x,z);
   assert.ok(road.distance-road.width/2>Math.max(w,d));
   if(shape!=='cylinder')assert.ok(y<=terrainHeight(x,z));
   if(shape==='shingle')assert.ok(q&&Math.abs(q.length()-1)<1e-6&&h<.65);
   draws++;
 }},data);
 assert.ok(crew.shrubs>=24&&crew.stones>=20&&crew.tussocks>=20);
 assert.ok(draws<=180);
 assert.equal(data.trees.length,trees);
});

test('roadside growth stays rooted, grouped, clear of the road and inside the instance budget',()=>{
 const data=createWorldData(),banks=[0,0];
 let count=0;
 const stats=coastalVerge({add(shape,x,y,z,w,h,d){
  const road=roadAt(x,z);
  assert.ok(road.distance-road.width/2>.5);
  assert.ok(y-terrainHeight(x,z)<h*.2);
  if(shape==='tuft')assert.ok(y<=terrainHeight(x,z)&&y>terrainHeight(x,z)-.1);
  if(x>-748&&x<-705&&Math.abs(z-284)<30)banks[Number(z>300-(x+790)*.35)]++;
  count++;
 }},data);
 assert.ok(banks.every(n=>n>55));
 assert.ok(stats.tufts>stats.stones&&stats.heath>0);
 assert.equal(count,stats.tufts+stats.stones+stats.heath);
 assert.ok(count<13500);
});

test('case batches preserve pickup, shadow and save restoration at authored positions',()=>{
 const scene=new T.Scene(),supplies=['ammo','medkit','ammo'].map((type,id)=>({type,id,x:id*10,z:2}));
 const cases=batchFieldCases(scene,supplies,x=>x/5);
 assert.equal(scene.children.length,3);
 const matrix=new T.Matrix4();
 for(const gone of [[],[0],[0,1,2],[1],[]]){
  cases.sync(gone);
  const visible=supplies.filter(s=>!gone.includes(s.id)).map(s=>s.x);
  for(const shadows of [false,true]){
   const found=[];
   for(const mesh of cases.meshes.filter(m=>m.material.transparent===shadows)){
    assert.equal(mesh.visible,mesh.count>0);
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix);
     const [x,y,z]=matrix.elements.slice(12,15);
     assert.equal(z,2);
     assert.ok(Math.abs(y-x/5-(shadows?.008:0))<1e-5);
     found.push(x);
    }
   }
   assert.deepEqual(found.sort((a,b)=>a-b),visible);
  }
 }
});

test('supplies share one geometry per family and take their contact patch with them',()=>{
 const make=fieldCases(),a=make('ammo',0),b=make('ammo',1),c=make('medkit',2);
 assert.equal(a.geometry,b.geometry);assert.notEqual(a.geometry,c.geometry);
 assert.equal(a.material,c.material);
 for(const item of [a,b,c]){
  const g=item.geometry;g.computeBoundingBox();
  assert.equal(g.boundingBox.min.y,0);
  assert.ok(g.boundingBox.max.y>.48&&g.attributes.position.count<1100);
  assert.equal(g.attributes.position.count,g.attributes.color.count);
  assert.equal(item.children.length,1);
  item.visible=false;
  item.traverseVisible(()=>assert.fail('collected case or shadow still visible'));
 }
});

for(const hz of [30,60,120])test('partner animation blends and follows displayed distance at '+hz+' Hz',()=>{
 const mixer=new T.AnimationMixer(new T.Group()),actions={};
 for(const name of ['Idle_Relaxed','Walk_Forward','Run_Forward']){
  actions[name]=mixer.clipAction(new T.AnimationClip(name,1,[])).play().setEffectiveWeight(name==='Idle_Relaxed'?1:0);
 }
 const rig={actions,mixer};
 for(let i=0;i<hz;i++)advancePartner(rig,1,2.1/hz,1/hz);
 assert.ok(Math.abs(actions.Walk_Forward.time-.5)<1e-6);
 advancePartner(rig,2,0,1/hz);
 assert.ok(Math.abs(actions.Run_Forward.time-.5)<1e-6);
 assert.ok(actions.Run_Forward.getEffectiveWeight()>0&&actions.Walk_Forward.getEffectiveWeight()>0);
 advancePartner(rig,0,12,1/hz);
 assert.ok(Math.abs(rig.travelPhase-.5)<1e-6);
 advancePartner(rig,2,10,1/hz);
 assert.ok(rig.travelPhase-.5<=12/hz/5.2+1e-6);
 advancePartner(rig,0,9,1/hz,true);
 assert.equal(rig.travelPhase,0);
 assert.equal(actions.Idle_Relaxed.getEffectiveWeight(),1);
 assert.equal(actions.Run_Forward.getEffectiveWeight(),0);
});

test('the two room responses leave space for the dry transient and decay cleanly',()=>{
 for(const covered of [false,true]){
  const a=renderReturn(covered),rms=Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
  assert.deepEqual(a,renderReturn(covered));
  assert.ok(Math.max(...a.map(Math.abs))<=.901&&rms>.08&&rms<.15);
  const attack=a.findIndex(x=>Math.abs(x)>.001)/16000;
  assert.ok(Math.abs(attack-(covered?.019:.082))<.001);
  assert.ok(a.at(-1)===0);
 }
});

test('room returns are throttled, alternate stereo sides, and yield voice slots',()=>{
 const sound=new Soundscape(),calls=[];
 sound.context={currentTime:0};
 sound.buffers.set('shot',true);
 sound.play=(...args)=>{sound.voices.add({});calls.push(args)};
 sound.report('carbine',true);
 sound.context.currentTime=.11;sound.report('carbine',true);
 sound.context.currentTime=.22;sound.report('carbine',false);
 assert.deepEqual(calls.map(c=>c[0]),['shot','roof','shot','shot','coast']);
 const rates=calls.filter(c=>c[0]==='shot').map(c=>c[2]);
 assert.equal(new Set(rates).size,3);
 assert.ok(rates.every(rate=>Math.abs(rate-1)<.015));
 assert.equal(calls[1][3],-calls[4][3]);
 while(sound.voices.size<23)sound.voices.add({});
 sound.context.currentTime=1;sound.report('carbine',false);
 assert.equal(calls.length,6);
});

test('landing meadow follows both banks without overspending the roadside budget',()=>{
 const data=createWorldData(),banks=[0,0],kit={geometries:{},rod(){},add(shape,x,y,z,w,h,d,color,yaw,q){
  if(shape!=='meadow')return;
  const road=roadAt(x,z);
  assert.ok(road.distance-road.width*.5>Math.max(w,d));
  assert.ok(Math.abs(y-terrainHeight(x,z)+.025)<1e-6);
  assert.ok(Math.abs(q.length()-1)<1e-6);
  banks[Number(z>284-(x+748)*.31)]++;
 }};
 const {verge,meadows}=coastalBotany(kit,data);
 assert.ok(banks.every(n=>n>40));
 assert.ok(meadows>80 && meadows<=banks[0]+banks[1]);
 assert.ok(meadows+verge.tufts+verge.stones+verge.heath<13500);
 const {position,normal}=kit.geometries.meadow.attributes;
 assert.ok(position.count<=140*3);
 for(let i=0;i<normal.count;i++)assert.ok(new T.Vector3().fromBufferAttribute(normal,i).length()>.99);
});
