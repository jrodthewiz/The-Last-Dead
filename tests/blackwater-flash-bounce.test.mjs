import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../vendor/three.module.js';
import {createFlashBounce} from '../island/muzzle-flare.js';
import {paintWeaponHero} from '../island/detail-materials.js';

test('the muzzle pulse follows the final view pose with no residual when hidden',()=>{
  const camera=new T.PerspectiveCamera(),root=new T.Group(),socket=new T.Group();
  camera.add(root);root.add(socket);camera.position.set(-748,19,286);
  camera.rotation.y=1.27;root.position.set(.2,-.25,-.62);socket.position.z=-.786;
  const light=createFlashBounce(socket,camera),v=light.uniform.value;
  assert.equal(v.w,0);
  light.sync(0);
  assert.equal(v.w,1);
  assert.ok(Math.abs(v.z+1.406)<1e-6);
  root.rotation.x=.11;
  light.sync(.035);
  assert.ok(v.y>-.2&&v.w>.49&&v.w<.51);
  light.sync(.063);assert.equal(v.w,0);
  light.sync(0);light.sync(Infinity);assert.equal(v.w,0);
});

test('only the attached materials share the light and distinct shader key',()=>{
  const held=new T.MeshLambertMaterial(),other=new T.MeshLambertMaterial();
  const uniform={value:new T.Vector4()};
  held.userData.flashBounce=uniform;
  for(const m of [held,other]){
    paintWeaponHero(m,'steel');
    const s={...T.ShaderLib.lambert,uniforms:{}};
    m.onBeforeCompile(s);
    assert.equal(s.fragmentShader.includes('pathToFlash'),m===held);
    assert.equal(s.uniforms.uFlashBounce,m===held?uniform:undefined);
  }
  assert.notEqual(held.customProgramCacheKey(),other.customProgramCacheKey());
});
