import * as T from '../vendor/three.module.js';

// CC0 Poly Haven sets copied from the Opus 5.5 parkour reference. The kit keeps
// its authored vertex palette; these add albedo grain, tangent relief and an
// ARM response instead of replacing the art direction with a photo texture.
import {touchURL} from '../assets/touch-assets.js';
const base='assets/pbr/';
const scanURL=file=>touchURL('pbr/'+file)??base+file;
const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
const flat=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1);flat.needsUpdate=true;
const armFlat=new T.DataTexture(new Uint8Array([255,210,0,255]),1,1);armFlat.needsUpdate=true;
// The Node contract checks import these materials without a browser DOM.
const loader=typeof document==='undefined'?null:new T.TextureLoader();
const load=(file,srgb,fallback,directory=base)=>{
 if(!loader)return fallback;
 const t=loader.load(directory===base?scanURL(file):directory+file,undefined,undefined,()=>{});
 t.wrapS=t.wrapT=T.RepeatWrapping;
 t.anisotropy=8;
 if(srgb)t.colorSpace=T.SRGBColorSpace;
 return t;
};
const set=(name)=>({diff:{value:load(name+'-diff.jpg',true,white)},nor:{value:load(name+'-nor.jpg',false,flat)},arm:{value:load(name+'-arm.jpg',false,armFlat)}});
// The bundled Blackwater CC0 timber scan spans two metres, with nine
// planks running along the image's vertical axis.
export const plankScan={value:load('weathered_planks_diff.jpg',true,white,'assets/textures/blackwater/')};
export const pineScan={value:load('red-pine-scales.webp',true,white)};
export const pbrTextures={
 plaster:set('plaster_grey_04'),
 brick:set('red_brick_03'),
 asphalt:set('asphalt_02'),
 concrete:set('concrete_floor_worn_001'),
 fallback:{diff:{value:white},nor:{value:flat},arm:{value:armFlat}},
};
export function attachPbrUniforms(shader){
 shader.uniforms.uPlasterD=pbrTextures.plaster.diff;shader.uniforms.uPlasterN=pbrTextures.plaster.nor;shader.uniforms.uPlasterA=pbrTextures.plaster.arm;
 shader.uniforms.uBrickD=pbrTextures.brick.diff;shader.uniforms.uBrickN=pbrTextures.brick.nor;shader.uniforms.uBrickA=pbrTextures.brick.arm;
 shader.uniforms.uAsphaltD=pbrTextures.asphalt.diff;shader.uniforms.uAsphaltN=pbrTextures.asphalt.nor;shader.uniforms.uAsphaltA=pbrTextures.asphalt.arm;
 shader.uniforms.uConcreteD=pbrTextures.concrete.diff;shader.uniforms.uConcreteN=pbrTextures.concrete.nor;shader.uniforms.uConcreteA=pbrTextures.concrete.arm;
}

// A pair becomes visible together. Incomplete downloads leave the original
// terrain material in place, even if it is only the normal map that failed.
function terrainScan(name){
 const pair={colour:{value:white},normal:{value:flat},ready:{value:false}};
 if(!loader)return pair;
 let complete=0;
 for(const key of ['colour','normal']){
  loader.load(scanURL(name+'-'+key+'.webp'),t=>{
   t.wrapS=t.wrapT=T.RepeatWrapping;
   t.anisotropy=4;
   if(key==='colour')t.colorSpace=T.SRGBColorSpace;
   pair[key].value=t;
   pair.ready.value=++complete===2;
  },undefined,()=>{});
 }
 return pair;
}
export const duffScan=terrainScan('pine-duff'),pathScan=terrainScan('track-grit');
