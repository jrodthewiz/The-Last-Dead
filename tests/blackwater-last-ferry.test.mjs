import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bakeExposedSkin,calibrateFootOffsets,groundEnemyFeet} from '../island/actors.js';
import {AnimationMixer,Box3,Group,Vector3,MeshStandardMaterial} from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {bakeBrokenRush,bakeWatchIdle} from '../island/chase-pose.js';
import {ENEMY_ROLES} from '../island/enemy-behavior.js';
import {consoleMaterial} from '../island/retro-materials.js';
import {Texture} from '../vendor/three.module.js';

test('infected preserve authored color and roughness without the metal or atlas passes',()=>{
  const map=new Texture({width:1024,height:1024}),packed=new Texture();
  const material=new MeshStandardMaterial({map,metalness:1,roughnessMap:packed,metalnessMap:packed});
  consoleMaterial(material,{entity:'zombie'});
  assert.equal(material.map,map);
  assert.equal(material.roughnessMap,packed);
  assert.equal(material.metalnessMap,null);
  assert.equal(material.metalness,0);
  assert.equal(material.flatShading,false);
});

for(const [file,role,weight,style] of [
  ['afterlife-ash-witness-motion-v07','shambler',1,'witness'],
  ['zombie-variants/drowned-dockworker','shambler',.74,'dockworker'],
  ['zombie-variants/fever-runner','runner',.85,'runner'],
]){
  test(`${file} keeps fabric dye off the face and exposed limbs`,async()=>{
    const loader=new GLTFLoader().register(()=>({
      name:'test-materials',loadMaterial:async()=>new MeshStandardMaterial(),
    }));
    const bytes=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
    const asset=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const seen=new Set();
    asset.scene.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return;
      bakeExposedSkin(mesh,role==='runner');
      const {skinIndex,skinWeight,exposedSkin}=mesh.geometry.attributes;
      assert.equal(exposedSkin.count,skinIndex.count);
      for(let i=0;i<skinIndex.count;i++){
        // At 84% influence the shader's transition must be fully resolved.
        if(skinWeight.getX(i)<.84)continue;
        const joint=mesh.skeleton.bones[skinIndex.getX(i)].name;
        if(!['Head','LeftHand','RightHand','LeftForeArm','LeftLeg'].includes(joint))continue;
        seen.add(joint);
        const bare=joint==='Head'||joint.endsWith('Hand')||(role==='runner'&&joint==='LeftForeArm');
        assert.ok(bare?exposedSkin.getX(i)>=.76:exposedSkin.getX(i)<=.16,joint);
      }
    });
    assert.equal(seen.size,5,[...seen].join(','));
  });
  test(`${file} keeps both idle feet planted through a looping glance`,async()=>{
    const loader=new GLTFLoader().register(()=>({
      name:'test-materials',loadMaterial:async()=>new MeshStandardMaterial(),
    }));
    const bytes=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
    const source=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const {scene,animations}=bakeWatchIdle(source,style);
    const clip=animations.find(c=>c.name==='AshWitness_Idle');
    const mixer=new AnimationMixer(scene);
    mixer.clipAction(clip).play();
    const positions=['LeftToeBase','RightToeBase','Head'].map(name=>{
      const node=scene.getObjectByName(name);
      return Array.from({length:97},(_,i)=>{
        mixer.setTime(clip.duration*i/96);
        return node.getWorldPosition(new Vector3());
      });
    });
    for(const foot of positions.slice(0,2))assert.ok(foot.every(p=>p.distanceTo(foot[0])<.001));
    const head=positions[2];
    assert.ok(head.some(p=>p.distanceTo(head[0])>.01));
    for(let i=1;i<head.length;i++)assert.ok(head[i].distanceTo(head[i-1])<.015);
    assert.ok(head[0].distanceTo(head.at(-1))<.001);
  });
  test(`${file} plays a seamless Broken Rush with original travel and timing`,async()=>{
    const loader=new GLTFLoader().register(()=>({
      name:'test-materials',loadMaterial:async()=>new MeshStandardMaterial(),
    }));
    const bytes=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
    const asset=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const name=ENEMY_ROLES[role].runClip;
    const baked=bakeBrokenRush(asset,name,weight,style);
    const source=asset.animations.find(c=>c.name===name);
    const clip=baked.animations.find(c=>c.name===name);
    assert.equal(clip.userData.brokenRush,weight);
    if(style!=='witness'){
      const reference=bakeBrokenRush(asset,name,weight).animations.find(c=>c.name===name);
      for(const joint of ['Spine','RightForeArm','neck']){
        const keys=c=>c.tracks.find(t=>t.name===joint+'.quaternion').values;
        assert.ok(keys(clip).some((v,i)=>Math.abs(v-keys(reference)[i])>.01),joint);
      }
    }
    assert.equal(clip.duration,source.duration);
    assert.equal(clip.userData.strideMeters,source.userData.strideMeters);
    assert.equal(baked.animations.filter(c=>!asset.animations.includes(c)).length,1);
    if(role==='shambler')checkStance(asset,clip);
    const replaced=clip.tracks.filter(t=>!source.tracks.includes(t));
    assert.equal(replaced.length,9);
    for(const track of replaced){
      assert.match(track.name,/^(neck|Spine|Head|(Left|Right)(ForeArm|Arm|Hand))\.quaternion$/);
      assert.ok(track.values.every(Number.isFinite));
      // Include the interval crossing the seam. Matching endpoints alone
      // would miss a last-frame snap back into the first pose.
      const keys=track.values;
      let largest=0;
      for(let i=4;i<keys.length;i+=4){
        let dot=0;
        for(let j=0;j<4;j++)dot+=keys[i+j]*keys[i+j-4];
        largest=Math.max(largest,2*Math.acos(Math.min(1,Math.abs(dot))));
      }
      assert.ok(largest<Math.PI/12,track.name+' jumps more than 15 degrees in a single key');
      assert.deepEqual(track.values.slice(0,4),track.values.slice(-4));
      assert.ok(track.values.some((v,i)=>Math.abs(v-track.values[i%4])>.001));
    }
    for(const track of source.tracks.filter(t=>/Hips|Leg|Foot|Toe/.test(t.name))){
      assert.ok(clip.tracks.includes(track));
    }
  });
}

