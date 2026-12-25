import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {paintStylizedEntity} from '../island/detail-materials.js';

function compile(kind){
  const m=paintStylizedEntity(new T.MeshStandardMaterial(),kind);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(shader);
  m.dispose();
  return {...shader,key:m.customProgramCacheKey()};
}

test('sky and street lights follow skinned normals on bare patches and retain a fold on leather',()=>{
  const {vertexShader,fragmentShader,key}=compile('zombie');
  assert.match(vertexShader,/vSkinWeight = exposedSkin/);
  assert.match(fragmentShader,/eSurface = inverseTransformDirection\(normal, viewMatrix\)/);
  assert.match(fragmentShader,/eFold = .*eBootMask.*1\. - eSkin/);
  const surface=fragmentShader.indexOf('eWN = normalize(mix(eSurface');
  assert.ok(surface>fragmentShader.indexOf('#include <normal_fragment_maps>'));
  assert.ok(surface<fragmentShader.indexOf('float eSkyWrap'));
  assert.ok(surface<fragmentShader.indexOf('float ndlRaw'));
  for(const kind of ['vehicle','wreck','survivor']){
    const other=compile(kind);
    assert.notEqual(other.key,key);
    assert.doesNotMatch(other.fragmentShader,/eSurface|vSkinWeight/);
  }
});
