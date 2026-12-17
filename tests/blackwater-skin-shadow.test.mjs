import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {actorDepthPass,shadowSkin} from '../island/skin-shadow.js';
import {installSunCasters} from '../island/sun-casters.js';

// Map both passes to the same vertex equivalence classes, then compare the
// oriented triangle multisets. The joint indices and weights are part of the
// identity, so this comparison holds at every sampled or blended pose.
function faces(g,ids){
 const keys=[];
 for(let i=0;i<g.attributes.position.count;i++){
   const row=[];
   for(const name of ['position','skinIndex','skinWeight']){
     const a=g.attributes[name];
     for(let j=0;j<a.itemSize;j++)row.push(a.getComponent(i,j));
   }
   const key=row.join(',');
   if(!ids.has(key))ids.set(key,ids.size);
   keys.push(ids.get(key));
 }
 const list=[],a=g.index.array;
 for(let i=0;i<a.length;i+=3)list.push([keys[a[i]],keys[a[i+1]],keys[a[i+2]]].join(','));
 return list.sort();
}
for(const name of ['afterlife-ash-witness-motion-v07','zombie-variants/drowned-dockworker','zombie-variants/fever-runner']){
 test(name+' shadow pass preserves deformation, winding and the colour mesh',async()=>{
   const b=await readFile(new URL('../assets/models/'+name+'.glb',import.meta.url));
   const loader=new GLTFLoader().register(()=>({name:'opaque-test',loadMaterial:async()=>new T.MeshStandardMaterial()}));
   const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
   const originals=new Map();
   scene.traverse(m=>{if(m.isSkinnedMesh){m.castShadow=true;originals.set(m,m.geometry);}});
   assert.ok(originals.size);
   const pass=actorDepthPass([{model:scene}]);
   pass.begin();
   for(const [m,g] of originals){
     const ids=new Map();
     assert.ok(m.geometry.attributes.position.count<g.attributes.position.count*.6);
     assert.deepEqual(faces(g,ids),faces(m.geometry,ids));
   }
   pass.end();
   for(const [m,g] of originals)assert.equal(m.geometry,g);
 });
}
function skinnedBox(){
 const g=new T.BoxGeometry();
 g.clearGroups();
 const count=g.attributes.position.count;
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(count*4),4));
 const weights=new T.Float32BufferAttribute(new Float32Array(count*4),4);
 for(let i=0;i<count;i++)weights.setX(i,1);
 return g.setAttribute('skinWeight',weights);
}
test('partial, non-indexed and morphing meshes retain their source draw',()=>{
 const g=skinnedBox();
 assert.ok(shadowSkin(g));
 g.setDrawRange(0,3);assert.equal(shadowSkin(g),null);
 g.setDrawRange(0,Infinity);
 const flat=g.toNonIndexed();assert.equal(shadowSkin(flat),null);
 g.morphAttributes.position=[g.attributes.position];assert.equal(shadowSkin(g),null);
});
test('an interrupted shadow draw restores the actor for the colour pass',()=>{
 const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera();
 const source=skinnedBox(),model=new T.SkinnedMesh(source,new T.MeshStandardMaterial());
 const original=model.customDepthMaterial;
 model.castShadow=true;
 sun.shadow.needsUpdate=true;
 scene.add(model,sun);
 const renderer={shadowMap:{type:T.PCFShadowMap,render(){
   assert.notEqual(model.geometry,source);
   assert.ok(model.customDepthMaterial.isMeshDepthMaterial);
   throw new Error('interrupted draw');
 }}};
 installSunCasters(renderer,scene,sun,[],camera,[{model}]);
 assert.throws(()=>renderer.shadowMap.render([sun],scene,camera),/interrupted draw/);
 assert.equal(model.geometry,source);
 assert.equal(model.customDepthMaterial,original);
});