function checkStance(asset,clip){
  const model=asset.scene,root=new Group();
  const b=new Box3().setFromObject(model),scale=1.95/(b.max.y-b.min.y);
  const cal=calibrateFootOffsets(asset,b,scale);
  model.scale.setScalar(scale);
  model.position.set(-(b.min.x+b.max.x)*scale/2,-b.min.y*scale,-(b.min.z+b.max.z)*scale/2);
  root.add(model);
  const mixer=new AnimationMixer(model),action=mixer.clipAction(clip).play();
  const footRig={...cal,baseModelY:model.position.y,baseModelZ:model.position.z,
    lToe:model.getObjectByName('LeftToeBase'),rToe:model.getObjectByName('RightToeBase'),
    lFoot:model.getObjectByName('LeftFoot'),rFoot:model.getObjectByName('RightFoot')};
  const enemy={root,model,footRig,action,alive:true,state:'run'};
  for(const [from,to,toe] of [[.35,.465,footRig.lToe],[.84,.93,footRig.rToe]]){
    const positions=[];
    for(let phase=from;phase<=to+.0001;phase+=.005){
      root.position.z=phase*clip.userData.strideMeters;
      action.time=phase*clip.duration;
      mixer.update(0);
      groundEnemyFeet(enemy,0);
      positions.push(toe.getWorldPosition(new Vector3()).z);
    }
    const slip=Math.max(...positions)-Math.min(...positions);
    assert.ok(slip<.015,toe.name+' travel in metres '+slip);
  }
}
