import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {stationEnvelope} from '../island/character-craft.js';

test('posed station sections leave the player view without disabling the independent shadow camera',()=>{
 const actor=new T.Group(),bounds=new T.Box3(new T.Vector3(-.5,0,-.35),new T.Vector3(.5,2,.35));
 for(const [i,k] of ['body','arms','head'].entries()){
  const m=new T.SkinnedMesh();
  m.position.set(.1*i,.3*i,-.2*i);m.scale.setScalar(.25);m.rotation.y=.4;
  m.frustumCulled=false;actor.userData[k]=m;actor.add(m);
 }
 actor.updateMatrixWorld(true);
 stationEnvelope(actor,bounds);
 actor.position.set(0,0,14);actor.rotation.y=1;actor.scale.setScalar(.9);actor.updateMatrixWorld(true);
 const view=new T.PerspectiveCamera(69,1,.01,200),sun=new T.OrthographicCamera(-30,30,30,-30,.1,100);
 sun.position.z=45;
 function sees(camera,m){
  camera.updateMatrixWorld(true);
  return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsObject(m);
 }
 for(const m of actor.children){
  assert.ok(m.frustumCulled&&m.visible);
  assert.ok(!sees(view,m)&&sees(sun,m));
  const s=m.boundingSphere.clone().applyMatrix4(m.matrixWorld);
  assert.ok(s.containsPoint(new T.Vector3(1.5,1.8,14)));
  assert.ok(s.containsPoint(new T.Vector3(0,0,14)));
 }
 view.rotation.y=Math.PI;
 assert.ok(actor.children.every(m=>sees(view,m)));
});
