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

test('the witness eye fit stays off the mouth, runner and dockworker, with one skinned program',async()=>{
  const {readFile}=await import('node:fs/promises');
  const keys=new Set(),fitted=[],mouth=[];
  for(const id of ['afterlife-ash-witness-motion-v07','zombie-variants/fever-runner','zombie-variants/drowned-dockworker']){
    const glb=await readFile(new URL('../assets/models/'+id+'.glb',import.meta.url));
    const {materials}=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
    for(const [index,{name}] of materials.entries()){
      const m=paintStylizedEntity(new T.MeshStandardMaterial({name}),'zombie');
      const shader={...T.ShaderLib.standard,uniforms:{}};
      m.onBeforeCompile(shader);
      if(shader.uniforms.uWitness.value)fitted.push([id,index]);
      if(shader.uniforms.uOralPart.value)mouth.push([id,index,shader.uniforms.uOralPart.value]);
      keys.add(m.customProgramCacheKey());
      m.dispose();
    }
  }
  assert.deepEqual(fitted,[['afterlife-ash-witness-motion-v07',0]]);
  assert.deepEqual(mouth,[['afterlife-ash-witness-motion-v07',1,1],['afterlife-ash-witness-motion-v07',2,2]]);
  assert.equal(keys.size,1);
  assert.ok(!compile('vehicle').uniforms.uWitness);
});
