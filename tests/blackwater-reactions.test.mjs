import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {readFile} from 'node:fs/promises';
import {bakeEnemyReactions} from '../island/chase-pose.js';

for(const [name,style] of [['afterlife-ash-witness-motion-v07','witness'],
  ['zombie-variants/fever-runner','runner'],['zombie-variants/drowned-dockworker','dockworker']]){
  test(style+' keeps authored attack contact, feet and one-shot endpoints through the reaction',async()=>{
    const loader=new GLTFLoader().register(()=>({name:'test-materials',loadMaterial:async()=>new T.MeshStandardMaterial()}));
    const bytes=await readFile(new URL('../assets/models/'+name+'.glb',import.meta.url));
    const source=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    const asset=bakeEnemyReactions(source,style);
    for(const key of ['AshWitness_AttackLunge','AshWitness_HitRecoil']){
      const a=T.AnimationClip.findByName(source.animations,key),b=T.AnimationClip.findByName(asset.animations,key);
      assert.equal(b.userData.reaction,style);
      assert.equal(b.duration,a.duration);
      assert.equal(b.userData.contactSeconds,a.userData.contactSeconds);
      for(const t of a.tracks){
        const next=b.tracks.find(k=>k.name===t.name);
        if(!/^(Left|Right)(ForeArm|Arm|Hand)\.|^(neck|Spine|Head)\./.test(t.name))assert.equal(next,t);
        if(!t.name.endsWith('.quaternion')||t===next)continue;
        const rot=(track,time)=>new T.Quaternion().fromArray(track.createInterpolant().evaluate(time)).normalize();
        const keys=[0,b.duration];
        if(a.userData.contactSeconds)keys.push(a.userData.contactSeconds);
        for(const time of keys)assert.ok(rot(t,time).angleTo(rot(next,time))<.0001,t.name+' '+time);
        for(let i=0;i<=120;i++)assert.ok(Number.isFinite(rot(next,b.duration*i/120).x));
        if(t.name==='Spine.quaternion')assert.ok(rot(t,.096).angleTo(rot(next,.096))>.07);
      }
    }
  });
}
