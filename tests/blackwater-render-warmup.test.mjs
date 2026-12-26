import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {tailorSleeves} from '../island/prop-finish.js';
import {prepareRenderer} from '../island/render-lifecycle.js';

for (const failDraw of [false,true]) {
 test('shader warmup respects the real cuff visibility getter and restores state on '+(failDraw?'draw failure':'success'),async t=>{
  const raf=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=fn=>fn();
  t.after(()=>{if(raf)globalThis.requestAnimationFrame=raf;else delete globalThis.requestAnimationFrame;});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),rig=new T.Group();
  const sleeve=new T.Mesh(new T.BoxGeometry(.1,.22,.1),new T.MeshStandardMaterial());
  const lower=new T.Bone(),hand=new T.Bone(),light=new T.PointLight();
  hand.position.y=.3;
  sleeve.name='FPSSleeve_carrion_L';
  scene.add(camera,light);camera.add(rig);rig.add(lower,sleeve);lower.add(hand);
  rig.userData.authoredFPS={rig,name:'carrion',arms:[{lower,hand,side:'L'}]};
  tailorSleeves(rig);
  const cuff=rig.getObjectByName(sleeve.name+'-rolled-canvas');
  assert.ok(cuff);
  rig.visible=sleeve.visible=light.visible=false;
  assert.equal(cuff.visible,false);
  const viewport=new T.Vector4(2,3,96,64),initial=viewport.clone(),previous={};
  let target=previous,draws=0;
  const renderer={
   info:{programs:[]},extensions:{has:()=>false},compileAsync:async()=>{},
   getRenderTarget:()=>target,setRenderTarget:v=>{target=v;},
   render(root){
    draws++;
    if(root!==scene)return;
    assert.equal(cuff.visible,true);
    assert.equal(sleeve.frustumCulled,false);
    assert.equal(light.visible,false);
    if(failDraw)throw new Error('simulated draw failure');
   }
  };
  const run=prepareRenderer(renderer,{enabled:true,target:{viewport}},scene,camera,{scene:new T.Scene(),camera});
  if(failDraw)await assert.rejects(run,/simulated draw failure/);
  else await run;
  assert.equal(draws,failDraw?1:2);
  assert.deepEqual(viewport,initial);
  assert.equal(target,previous);
  assert.equal(sleeve.frustumCulled,true);
  assert.equal(rig.visible,false);
  assert.equal(sleeve.visible,false);
  assert.equal(cuff.visible,false);
  rig.visible=sleeve.visible=true;
  assert.equal(cuff.visible,true);
  sleeve.visible=false;
  assert.equal(cuff.visible,false);
 });
}

import {queueEntryShaders} from '../island/render-lifecycle.js';
test('mobile shader submission respects driver support and restores the active target',()=>{
 const previous={},target={},camera={},scene={};
 let active=previous,parallel=false,calls=0;
 const renderer={
  extensions:{has:feature=>parallel&&feature==='KHR_parallel_shader_compile'},
  getRenderTarget:()=>active,setRenderTarget:t=>{active=t;},
  compile(root,view){
   calls++;
   assert.equal(root,scene);assert.equal(view,camera);
   assert.equal(active,target);throw Error('shader submission failure');
  }
 };
 const queue=()=>queueEntryShaders(renderer,{enabled:true,target},scene,camera);
 queue();assert.equal(calls,0);
 parallel=true;
 assert.throws(queue,/shader submission failure/);
 assert.equal(calls,1);
 assert.equal(active,previous);
});
