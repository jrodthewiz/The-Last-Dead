import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {paintTerrain} from '../island/surface-art.js';
import {duffScan,pathScan} from '../island/pbr-textures.js';
import {storm} from '../island/storm-sky.js';

test('storm and ground scans ship in the game and do not require a browser for fallback',()=>{
 for(const tex of ['kloppenheim-clouds','pine-duff-colour','pine-duff-normal','track-grit-colour','track-grit-normal']){
  const buf=readFileSync(new URL('../assets/pbr/'+tex+'.webp',import.meta.url));
  assert.equal(buf.toString('ascii',8,12),'WEBP');
  assert.ok(buf.length>10000&&buf.length<640*1024);
 }
 assert.equal(storm.uStormReady.value,false);
 for(const scan of [duffScan,pathScan]){
  assert.equal(scan.ready.value,false);
  assert.equal(scan.normal.value.image.data[2],255);
 }
});

test('both terrain pipelines isolate scans from paint, the tide line and the far coast',()=>{
 for(const type of ['standard','lambert']){
  const shader={...T.ShaderLib[type],uniforms:{}};
  paintTerrain(shader,[new T.Vector4()],[new T.Vector4()],'true',{albedo:new T.Texture(),normal:new T.Texture()});
  const {uniforms:u,fragmentShader:f}=shader;
  assert.equal(u.uDuffNormal,duffScan.normal);
  assert.equal(u.uTrackColour,pathScan.colour);
  assert.match(f,/float cover=\(1\.-artRoad\)\*\(1\.-shore\)/);
  assert.match(f,/uDuffReady&&uTrackReady/);
  assert.ok(f.indexOf('dFdy(pathUV)')>0&&f.indexOf('dFdy(pathUV)')<f.indexOf('if(cover>'));
  assert.ok(f.indexOf('textureGrad(uTrackNormal')<f.indexOf('artRough=mix(artRough,.22,artPuddle'));
 }
});
