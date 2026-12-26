import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {paintTerrain} from '../island/surface-art.js';
import {pbrTextures} from '../island/pbr-textures.js';
import {ROADS} from '../island/data.js';

test('the road uses the city scan on both terrain shaders with derivatives before the surface split',()=>{
 const atlas={albedo:new T.Texture(),normal:new T.Texture()};
 for(const base of [T.ShaderLib.lambert,T.ShaderLib.standard]){
  const shader={...base,uniforms:{}};
  paintTerrain(shader,[new T.Vector4()],[new T.Vector4()],'true',atlas);
  const {uniforms:u,fragmentShader:s}=shader;
  assert.equal(u.uGroundAlbedo.value,atlas.albedo);
  assert.equal(u.uLaneAlbedo,pbrTextures.asphalt.diff);
  assert.equal(u.uLaneNormal,pbrTextures.asphalt.nor);
  assert.ok(s.indexOf('dFdy(laneUv)')>0&&s.indexOf('dFdy(laneUv)')<s.indexOf('if(paving'));
  assert.match(s,/textureGrad\(uLaneAlbedo,laneUv,laneDx,laneDy\)/);
  assert.match(s,/textureGrad\(uLaneNormal,laneUv,laneDx,laneDy\)/);
  assert.match(s,/paving=artAsphalt\*step\(2\.95,rw\)/);
  assert.ok(s.indexOf('lanePixel=max(.004,fwidth(rd))')>s.indexOf('rd=sqrt(bestSquared)'));
  assert.match(s,/laneMetres=t\*span/);
  assert.match(s,/float coverage=paving\*wear/);
  assert.match(s,/evalFootGrounding\(vGroundWorld/);
 }
 assert.deepEqual(ROADS.filter(r=>r.width*.5>=2.95).map(r=>r.name),['Coast Road','Cape Road']);
});
