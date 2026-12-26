import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {storm} from '../island/storm-sky.js';
import {roomLight} from '../island/room-light.js';
import {paintWeaponHero,paintViewmodelWeathering} from '../island/detail-materials.js';

test('the held carbine and armory share one finish lookup and preserve the foreground mask',()=>{
 for(const [type,C] of [['lambert',T.MeshLambertMaterial],['standard',T.MeshStandardMaterial]]){
  const shaders=['steel','edge','wood','cloth'].map(role=>{
   const m=paintViewmodelWeathering(paintWeaponHero(new C(),role));
   const shader={...T.ShaderLib[type],uniforms:{}};
   m.onBeforeCompile(shader);
   const s=shader.fragmentShader;
   assert.equal(s.match(/texture\(uWeaponDetailArray/g)?.length,1);
   assert.match(s,/dot\(wRefl,viewMatrix\[1\].xyz\)/);
   assert.ok(s.indexOf('float wRough')<s.indexOf('float wBlur'));
   assert.match(s,/gl_FragColor.a = .90/);
   assert.match(s,/vVmMeta/);
   assert.equal(shader.uniforms.uStorm,storm.uStorm);
   assert.equal(shader.uniforms.uGunRoom,roomLight.uRoomBox);
   assert.equal(shader.uniforms.uGunHeight,roomLight.uRoomHeight);
   assert.match(s,/inverseTransformDirection\(wRefl,viewMatrix\)/);
   assert.match(s,/cloudRadiance\(worldRay,uGunTime/);
   assert.doesNotMatch(s,/wBand|wRefl\.y/);
   return shader.uniforms;
  });
  assert.equal(new Set(shaders.map(s=>s.uWeaponDetailArray.value)).size,1);
  const [steel,edge,wood,cloth]=shaders.map(s=>s.uWeaponParams.value);
  assert.ok(edge.z<steel.z&&steel.z<wood.z&&wood.z<cloth.z);
  assert.ok(steel.y>wood.y&&cloth.y===0);
 }
});

test('world-up reflection elevation stays constant through camera pitch and roll',()=>{
 const ray=new T.Vector3(.2,.31,.52).normalize();
 for(const pitch of [-.73,0,.45])for(const roll of [-.4,.36]){
  const view=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,.57,roll));
  const up=new T.Vector3().setFromMatrixColumn(view,1);
  assert.ok(Math.abs(ray.clone().transformDirection(view).dot(up)-ray.y)<1e-6);
 }
});
