import * as T from '../vendor/three.module.js';
// Circular with surface-art.js by design: both modules only dereference the
// bindings inside runtime function bodies, never at module evaluation time.
import {lampUniforms} from './surface-art.js';
import {storm,stormLight} from './storm-sky.js';
import {roomLight} from './room-light.js';
import {planarReflUniforms} from './planar-reflection.js';
import {streetlampResponse} from './lighting-tuning.js';

// One 256²×8 RGBA array serves every modular world surface: RG = normal.xy,
// B = roughness, A = wear/micro-AO. Dominant-axis projection means one tap,
// no per-asset tangents and no material splitting.
const SIZE = 256;
const LAYERS = 8;
const TILE_METRES = 2.2;

function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const wrap = (v, p) => ((v % p) + p) % p;
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function noise(x, y, period, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(wrap(xi, period), wrap(yi, period), seed);
  const b = hash2(wrap(xi + 1, period), wrap(yi, period), seed);
  const c = hash2(wrap(xi, period), wrap(yi + 1, period), seed);
  const d = hash2(wrap(xi + 1, period), wrap(yi + 1, period), seed);
  return mix(mix(a, b, u), mix(c, d, u), v);
}

function ridge(x, y, period, seed = 0) {
  return 1 - Math.abs(noise(x, y, period, seed) * 2 - 1);
}

function surfaceSample(kind, u, v) {
  if (kind === 'brick') {
    const row = Math.floor(v * 10), fy = v * 10 - row, fx = (u * 5 + (row % 2) * .5) % 1;
    const joint = fx < .075 || fy < .115;
    const face = noise(u * 23, v * 23, 23, 17);
    const fine = noise(u * 47, v * 47, 47, 19);
    const h = (joint ? .18 : .66) + (face - .5) * .10 + (fine - .5) * .05;
    return { h, roughDelta: joint ? .12 : (face - .5) * .08, wear: joint ? .32 : .84 + (face - .5) * .16 };
  }
  if (kind === 'asphalt') {
    const agg = noise(u * 29, v * 29, 29, 23) * .55 + noise(u * 59, v * 59, 59, 29) * .45;
    const warpX = (noise(u * 5, v * 5, 5, 31) - .5) * .16;
    const warpY = (noise(u * 5 + 1.7, v * 5 + 2.3, 5, 37) - .5) * .16;
    const crackA = Math.pow(ridge((u + warpX) * 4, (v + warpY) * 4, 4, 41), 11);
    const crackB = Math.pow(ridge((u + warpY) * 7, (v - warpX) * 7, 7, 43), 13) * .75;
    const seam = Math.max(crackA, crackB);
    const h = .52 + (agg - .5) * .18 - seam * .26;
    return { h, roughDelta: (agg - .5) * .12 - seam * .10, wear: clamp01(.76 + (agg - .5) * .20 - seam * .50) };
  }
  if (kind === 'concrete') {
    const pan = noise(u * 7, v * 7, 7, 47);
    const grit = noise(u * 31, v * 31, 31, 53);
    const h = .50 + (pan - .5) * .10 + (grit - .5) * .07;
    return { h, roughDelta: (pan - .5) * .14 + (grit - .5) * .06, wear: .78 + (pan - .5) * .18 };
  }
  if (kind === 'wood') {
    const warp = noise(u * 3, v * 3, 3, 31) * 5.2;
    const grain = Math.sin(u * 75 + warp) * .5 + .5;
    const plankSeam = (u * 4) % 1 < .04 ? 1 : 0;
    const fine = noise(u * 19, v * 43, 43, 43);
    const h = .50 + (grain - .5) * .16 + (fine - .5) * .06 - plankSeam * .18;
    return { h, roughDelta: (grain - .5) * .14 + plankSeam * .18, wear: .82 + (grain - .5) * .15 - plankSeam * .35 };
  }
  if (kind === 'metal') {
    const rib = Math.sin(u * Math.PI * 10);
    const brushed = noise(u * 13, v * 79, 79, 61);
    const h = .50 + rib * .06 + (brushed - .5) * .04;
    return { h, roughDelta: (brushed - .5) * .10 - Math.max(0, rib) * .04, wear: .88 + (brushed - .5) * .16 };
  }
  if (kind === 'stone') {
    const strata = noise(u * 5, v * 9, 9, 83) * .55 + noise(u * 17, v * 23, 23, 89) * .30 + noise(u * 43, v * 43, 43, 97) * .15;
    const crack = Math.pow(ridge(u * 6, v * 6, 6, 99), 10) * .16;
    const h = .50 + (strata - .5) * .34 - crack;
    return { h, roughDelta: (strata - .5) * .12, wear: .70 + (strata - .5) * .26 - crack * .8 };
  }
  if (kind === 'plaster') {
    const trowel = noise(u * 13, v * 13, 13, 101) * .50 + noise(u * 31, v * 31, 31, 103) * .35 + noise(u * 67, v * 67, 67, 107) * .15;
    const h = .50 + (trowel - .5) * .22;
    return { h, roughDelta: (trowel - .5) * .12, wear: .78 + (trowel - .5) * .22 };
  }
  const gen = noise(u * 11, v * 11, 11, 109) * .55 + noise(u * 29, v * 29, 29, 113) * .32 + noise(u * 61, v * 61, 61, 127) * .13;
  return { h: .50 + (gen - .5) * .16, roughDelta: (gen - .5) * .10, wear: .76 + (gen - .5) * .18 };
}

const LAYER_SPEC = [
  { kind: 'plaster', rough: .80, wear: .70 },
  { kind: 'brick', rough: .86, wear: .72 },
  { kind: 'asphalt', rough: .88, wear: .66 },
  { kind: 'wood', rough: .60, wear: .82 },
  { kind: 'metal', rough: .28, wear: .92 },
  { kind: 'stone', rough: .88, wear: .68 },
  { kind: 'concrete', rough: .78, wear: .78 },
  { kind: 'generic', rough: .68, wear: .76 },
];

function buildNormalArray(specs, sampler, slopeScale = 2.4) {
  const count = specs.length;
  const data = new Uint8Array(SIZE * SIZE * count * 4);
  const h = new Float32Array(SIZE * SIZE);
  const roughs = new Float32Array(SIZE * SIZE);
  const wears = new Float32Array(SIZE * SIZE);
  for (let layer = 0; layer < count; layer++) {
    const spec = specs[layer];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const idx = y * SIZE + x;
        const s = sampler(spec.kind, x / SIZE, y / SIZE);
        h[idx] = s.h;
        roughs[idx] = clamp01(spec.rough + s.roughDelta);
        wears[idx] = clamp01(mix(spec.wear, s.wear, .75));
      }
    }
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const l = h[y * SIZE + ((x + SIZE - 1) % SIZE)];
        const r = h[y * SIZE + ((x + 1) % SIZE)];
        const d = h[((y + SIZE - 1) % SIZE) * SIZE + x];
        const u = h[((y + 1) % SIZE) * SIZE + x];
        let nx = (l - r) * slopeScale;
        let ny = (d - u) * slopeScale;
        const inv = 1 / Math.hypot(nx, ny, 1);
        nx *= inv;
        ny *= inv;
        const i = ((layer * SIZE * SIZE) + y * SIZE + x) * 4;
        data[i] = Math.round((nx * .5 + .5) * 255);
        data[i + 1] = Math.round((ny * .5 + .5) * 255);
        data[i + 2] = Math.round(clamp01(Math.max(.14, roughs[y * SIZE + x])) * 255);
        data[i + 3] = Math.round(clamp01(Math.max(.22, wears[y * SIZE + x])) * 255);
      }
    }
  }
  const map = new T.DataArrayTexture(data, SIZE, SIZE, count);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  map.colorSpace = T.NoColorSpace;
  map.needsUpdate = true;
  return map;
}

function weaponSample(kind, u, v) {
  if (kind === 'walnut') {
    const flow = noise(u * 4, v * 4, 4, 211) * 3.8;
    const rings = Math.sin(u * 92 + flow) * .5 + .5;
    const pore = noise(u * 61, v * 23, 61, 223);
    const h = .50 + (rings - .5) * .16 + (pore - .5) * .08;
    return { h, roughDelta: (rings - .5) * .14 - (pore - .5) * .08, wear: .78 + (rings - .5) * .20 };
  }
  if (kind === 'steel') {
    const brush = noise(u * 13, v * 89, 89, 227) * .65 + noise(u * 29, v * 127, 127, 229) * .35;
    const edge = noise(u * 9, v * 9, 9, 233);
    const h = .50 + (brush - .5) * .09 + (edge - .5) * .04;
    return { h, roughDelta: (brush - .5) * .11 + (edge - .5) * .06, wear: .82 + (edge - .5) * .24 };
  }
  if (kind === 'ceramic' || kind === 'iron') {
    const broad = noise(u * 7, v * 7, 7, 243);
    const grit = noise(u * 47, v * 47, 47, 251);
    const cavity = Math.max(0, .38 - grit) * (kind === 'iron' ? .52 : .24);
    return { h: .52 + (broad - .5) * .08 - cavity, roughDelta: .19 * (broad - .5) + cavity, wear: .54 + broad * .42 - cavity };
  }
  // brass / leather grip micro-detail
  const weave = Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 34) * .5 + .5;
  const pat = noise(u * 17, v * 17, 17, 239);
  const h = .50 + (weave - .5) * .12 + (pat - .5) * .09;
  return { h, roughDelta: (pat - .5) * .16 - (weave - .5) * .06, wear: .76 + (pat - .5) * .24 };
}

export const detailArrayTexture = buildNormalArray(LAYER_SPEC, surfaceSample, 2.4);
export const weaponDetailArray = buildNormalArray(
  [
    { kind: 'walnut', rough: .44, wear: .80 },
    { kind: 'steel', rough: .28, wear: .86 },
    { kind: 'grip', rough: .46, wear: .78 },
    { kind: 'ceramic', rough: .65, wear: .64 },
    { kind: 'iron', rough: .72, wear: .59 },
  ],
  weaponSample,
  2.2
);

export const artDetailDebug = { value: 0 };
export const ART_DETAIL_TILE = TILE_METRES;

export const DETAIL_PARS = `
uniform sampler2DArray uDetailArray;
uniform float uArtDebug;
vec2 artDetailUv(vec3 p,vec3 n){
 vec3 a=abs(n);
 if(a.y>=a.x&&a.y>=a.z)return p.xz;
 if(a.x>=a.z)return p.zy;
 return p.xy;
}
vec4 artDetailTap(vec3 p,vec3 n,float layer,float fade){
 if(fade<=.001)return vec4(.5,.5,.75,.8);
 return texture(uDetailArray,vec3(artDetailUv(p,n)*.455,layer));
}
vec3 artApplyDetail(vec3 n,vec4 d,float strength){
 if(strength<=.001)return n;
 vec2 s=(d.xy*2.-1.)*.55*strength;
 vec3 a=abs(n);
 vec3 t;
 if(a.y>=a.x&&a.y>=a.z)t=vec3(n.y>=0.?1.:-1.,0.,0.);
 else if(a.x>=a.z)t=vec3(0.,0.,n.x>=0.?1.:-1.);
 else t=vec3(n.z>=0.?1.:-1.,0.,0.);
 t=normalize(t-n*dot(t,n));
 vec3 b=cross(n,t);
 return normalize(n+t*s.x+b*s.y);
}
`;

export function attachDetailUniforms(shader) {
  shader.uniforms.uDetailArray = { value: detailArrayTexture };
  shader.uniforms.uArtDebug = artDetailDebug;
}

// Crisp three-band Lambert key ramp with zero backface terminator inversion and
// luminous cool coastal sky fill vs warm bounce so shadowed faces stay legible.
export const toonLambertChunk = (() => {
  const source = T.ShaderChunk.lights_lambert_pars_fragment;
  const direct = `void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float ndl = dot( geometryNormal, directLight.direction );
	float aa = max( fwidth( ndl ), .008 );
	float b1 = smoothstep( .03 - aa, .03 + aa, ndl );
	float b2 = smoothstep( .36 - aa, .36 + aa, ndl );
	float b3 = smoothstep( .70 - aa, .70 + aa, ndl );
	float ramp = b1 * .42 + b2 * .34 + b3 * .28;
	vec3 tint = mix( vec3( .90, .95, 1.00 ), vec3( .99, 1.00, 1.02 ), b2 * .65 + b3 * .35 );
	reflectedLight.directDiffuse += ramp * directLight.color * BRDF_Lambert( material.diffuseColor * tint );
}`;
  const indirect = `void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 upView = normalize( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz );
	float upness = clamp( dot( geometryNormal, upView ) * .5 + .5, 0., 1. );
	vec3 hemiTint = mix( vec3( .80, .86, .92 ), vec3( .92, 1.00, 1.08 ), upness );
	reflectedLight.indirectDiffuse += irradiance * 1.24 * BRDF_Lambert( material.diffuseColor * hemiTint );
}`;
  return source
    .replace(/void RE_Direct_Lambert\([^)]*\) \{[\s\S]*?\n\}/, direct)
    .replace(/void RE_IndirectDiffuse_Lambert\([^)]*\) \{[\s\S]*?\n\}/, indirect);
})();

const WEAPON_PRESETS = {
  steel: { layer: 1, metal: .80, rough: .28, norm: .28, tint: [.84, .90, .95], uv: 14.0 },
  edge:  { layer: 1, metal: .88, rough: .22, norm: .20, tint: [.95, .96, .92], uv: 16.0 },
  brass: { layer: 2, metal: .85, rough: .30, norm: .24, tint: [1.00, .85, .52], uv: 14.0 },
  wood:  { layer: 0, metal: .04, rough: .44, norm: .30, tint: [.86, .72, .54], uv: 11.0 },
  ceramic:{ layer: 3, metal: .02, rough: .63, norm: .21, tint: [.94, .88, .76], uv: 9.0 },
  iron:  { layer: 4, metal: .58, rough: .66, norm: .39, tint: [.71, .74, .72], uv: 12.0 },
  panel: { layer: 2, metal: .25, rough: .50, norm: .22, tint: [.68, .74, .72], uv: 13.0 },
  cloth: { layer: 2, metal: .00, rough: .88, norm: .06, tint: [.75, .82, .84], uv: 16.0 },
  glove: { layer: 2, metal: .00, rough: .80, norm: .12, tint: [.78, .74, .65], uv: 18.0 },
};

// First-person weapon hero finish: object-space dominant-axis walnut/steel/brass
// DataArrayTexture, roughness-filtered sky reflection, continuous sun
// sheen and rim separation. Uniform-driven so all weapons add at most +2 programs.
export function paintWeaponHero(material, role = 'steel', {field=false}={}) {
  if (!material || material.userData.weaponHeroStyled) return material;
  if (material.transparent || material.opacity < .99 || material.emissive?.getHex?.() !== 0) return material;
  const preset = WEAPON_PRESETS[role] || WEAPON_PRESETS.steel;
  material.userData.weaponHeroStyled = role;
  material.userData.weaponHeroParams = [preset.layer, preset.metal, preset.rough, preset.norm];
  material.userData.weaponHeroTint = [...preset.tint];
  material.userData.weaponHeroUv = preset.uv;
  material.userData.artDebug = artDetailDebug;

  const isPhysical = !!(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial);
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => '';

  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    const p = this.userData.weaponHeroParams || [1, .8, .28, .25];
    const t = this.userData.weaponHeroTint || [.84, .90, .95];
    Object.assign(shader.uniforms,{...storm,uGunRoom:roomLight.uRoomBox,uGunHeight:roomLight.uRoomHeight,uGunTime:planarReflUniforms.uReflTime});
    if(this.userData.flashBounce)shader.uniforms.uFlashBounce=this.userData.flashBounce;
    shader.uniforms.uWeaponDetailArray = { value: weaponDetailArray };
    shader.uniforms.uWeaponParams = { value: new T.Vector4(p[0], p[1], p[2], p[3]) };
    shader.uniforms.uWeaponSpecTint = { value: new T.Vector3(t[0], t[1], t[2]) };
    shader.uniforms.uWeaponUvScale = { value: this.userData.weaponHeroUv ?? 14.0 };
    shader.uniforms.uArtDebug = artDetailDebug;

    shader.vertexShader = 'varying vec3 vWeaponLocal;\nvarying vec3 vWeaponObjN;\nvarying vec3 vWeaponBX;\nvarying vec3 vWeaponBY;\nvarying vec3 vWeaponBZ;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vWeaponLocal = position;
vWeaponObjN = normalize(normal);
vWeaponBX = normalize((modelViewMatrix * vec4(1., 0., 0., 0.)).xyz);
vWeaponBY = normalize((modelViewMatrix * vec4(0., 1., 0., 0.)).xyz);
vWeaponBZ = normalize((modelViewMatrix * vec4(0., 0., 1., 0.)).xyz);`
    );

    shader.fragmentShader = `varying vec3 vWeaponLocal;
varying vec3 vWeaponObjN;
varying vec3 vWeaponBX;
varying vec3 vWeaponBY;
varying vec3 vWeaponBZ;
${stormLight}
uniform vec4 uGunRoom,uGunHeight;
${this.userData.flashBounce?'uniform vec4 uFlashBounce;':''}
uniform float uGunTime;
uniform sampler2DArray uWeaponDetailArray;
uniform vec4 uWeaponParams;
uniform vec3 uWeaponSpecTint;
uniform float uWeaponUvScale;
uniform float uArtDebug;
` + shader.fragmentShader;

    // Preserve continuous diffuse shading, including on the Lambert carbine.

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
vec3 wRawCross = cross(dFdx(vWeaponLocal), dFdy(vWeaponLocal));
vec3 wObjN = dot(wRawCross, wRawCross) > 1e-10 ? normalize(wRawCross) : normalize(vWeaponObjN);
vec3 wAbs = abs(wObjN);
vec2 wUv = wAbs.y >= wAbs.x && wAbs.y >= wAbs.z ? vWeaponLocal.xz : (wAbs.x >= wAbs.z ? vWeaponLocal.zy : vWeaponLocal.xy);
vec4 wTap = texture(uWeaponDetailArray, vec3(wUv * uWeaponUvScale, uWeaponParams.x));
// Object-space finish stays fixed to the prop throughout the animation.
float wFabric=step(.76,uWeaponParams.z);
float wTimber=1.-step(.5,uWeaponParams.x);
float wCeramic=1.-step(.5,abs(uWeaponParams.x-3.));
float wIron=step(3.5,uWeaponParams.x);
float wMottle=smoothstep(.53,.80,wTap.a+.16*(wTap.b-.5));
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.68,.56,.44),vec3(1.12,1.08,1.02),wMottle),wCeramic);
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.81,.55,.38),vec3(1.06,1.09,1.07),wMottle),wIron);
vec2 wThread=wUv*vec2(360.,405.);
vec2 wFilter=1.-smoothstep(vec2(.18),vec2(.5),fwidth(wThread));
float wWeave=dot(sin(wThread*6.2831853),wFilter)*.048;
float wGrowth=(vWeaponLocal.x+.57*vWeaponLocal.y)*740.+wTap.a*4.+sin(vWeaponLocal.z*27.)*1.4+sin(vWeaponLocal.y*118.+wTap.b*4.)*1.6;
float wStain=.5+.5*sin(wGrowth*.32+.6*sin(wGrowth*.81));
diffuseColor.rgb*=mix(vec3(1.),vec3(.92,.84,.74)*(.89+.22*wStain),wTimber);
float wGrain=sin(wGrowth)*(1.-smoothstep(1.,3.,fwidth(wGrowth)));
diffuseColor.rgb*=1.+wFabric*(wWeave+(wTap.b-.5)*.21)+wTimber*(.115*wGrain+.17*(wTap.a-.5));
float wMetal = clamp(uWeaponParams.y * (.78 + .22 * wTap.a), 0., 1.);
// Woven bands and abraded lacquer hold still in model space.
float threadPhase = (wUv.x + wUv.y*.33)*190.;
float cord = sin(threadPhase)*(1.-smoothstep(.8,3.,fwidth(threadPhase)));
diffuseColor.rgb *= 1.+wFabric*(.11*cord+.42*(wTap.a-.5));
float scuffLine=wUv.x*595.+wTap.a*7.+sin(wUv.y*32.);
float scuff=smoothstep(.88,.99,sin(scuffLine))*(1.-smoothstep(.6,2.8,fwidth(scuffLine)));
float patina = smoothstep(.43,.76,wTap.b+.18*wTap.a);
diffuseColor.rgb+=vec3(.094,.093,.086)*scuff*wMetal*patina;
diffuseColor.rgb *= mix(vec3(1.),vec3(.61,.69,.78)+vec3(.64,.59,.48)*patina,wMetal);
// Broken bands of salt wear stay fixed in local space through each pose.
float wRub=smoothstep(.55,.78,wTap.a*.58+wTap.b*.42);
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.61,.71,.78),vec3(1.23,1.15,.96),wRub),wMetal);
float wRough = clamp(uWeaponParams.z + (wTap.b - .45) * .22, .12, .96);
wRough-=wTimber*(.045+.082*wStain);
diffuseColor.rgb *= mix(1., .60, wMetal) * (.90 + wTap.a * .16);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
vec2 wSlope = (wTap.xy * 2. - 1.) * .33 * uWeaponParams.w;
vec3 wTObj = wAbs.y >= wAbs.x && wAbs.y >= wAbs.z ? vec3(wObjN.y >= 0. ? 1. : -1., 0., 0.) : (wAbs.x >= wAbs.z ? vec3(0., 0., wObjN.x >= 0. ? 1. : -1.) : vec3(wObjN.z >= 0. ? 1. : -1., 0., 0.));
wTObj = normalize(wTObj - wObjN * dot(wTObj, wObjN));
vec3 wBObj = cross(wObjN, wTObj);
vec3 wTView = normalize(wTObj.x * vWeaponBX + wTObj.y * vWeaponBY + wTObj.z * vWeaponBZ);
vec3 wBView = normalize(wBObj.x * vWeaponBX + wBObj.y * vWeaponBY + wBObj.z * vWeaponBZ);
wTView = normalize(wTView - normal * dot(wTView, normal));
wBView = normalize(wBView - normal * dot(wBView, normal));
normal = normalize(normal + wTView * wSlope.x + wBView * wSlope.y);`
    );

    const outTarget = isPhysical
      ? 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;'
      : 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';

    shader.fragmentShader = shader.fragmentShader.replace(
      outTarget,
      `${outTarget}
${field?'vec3 caseLight=outgoingLight;':''}
// Schlick grazing response with a filtered, world-up overcast environment.
// Roughness broadens the strip of open sky and softens the dark treeline.
// In particular the horizon must not roll with the camera when aiming.
vec3 wV = normalize(vViewPosition);
float wNv = saturate(dot(normal,wV));
float wFres = pow(1.-wNv,5.);
vec3 wRefl = reflect(-wV,normal);
float wHeight = dot(wRefl,viewMatrix[1].xyz);
float wBlur = .035+.4*wRough*wRough;
float wSky = smoothstep(.12-wBlur,.12+wBlur,wHeight);
float wCloud = 1.-smoothstep(.035,.13+wBlur,abs(wHeight-.25));
vec3 wGround=mix(vec3(.078,.058,.039),vec3(.024,.035,.044),smoothstep(-.65,.05,wHeight));
vec3 wOvercast=mix(vec3(.18,.24,.29),vec3(.061,.097,.135),saturate(wHeight));
vec3 wEnv=mix(wGround,wOvercast,wSky)+wCloud*vec3(.12,.14,.16);
// Compare the ray with the same cloud field seen in the wet road.
// Rough bluing spreads the reflection over a much wider part of the sky
// than the worn steel edges. A ceiling cuts it off across the threshold.
if(uStormReady && wHeight>.012 && wMetal>.15){
 vec2 inset=uGunRoom.zw-abs(cameraPosition.xz-uGunRoom.xy);
 float inside=smoothstep(-.28,.46,min(inset.x,inset.y))*uGunHeight.w;
 inside*=step(uGunHeight.x,cameraPosition.y)*step(cameraPosition.y,uGunHeight.x+uGunHeight.y);
 vec3 worldRay=inverseTransformDirection(wRefl,viewMatrix);
 vec3 specSky=cloudRadiance(worldRay,uGunTime,clamp(3.05+8.*wRough,3.,8.));
 float glint=smoothstep(.19,.62,specSky.g);
 vec3 ceiling=mix(vec3(.09,.071,.054),vec3(.029,.021,.016),wHeight);
 vec3 skyLit=specSky*(.99+.28*glint);
 wEnv=mix(wEnv,mix(skyLit,ceiling,inside),.85*wSky);
}
float wBevel=1.-max(wAbs.x,max(wAbs.y,wAbs.z));
float wEdge=smoothstep(.018,.24,wBevel)*wRub;
float wBrushing=wUv.y*735.+2.5*wTap.g;
float wLine=sin(wBrushing)*(1.-smoothstep(.6,2.8,fwidth(wBrushing)));
float wFinish=clamp(.36+.52*wRub+.42*wEdge+.10*wLine,.30,1.20);
// Dark bluing is a coating. Exposed peaks in the wear map show bare metal.
vec3 wF0=mix(vec3(.04),uWeaponSpecTint*wFinish,wMetal);
vec3 wReflectance=mix(wF0,vec3(1.),wFres*(1.-wRough));
float wOcclusion=.62+.38*wTap.a;
outgoingLight*=1.-.25*wMetal;
outgoingLight+=wEnv*wReflectance*wOcclusion*(1.-.78*wRough);
// Oiled wood picks up a narrow amber sheen across the comb.
outgoingLight+=wTimber*wEnv*vec3(.112,.08,.059)*(.18+.82*wStain)*(.34+.66*wFres);
outgoingLight+=wFabric*diffuseColor.rgb*wFres*.24;
// Water beads gather on the raised twill. Differentiate the round
// meniscus in garment UVs so the glints travel across the sleeve with
// its own rotation. Never sample a screen-locked noise field.
if(wFabric>.5){
 vec2 beadCoord=wUv*96.;
 #ifdef USE_MAP
  beadCoord=vMapUv*vec2(36.,67.);
 #endif
 vec2 cell=floor(beadCoord);
 vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
 seed+=dot(seed,seed.yzx+33.33);
 vec3 droplet=fract((seed.xxy+seed.yzz)*seed.zyx);
 vec2 q=fract(beadCoord)-.22-.56*droplet.xy;
 q.x+=q.y*.26;
 q.y*=.71+.21*droplet.z;
 float pixel=max(.001,length(fwidth(beadCoord))*.43);
 float radius=.073+.105*droplet.z;
 float meniscus=1.-smoothstep(radius-pixel,radius+pixel,length(q));
 float upper=dot(inverseTransformDirection(normal,viewMatrix),vec3(0.,1.,0.));
 float collect=smoothstep(-.62,.24,upper)*smoothstep(.49,.96,droplet.z);
 float bead=meniscus*collect*(1.-smoothstep(.29,.88,pixel));
 vec2 lens=q/max(radius,.001);
 // Resolve the sky against world up, and lateral glints along the
 // garment tangent. A change in camera roll must not rotate the light.
 float across=dot(wRefl,wTView);
 float lightArc=1.-smoothstep(.24,.63+pixel,length(lens-vec2(across*.55,.31+wHeight*.21)));
 float rain=smoothstep(.08,.77,wTap.g*.65+wTap.a*.35);
 float grazing=pow(1.-wNv,2.);
 outgoingLight*=1.-.45*bead;
 outgoingLight+=wEnv*(.030+.09*grazing)*(.34+.78*rain)*wOcclusion;
 outgoingLight+=vec3(.68,.77,.81)*bead*(.019+.23*lightArc)*(.36+.44*wSky);
}
#if NUM_DIR_LIGHTS > 0
vec3 wL=directionalLights[0].direction;
vec3 wH=normalize(wV+wL);
float wNdl=saturate(dot(normal,wL));
float wNh=saturate(dot(normal,wH));
// Broaden subpixel highlights on the barrel instead of clipping a hard band.
float wA2=clamp(wRough*wRough+.45*fwidth(wNh),.045,1.);
float wD=1.+wNh*wNh*(wA2-1.);
float wLobe=wA2/(wD*wD+.0001);
outgoingLight+=directionalLights[0].color*wReflectance*wNdl*wLobe*.076;
#endif
// A blued surface keeps its body colour under the bright horizon. Let
// worn bevels break through the finish. Compress luminance before the
// separate flash so neither the flash nor brass fittings lose energy.
if(uWeaponParams.x==1.){
 float polish=smoothstep(.81,.87,uWeaponParams.y);
 float exposed=clamp(.68*polish+.69*wEdge+.32*wRub,0.,1.);
 float film=1.-exposed;
 float bands=sin(116.*(vWeaponLocal.x+.48*vWeaponLocal.y)+2.4*wTap.a);
 vec3 oxide=mix(vec3(.49,.62,.77),vec3(.94,.90,.84),wRub);
 outgoingLight*=mix(vec3(1.),oxide*(.97+.045*bands+.048*wLine),film);
 float hot=dot(outgoingLight,vec3(.2126,.7152,.0722));
 float shoulder=mix(.11,.31,exposed);
 float range=mix(.18,.73,exposed);
 float peak=max(0.,hot-shoulder);
 outgoingLight*=(min(hot,shoulder)+peak/(1.+peak/range))/max(1.e-6,hot);
}
// Finite muzzle radius limits the highlight right at the front sight.
${this.userData.flashBounce?`
if(uFlashBounce.w>0.){
 vec3 pathToFlash=vViewPosition+uFlashBounce.xyz;
 float rangeSq=dot(pathToFlash,pathToFlash);
 vec3 toFlash=pathToFlash*inversesqrt(max(.00001,rangeSq));
 float facing=max(0.,dot(normal,toFlash));
 float glow=uFlashBounce.w*.41/(.065+rangeSq);
 float glint=pow(max(0.,dot(toFlash,wRefl)),mix(68.,5.,wRough));
 vec3 reflected=wReflectance*glint*(1.-wRough);
 vec3 lit=diffuseColor.rgb*(.085+facing*(1.-.62*wMetal));
 outgoingLight+=vec3(1.,.39,.098)*glow*wOcclusion*(lit+reflected);
}`:''}
// A pickup sits low against its case. Keep the scene's own shaded value
// dominant and leave the stronger polish on the first-person model.
${field?'outgoingLight=mix(caseLight,outgoingLight,.54);':''}
vec3 wNormalWorld = normalize((vec4(normal, 0.) * viewMatrix).xyz);
if (uArtDebug > .5 && uArtDebug < 1.5) outgoingLight = wNormalWorld * .5 + .5;
else if (uArtDebug > 1.5 && uArtDebug < 2.5) outgoingLight = vec3(pow(clamp(wRough, 0., 1.), 2.2));`
    );

    // Field pickups use the world's opaque pass, without the held-item mask.
    if(!field)shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
gl_FragColor.a = .90;`
    );
  };

  const suffix = isPhysical ? '-weapon-hero-std-v4' : '-weapon-hero-lambert-v4';
  material.customProgramCacheKey = () => previousKey() + suffix + (field?'-field':'') + (material.userData.flashBounce?'-bounce':'');
  material.needsUpdate = true;
  return material;
}

// R39 viewmodel weathering: chains after paintWeaponHero on hero first-person
// materials. Adds vertex-baked cavity AO + edge wear + constant-drizzle wet
// film (Blackwater always rains). Opt-in: only materials whose geometry was
// baked with bakeWeaponVertexMeta should use it.
export function bakeWeaponVertexMeta(root, radius = .022) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    if (!geo?.attributes?.position || geo.attributes.aVmMeta) return;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const pos = geo.attributes.position, norm = geo.attributes.normal;
    const count = pos.count;
    const cell = radius, map = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    for (let i = 0; i < count; i++) {
      const k = key(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i);
    }
    const meta = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
      const cx = Math.floor(px / cell), cy = Math.floor(py / cell), cz = Math.floor(pz / cell);
      let cav = 0, con = 0, wsum = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const arr = map.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz));
        if (!arr) continue;
        for (const j of arr) {
          if (j === i) continue;
          const ddx = pos.getX(j) - px, ddy = pos.getY(j) - py, ddz = pos.getZ(j) - pz;
          const dist = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
          if (dist < 1e-6 || dist > radius) continue;
          const w = 1 - dist / radius;
          const dot = (ddx * nx + ddy * ny + ddz * nz) / dist;
          if (dot > 0) cav += dot * w; else con -= dot * w;
          wsum += w;
        }
      }
      if (wsum > 0) { cav /= wsum; con /= wsum; }
      meta[i * 2] = Math.max(.32, 1 - cav * 2.1);
      meta[i * 2 + 1] = Math.min(1, con * 2.4);
    }
    geo.setAttribute('aVmMeta', new T.BufferAttribute(meta, 2));
  });
}

export function paintViewmodelWeathering(material) {
  if (!material || material.userData.vmWeathered) return material;
  material.userData.vmWeathered = true;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => '';
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.vertexShader = 'attribute vec2 aVmMeta;varying vec2 vVmMeta;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvVmMeta = aVmMeta;'
    );
    shader.fragmentShader = 'varying vec2 vVmMeta;\n' + shader.fragmentShader;
    // Worn edges polish and lighten toward bare material; rain film halves
    // effective roughness so the existing env/spec terms read as wet sheen.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float vmWear = smoothstep(.30, .82, vVmMeta.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.30 + vec3(.026, .024, .020), vmWear * .42);`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, roughnessFactor * .58, .55);`
    );
    // Lambert path has no roughnessmap chunk; drop the film roughness boost
    // into the hero paint's wRough pipeline instead by scaling after the fact
    // is impossible here — Lambert weapons get AO + wear only.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
float vmAO = mix(1., vVmMeta.x, .85);
reflectedLight.indirectDiffuse *= vmAO;
reflectedLight.directDiffuse *= mix(.72, 1., vmAO);`
    );
  };
  material.customProgramCacheKey = () => previousKey() + '-vm-weather-r39';
  material.needsUpdate = true;
  return material;
}

const ENTITY_PRESETS = {
  zombie:   { params: [.44, .34, .00, .80], rim: [.68, .80, .86] },
  survivor: { params: [.24, .42, .00, .86], rim: [.76, .84, .88] },
  vehicle:  { params: [.08, .28, .44, .22], rim: [.72, .80, .86] },
  wreck:    { params: [.10, .18, .18, .60], rim: [.52, .60, .64] },
};

// Lightweight wrap/rim/clearcoat pass for characters and vehicles: no normal
// maps (~8 ALU), uniform-driven so all variants share two cache keys max.
export function paintStylizedEntity(material, mode = 'zombie') {
  if (!material || material.transparent || material.opacity < .99) return material;
  const preset = ENTITY_PRESETS[mode] || ENTITY_PRESETS.zombie;
  material.userData.entityParams = [...preset.params];
  material.userData.entityRimColor = [...preset.rim];
  if (material.userData.entityStyled) return material;
  material.userData.entityStyled = mode;

  const isPhysical = !!(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial);
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => '';

  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    const ep = this.userData.entityParams || preset.params;
    const er = this.userData.entityRimColor || preset.rim;
    shader.uniforms.uCoatTint = {value:new T.Vector3(...(this.userData.coatTint||[1,1,1]))};
    shader.uniforms.uEntityParams = { value: new T.Vector4(ep[0], ep[1], ep[2], ep[3]) };
    shader.uniforms.uEntityRimColor = { value: new T.Vector3(er[0], er[1], er[2]) };
    shader.uniforms.uStreetlampResponse = streetlampResponse;
    shader.uniforms.uLampPosRad = lampUniforms.posRad;
    shader.uniforms.uLampColorInt = lampUniforms.colorInt;
    shader.uniforms.uLampCount = lampUniforms.count;

    // World-space position/normal plus bind-pose height/position for crisp
    // faceted directional lighting, streetlamp rim, and motion-locked boot &
    // trouser weathering that never swims or shifts when a boot lifts.
    // Injected after fog_vertex so skinning/instancing transforms are final.
    shader.vertexShader = 'varying vec3 vEntWPos;\nvarying vec3 vEntWN;\nvarying float vEntRestY;\nvarying vec3 vEntRestP;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
vEntRestY = position.y;
vEntRestP = position;
#ifdef USE_INSTANCING
vEntWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
vEntWN = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * objectNormal));
#else
vEntWPos = (modelMatrix * vec4(transformed, 1.)).xyz;
vEntWN = normalize(mat3(modelMatrix) * objectNormal);
#endif`
    );

    shader.fragmentShader = 'uniform vec3 uCoatTint;uniform vec4 uEntityParams;\nuniform vec3 uEntityRimColor;\nuniform float uStreetlampResponse;\nuniform vec4 uLampPosRad[12];\nuniform vec3 uLampColorInt[12];\nuniform int uLampCount;\nvarying vec3 vEntWPos;\nvarying vec3 vEntWN;\nvarying float vEntRestY;\nvarying vec3 vEntRestP;\nfloat entHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat entNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(entHash(i),entHash(i+vec2(1,0)),f.x),mix(entHash(i+vec2(0,1)),entHash(i+vec2(1,1)),f.x),f.y);}\n' + shader.fragmentShader;

    if(mode==='zombie'){
      // Blend only contributing bones. Apply the bind transforms to the
      // two vectors instead of assembling two full matrix products.
      if(!this.flatShading&&shader.vertexShader.includes('#include <skinnormal_vertex>')){
        // The imported weights are sparse. Avoid four texture reads for
        // each unused influence without dropping even a small contribution.
        shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`#ifdef USE_SKINNING
          mat4 pose=skinWeight.x*getBoneMatrix(skinIndex.x);
          if(skinWeight.y!=0.)pose+=skinWeight.y*getBoneMatrix(skinIndex.y);
          if(skinWeight.z!=0.)pose+=skinWeight.z*getBoneMatrix(skinIndex.z);
          if(skinWeight.w!=0.)pose+=skinWeight.w*getBoneMatrix(skinIndex.w);
        #endif`);
        shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>',`#ifdef USE_SKINNING
          objectNormal=mat3(bindMatrixInverse)*(mat3(pose)*(mat3(bindMatrix)*objectNormal));
          #ifdef USE_TANGENT
            objectTangent=mat3(bindMatrixInverse)*(mat3(pose)*(mat3(bindMatrix)*objectTangent));
          #endif
        #endif`);
        shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',
          '#ifdef USE_SKINNING\ntransformed=(bindMatrixInverse*(pose*(bindMatrix*vec4(transformed,1.)))).xyz;\n#endif');
      }
      shader.vertexShader='attribute float exposedSkin; varying float vSkinWeight;\n'+shader.vertexShader.replace(
        'vEntRestY = position.y;', 'vEntRestY = position.y; vSkinWeight = exposedSkin;');
      shader.uniforms.uWitness={value:this.name==='Afterlife_Material_1'?1:0};
      shader.uniforms.uOralPart={value:this.name==='Irregular_Dentition_Enamel'?2:this.name==='Oral_Tissue_Gums_Tongue_And_Cavity'?1:0};
      shader.fragmentShader='uniform float uOralPart; uniform float uWitness; varying float vSkinWeight;\n'+shader.fragmentShader;
    }
    // R63 character material readability: bind-pose-locked worn scuffed leather
    // boots and weathered dark charcoal-umber trousers with visible grime/fabric
    // variation that stays readable even on shadowed folds.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float eIsZombie = step(.35, uEntityParams.x);
float eSkin = ${mode==='zombie'?'smoothstep(.16,.76,vSkinWeight)':'0.'};
float eBootMask = eIsZombie * (1. - smoothstep(.11, .21, vEntRestY));
float eTrouserMask = eIsZombie * (1.-eSkin) * smoothstep(.13, .23, vEntRestY) * (1. - smoothstep(.86, 1.04, vEntRestY));
float eClothGrain = entNoise(vEntRestP.xy * 18. + vEntRestP.zy * 14.) * .58 + entNoise(vEntRestP.xz * 36. + vEntRestP.y * 28.) * .42;
float eGrime = entNoise(vEntRestP.xy * 7.5 + vEntRestP.zy * 6.2);
diffuseColor.rgb *= mix(1., .80 + eClothGrain * .34 + (eGrime - .5) * .16, eIsZombie * .82);
// Consistent worn scuffed dark-brown leather on BOTH planted and raised boots
float eScuff = smoothstep(.52, .86, eClothGrain);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.24, .16, .11) + vec3(.044, .028, .018) * eScuff, eBootMask * .92);
// Weathered dark charcoal-umber trousers with readable fabric/mud variation
float eCuffDamp = eIsZombie * smoothstep(.12, .18, vEntRestY) * (1. - smoothstep(.20, .38, vEntRestY));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.58, .53, .47) + vec3(.026, .022, .018) * eGrime, eTrouserMask * .74);
diffuseColor.rgb *= 1. - eCuffDamp * .14;
// Let the authored eyes, mouth and fabric seams fall below the old gray floor.
diffuseColor.rgb = max(diffuseColor.rgb, mix(vec3(.004, .006, .008),vec3(.008),eIsZombie));
// Tint in bind space so seams and the damp hem follow the coat during falls.
float coatY=vEntRestY+.056*(eGrime-.5);
float coat=eIsZombie*(1.-eSkin)*smoothstep(.81,.94,coatY)*(1.-smoothstep(1.47,1.57,coatY));
float rainMark=1.-smoothstep(.9,1.18,coatY);
diffuseColor.rgb*=mix(vec3(1.),uCoatTint*(.84+.46*eClothGrain-.27*rainMark),coat);
diffuseColor.rgb*=1.-eBootMask*.32-eTrouserMask*.16;`
    );
    const outTarget = isPhysical
      ? 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;'
      : 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';

    shader.fragmentShader = shader.fragmentShader.replace(
      outTarget,
      `${outTarget}
vec3 eV = normalize(vViewPosition);
vec3 eVW = normalize(cameraPosition - vEntWPos);
// The clear coat on rigid props follows their panels.
vec3 eCross = cross(dFdx(vEntWPos), dFdy(vEntWPos));
vec3 eWN = dot(eCross, eCross) > 1e-10 ? normalize(eCross) : normalize(vEntWN);
if (dot(eWN, eVW) < 0.) eWN = -eWN;
${mode==='zombie'?`
  // Use the same moving surface as the direct light. A triangle normal on
  // its own produces a second, glittering set of highlights on moving skin.
  vec3 eSurface = inverseTransformDirection(normal, viewMatrix);
  float eFold = mix(.14, .28, eBootMask) * (1. - eSkin);
  eWN = normalize(mix(eSurface, eWN, eFold));`:''}
// Cool coastal storm sky fill and warm damp-asphalt bounce.
vec3 eHemi = mix(vec3(.072, .066, .060), vec3(.142, .148, .160), eWN.y * .5 + .5);
float eShadowFacet = .78 + .42 * clamp(dot(eWN, normalize(vec3(-.38, .68, .62))) * .5 + .5, 0., 1.);
outgoingLight += eHemi * diffuseColor.rgb * 1.68 * eShadowFacet;
#if NUM_DIR_LIGHTS > 0
vec3 eL = normalize(directionalLights[0].direction);
float eWrap = saturate(dot(normal, eL) * .5 + .5);
outgoingLight += directionalLights[0].color * diffuseColor.rgb * eWrap * uEntityParams.x * .34;
float eFres = pow(1. - saturate(dot(normal, eV)), 4.0);
float eRimMask = mix(.42, 1., saturate(dot(normal, eL) * .5 + .5));
outgoingLight += uEntityRimColor * eFres * eRimMask * uEntityParams.y * .24;
if (uEntityParams.z > .01) {
 vec3 eH = normalize(eV + eL);
 float eSpec = pow(saturate(dot(normal, eH)), mix(12., 56., 1. - uEntityParams.w));
 float eBand = step(.28, eSpec) * .45 + step(.64, eSpec) * .55;
 outgoingLight += directionalLights[0].color * vec3(.84, .90, .92) * eBand * uEntityParams.z * (.25 + .75 * saturate(dot(normal, eL)));
}
#endif
// Cool sky on wet upward-facing folds and the exposed cheekbones.
float eSkyWrap=smoothstep(-.32,.88,dot(eWN,normalize(vec3(-.48,.79,.35))));
// A soft key on the face above the collar and under the brow. Rest-space masks follow the rig.
float eFace=eSkin*smoothstep(1.42,1.61,vEntRestY)*(1.-smoothstep(.10,.23,abs(vEntRestP.x)));
float eLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float eFlesh=eSkin*smoothstep(.011,.076,eLuma);
float eCavity=smoothstep(.009,.08,eLuma);
outgoingLight+=eFace*(vec3(.009,.012,.014)+diffuseColor.rgb*.31)*(.19+.81*eSkyWrap)*eCavity;
float eWetEdge=pow(1.-saturate(dot(eWN,eVW)),3.);
outgoingLight+=eIsZombie*eSkyWrap*(diffuseColor.rgb*.55+vec3(.055,.083,.107)*(.13+eWetEdge));
${mode==='zombie'?`
 #ifdef USE_MAP
 // The separate enamel and mouth materials have no skin atlas.
 // All fine detail uses the animated surface's bind coordinates. Fade
 // subpixel frequencies before they can sparkle.
 vec3 eFootprint=fwidth(vEntRestP);
 float skinMM=1000.*max(max(eFootprint.x,eFootprint.y),eFootprint.z);
 // Water wicks into the lower edges of the canvas. Keep the pale worn
 // fibres on the dry folds, and stop resolving weave beyond arm's reach.
 float garment=clamp(coat+eTrouserMask,0.,1.);
 if(garment>.001 && skinMM<16.){
  vec2 cloth=vec2(vEntRestP.x+.73*vEntRestP.z,vEntRestY+.31*vEntRestP.z);
  float wick=entNoise(cloth*vec2(46.,6.)+eGrime*1.35);
  float fray=entNoise(cloth*vec2(168.,97.)+wick);
  float dry=smoothstep(.28,.68,.50*eClothGrain+.29*wick+.21*eGrime);
  float streak=smoothstep(.56,.87,wick+.22*(fray-.5));
  float threads=sin(cloth.x*1730.+wick*5.)*sin(cloth.y*1510.);
  // Stop before two pixels per thread, including the oblique projection.
  float yarn=1.-smoothstep(.34,1.10,skinMM);
  float nap=(fray-.5)*.34*(1.-smoothstep(2.,5.,skinMM))+threads*.22*yarn;
  float fold=smoothstep(.018,.094,eLuma);
  float salt=dry*(.32+.53*fold)*(.58+.42*eSkyWrap);
  float tide=smoothstep(.21,.67,fray+.4*eGrime-.18);
  vec3 dyed=outgoingLight*(.93+.20*dry+nap-.29*streak);
  dyed+=vec3(.019,.023,.024)*salt*(.49+1.38*tide);
  dyed+=vec3(.009,.013,.016)*eWetEdge*(.14+streak);
  // Dyed wool on the open overshirt. Warp the threads over the scanned
  // folds in bind space. Resolve the two scales separately at distance.
  vec2 weave=(vEntRestP.xy+vEntRestP.z*vec2(.41,.13))*vec2(9.,8.2);
  weave+=vec2(eGrime,eClothGrain)*.23;
  vec2 sett=abs(fract(weave)-.5);
  float tintLine=(1.-smoothstep(.09,.16,min(sett.x,sett.y)));
  float twill=(1.-smoothstep(.006,.037,min(abs(sett.x-.26),abs(sett.y-.26))))*(1.-smoothstep(2.,6.,skinMM));
  float checkFade=uWitness*coat*smoothstep(.029,.088,eLuma)*(1.-smoothstep(7.,15.,skinMM));
  vec3 thread=mix(vec3(.68,.47,.38),vec3(.34,.30,.31),tintLine);
  thread+=vec3(.24,.19,.11)*twill;
  dyed*=mix(vec3(1.),thread,checkFade);
  // The soaked collar wicks down the placket. Leave the back and the
  // enamel pass untouched, even with an extreme upper-body twist.
  vec2 bib=vec2(vEntRestP.x-.038,1.55-vEntRestY);
  float run=bib.x+.036*sin(11.*bib.y)+.047*(wick-.5);
  float blotch=length(vec2(run*8.,(bib.y-.067)*5.6));
  float soak=1.-smoothstep(.62,1.18,blotch+.82*(fray-.5)+.6*(eGrime-.5));
  float drips=(1.-smoothstep(.003,.020+.018*fray,abs(run)))*(1.-smoothstep(.19,.47,bib.y));
  float front=coat*smoothstep(-.017,.05,vEntRestP.z);
  float stain=front*max(soak,drips*(.55+.4*wick));
  dyed*=mix(vec3(1.),vec3(.59,.165,.126)*(.56+.59*dry),stain);
  dyed+=vec3(.045,.007,.003)*stain*eSkyWrap;
  outgoingLight=mix(outgoingLight,dyed,garment*(1.-smoothstep(7.,16.,skinMM)));
 }
 float eNearFlesh=eFlesh*(1.-smoothstep(3.,13.,skinMM));
 if(eNearFlesh>.001){
  vec2 tissue=vec2(vEntRestP.x+.69*vEntRestP.z,vEntRestP.y-.39*vEntRestP.z);
  float flush=entNoise(tissue*53.+eClothGrain*1.6);
  float capillary=entNoise(tissue*147.+vec2(flush,eGrime)*1.46);
  float pore=entNoise(tissue*478.+capillary*.7);
  float fine=1.-smoothstep(.66,2.75,skinMM);
  float shaded=1.-smoothstep(.22,.83,eSkyWrap);
  float bruise=smoothstep(.44,.88,.68*flush+.32*eClothGrain+.12*shaded);
  float veins=1.-smoothstep(.018,.12+.03*skinMM,abs(capillary-.50));
  vec3 tint=mix(vec3(1.05,.985,.91),vec3(.68,.47,.58),bruise);
  tint*=1.-(.18+.32*bruise)*veins*fine;
  tint*=1.+(pore-.5)*.55*fine+(capillary-.5)*.25;
  // Broad pigmented return under a neutral film. A wet temple catches
  // the sky, while the cheek turns through a warmer band into shadow.
  // Keep the lobe on the posed normal and break up the film in rest space.
  float ndv=clamp(dot(eWN,eVW),0.,1.);
  vec3 specDir=reflect(-eVW,eWN);
  float shine=smoothstep(.23,.76,.54*flush+.28*pore+.18*capillary);
  float key=saturate(dot(specDir,vec3(-.518,.738,.432)));
  float slick=smoothstep(.27,.57,specDir.y)*(1.-smoothstep(.57,.88,specDir.y));
  float highlight=pow(key,18.)*(.56+1.31*shine)+.53*slick;
  float fres=.12+.38*(1.-ndv)*(1.-ndv);
  float tissueDepth=smoothstep(.19,.62,eSkyWrap)*(1.-smoothstep(.62,.96,eSkyWrap));
  vec3 scattered=vec3(1.,.835,.77)*(.67+.39*eSkyWrap);
  vec3 turn=mix(vec3(.72,.782,.79),vec3(1.12,1.085,1.02),smoothstep(.21,.87,eSkyWrap));
  tint*=turn*mix(vec3(1.),scattered,tissueDepth*.38);
  outgoingLight*=mix(vec3(1.),tint,eNearFlesh);
  vec3 thinLight=vec3(.049,.021,.012)*tissueDepth*(.23+.77*flush);
  vec3 clear=vec3(.54,.675,.76)*fres*highlight*(.19+.68*shine);
  outgoingLight+=eNearFlesh*(clear+thinLight);
 }
 #endif
 #ifdef USE_MAP
 // Measured on the witness's tilted bind pose, in millimetres. Keep the
 // pale cornea within the lids and project daylight only onto the wet arc.
 if(uWitness>.5 && eFace>.1 && skinMM<7.){
  vec3 eyeMM=vEntRestP*1000.-vec3(46.95,1751.35,90.8);
  // The jaw is less tilted than the eyes. Follow its crease on the front
  // of the face, keeping the return off the neck and the back of the head.
  vec2 mouth=vec2(dot(eyeMM.xy,vec2(.961,-.342))+5.6,dot(eyeMM.xy,vec2(.342,.961))+59.);
  float strain=abs(mouth.x);
  float oralFade=smoothstep(-15.,7.,eyeMM.z)*(1.-smoothstep(3.,7.,skinMM));
  float cracked=entNoise(mouth*vec2(.43,.17));
  float opening=length(mouth*vec2(.031,.109))+.22*(cracked-.5);
  // Asymmetric fever flush breaking down from the temple into the
  // cheek. Sample across the moving face, never in screen coordinates.
  vec2 temple=vec2(eyeMM.x+28.,eyeMM.y+5.);
  float mark=length(temple*vec2(.026,.019));
  float mottled=entNoise(eyeMM.xy*.124+eGrime);
  float fever=(1.-smoothstep(.59,1.18,mark+.62*(mottled-.5)))*oralFade;
  float streak=1.-smoothstep(1.2,4.+skinMM,abs(mouth.x-14.+.22*mouth.y+2.*cracked));
  float track=streak*smoothstep(-41.,-18.,mouth.y)*(1.-smoothstep(-7.,.5,mouth.y))*oralFade;
  outgoingLight*=mix(vec3(1.),vec3(.83,.42,.38),fever);
  outgoingLight*=mix(vec3(1.),vec3(.56,.18,.12),track*(.51+.45*cracked));
  float margin=1.-smoothstep(.65,1.47,opening);
  float fold=strain+.65*mouth.y+2.*cracked-30.;
  float crease=(1.-smoothstep(.3,2.6+skinMM,abs(fold)))*smoothstep(-4.,6.,mouth.y)*(1.-smoothstep(21.,29.,mouth.y));
  outgoingLight*=mix(vec3(1.),vec3(.65,.32,.33)*(.63+.48*cracked),margin*oralFade);
  outgoingLight*=1.-.56*crease*oralFade;
  float along=dot(eyeMM.xy,vec2(.858,-.514));
  float side=sign(along);
  vec2 lid=vec2(along-side*23.26,dot(eyeMM.xy,vec2(.514,.858)));
  lid.y+=.012*lid.x*lid.x;
  float rim=length(lid*vec2(.101,.20));
  float depth=1.-smoothstep(4.,10.,abs(eyeMM.z+2.3*side));
  float coverage=(1.-smoothstep(.69,1.14,rim))*depth*(1.-smoothstep(3.,7.,skinMM));
  vec2 iris=lid-vec2(.41*side,-.48);
  float radius=length(iris);
  float limbus=smoothstep(3.,4.15,radius)*(1.-smoothstep(4.15,5.4,radius));
  float pupil=1.-smoothstep(1.05,2.45,radius);
  vec3 pearl=mix(vec3(.088,.102,.094),vec3(.053,.074,.076),1.-smoothstep(3.7,5.,radius));
  pearl*=1.-.50*limbus-.79*pupil;
  pearl*=.46+.54*smoothstep(-4.,1.,lid.y);
  vec2 glint=iris-vec2(-1.15,1.55);
  pearl+=vec3(.27,.31,.34)*(1.-smoothstep(.23,1.55,length(glint)));
  outgoingLight=mix(outgoingLight,pearl*(.53+eSkyWrap*.74),coverage);
 }
 #endif
 // Thin areas carry a subdued warm return from behind the moving plane.
 // Retain the eye sockets and mouth by gating it with the scanned pigment.
 float eBack=smoothstep(-.25,.68,dot(eWN,vec3(.46,-.19,-.86)));
 float eVeil=eFlesh*(.69+.38*eClothGrain);
 outgoingLight+=eVeil*eBack*vec3(.041,.016,.012)*(.51+.49*eWetEdge);
 float underLight=(1.-smoothstep(.019,.20,dot(outgoingLight,vec3(.2126,.7152,.0722))))*eVeil;
 outgoingLight+=underLight*(.45*diffuseColor.rgb+vec3(.019,.026,.035))*(1.-.72*eFace);
 // A softer, cooler sky strip follows the same posed normals as the key.
 vec3 eReflection=reflect(-eVW,eWN);
 float eGlint=1.-smoothstep(.025,.44,abs(eReflection.y-.36));
 float eRain=mix(.44,.93,eScuff)*coat+.39*eVeil+.91*eBootMask;
 outgoingLight+=vec3(.053,.074,.098)*eGlint*eRain*(.18+.82*eWetEdge);
`:''}
// R63 directional streetlamp key + warm amber grazing rim: crisp lit-vs-shadow
// split across faceted trousers & worn leather boots.
{
 vec3 lampD = vec3(0.), lampS = vec3(0.), lampR = vec3(0.);
 for (int li = 0; li < 12; li++) {
  if (li >= uLampCount) break;
  vec3 lp = uLampPosRad[li].xyz; float lr = uLampPosRad[li].w;
  vec3 ld = lp - vEntWPos;
  float d2 = dot(ld.xz, ld.xz) * .52 + 10.; float d = sqrt(d2);
  float dr = saturate(1. - pow(d / lr, 4.)); float atten = dr * dr / (d2 + 1.);
  if (atten < .0004) continue;
  vec3 ldir = mix(ld / max(d, .001), normalize(ld + vec3(0., .0001, 0.)), uStreetlampResponse);
  float ndlRaw = dot(eWN, ldir);
  // Broad bounce off wet paving reaches the underside of bare arms.
 // Spread the return over the elbow bend instead of clipping at N.L=0.
 float eSoft=eFlesh*(1.-.61*eFace);
 float ndl = pow(saturate(ndlRaw * (.84-.34*eSoft) + .16+.25*eSoft), 1.18);
  lampD += uLampColorInt[li] * atten * ndl * mix(3.9, 4.9, uStreetlampResponse);
  vec3 lh = normalize(eVW + ldir);
  float bootGloss = mix(22., 52., eBootMask);
  float lsp = pow(saturate(dot(eWN, lh)), bootGloss) * mix(1., 1.65, eBootMask);
  lampS += uLampColorInt[li] * min(atten * lsp, 1.25);
  float rimMask = smoothstep(-.08, .55, ndlRaw);
  float lRim = pow(1. - saturate(dot(eWN, eVW)), mix(2.5, 2.75, uStreetlampResponse)) * rimMask;
  lampR += uLampColorInt[li] * atten * lRim;
 }
 vec3 warmDiff = lampD * diffuseColor.rgb * 1.24;
 ${mode==='zombie'?`
 // Roll off the sodium lamp on pale skin. Let the pore and cloth detail
 // modulate the return instead of making the entire shoulder glow.
 warmDiff*=mix(vec3(.90,.93,.95),vec3(.37,.53,.75),eFlesh);
 warmDiff*=.89+.19*eClothGrain;
 `:''}
 float wdMax = max(max(warmDiff.r, warmDiff.g), warmDiff.b);
 outgoingLight += warmDiff / (1. + wdMax * .42);
 vec3 warmRim = lampR * vec3(1.0, .58, .18) * 1.38 + lampS * vec3(1.0, .72, .38) * mix(.16, .24, eBootMask);
 warmRim *= 1. - eIsZombie * (.43 + .26 * eSkin);
 warmRim *= mix(1.,.32+.68*eCavity,eIsZombie);
 float wrMax = max(max(warmRim.r, warmRim.g), warmRim.b);
 outgoingLight += (warmRim / (1. + wrMax * .80)) * mix(.64, .60, uStreetlampResponse);
}
${mode==='zombie'?`
// The two rows sit at an angle in the witness bind pose. Account for the
// lip shadow after both the streetlamp and daylight terms have contributed.
if(uOralPart>.5){
 vec3 jaw=vEntRestP*1000.-vec3(46.95,1751.35,0.);
 float across=dot(jaw.xy,vec2(.961,-.342));
 float height=dot(jaw.xy,vec2(.342,.961));
 float side=1.-smoothstep(4.,26.,abs(across+5.6));
 if(uOralPart>1.5){
  float pitch=(across+30.95)/5.57;
  float tooth=floor(pitch+.5);
  float local=abs(pitch-tooth);
  float shadow=1.-smoothstep(1.8,6.8,abs(height+59.));
  float stain=entNoise(vec2(tooth*3.16,step(-59.,height)*5.+.73));
  float rim=1.-smoothstep(.23,.54,local);
  float mineral=entNoise(vec2(across*.65,height*.37));
  vec3 ivory=mix(vec3(.19,.094,.051),vec3(.69,.62,.47),smoothstep(.22,.69,.51*stain+.33*mineral+.16*rim));
  float shade=(.30+.70*shadow)*(.23+.77*side)*(.38+.62*rim);
  outgoingLight*=ivory*shade;
  outgoingLight+=vec3(.028,.032,.035)*rim*shadow*side*eSkyWrap;
 }else{
  float border=smoothstep(97.,114.,jaw.z);
  outgoingLight*=mix(vec3(.072,.033,.045),vec3(.39,.21,.23),border)*(.62+.38*side);
 }
}`:''}`
    );
    if(mode==='vehicle'||mode==='wreck'){
      // After rigid merging the built-in position is relative to a whole
      // parking tile. Retain the original car-space paint height and trim.
      shader.vertexShader='attribute vec4 vehicleSurface;varying float vFinish;\n'+shader.vertexShader
        .replace('vEntRestY = position.y;','vEntRestY = vehicleSurface.y/8192.; vFinish=vehicleSurface.w;')
        .replace('vEntRestP = position;','vEntRestP = vehicleSurface.xyz/8192.;');
      shader.uniforms.uWheelTurn=this.userData.wheelTurn||{value:0};
      shader.fragmentShader='uniform float uWheelTurn;varying float vFinish;\n'+shader.fragmentShader;
      if(isPhysical){
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          float autoGlass=1.-step(.5,abs(vFinish-1.));
          float autoPaint=1.-step(.5,abs(vFinish-2.));
          float autoTire=max(1.-step(.5,abs(vFinish-3.)),step(5.5,vFinish));
          float autoBright=1.-step(.5,abs(vFinish-5.));
          roughnessFactor=mix(.63,.24,autoGlass)-.25*autoPaint+.17*autoTire-.32*autoBright;
          roughnessFactor+=.11*(eClothGrain-.5)*(1.-autoGlass);
        `).replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=.04*autoPaint+.76*autoBright;
        `);
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float pane=1.-step(.5,abs(vFinish-1.));
        vec3 ray=reflect(-eVW,eWN);
        vec2 sheet=vec2(vEntRestP.x+.37*vEntRestP.z,vEntRestY);
        float wet=entNoise(vEntRestP.xz*7.+vEntRestP.y*3.);
        float runoff=entNoise(sheet*vec2(27.,3.)+wet*.35);
        float frost=entNoise(sheet*164.);
        float grime=(1.-smoothstep(.21,.92,vEntRestY+.17*runoff))*(.35+.65*wet);
        outgoingLight*=.82+.19*wet+.09*runoff;
        outgoingLight=mix(outgoingLight,vec3(.088,.057,.035)*(.55+frost),grime*.39);
        // Broad sky and a stepped street silhouette in the clear coat.
        float clouds=entNoise(ray.xz*4.+ray.y*6.);
        vec2 block=ray.xz*12.;
        float skyline=entNoise(floor(block)+smoothstep(.42,.58,fract(block))+.23);
        float haze=smoothstep(-.035,.04,ray.y-.33*skyline+.045);
        float grazing=pow(clamp(1.-abs(dot(eVW,eWN)),0.,1.),3.);
        vec3 env=mix(vec3(.008,.016,.021),vec3(.22,.29,.34)*(.31+.69*clouds),haze);
        float bead=smoothstep(.74,.93,frost)*runoff*(1.-smoothstep(.45,1.55,length(fwidth(sheet))*164.));
        if(pane>.5){
          float edge=smoothstep(.02,.115,vEntRestY-.95);
          // Deep tinted glass with a sealed perimeter, a faint cabin
          // silhouette and the arcs left by the two windshield wipers.
          float x=vEntRestP.x;
          float rise=clamp((1.14-vEntRestP.z)/.63,0.,1.);
          float front=step(.5,vEntRestP.z);
          float reveal=.836-.109*rise-abs(x);
          float trim=front*(1.-smoothstep(.004,.039,reveal))*
            smoothstep(.003,.036,reveal+.032);
          vec2 blades=vec2(x+.38,x-.37);
          vec2 rr=sqrt(blades*blades+pow(.76*rise+.07,2.));
          float wiped=front*(1.-smoothstep(.665,.699,min(rr.x,rr.y)))*smoothstep(.02,.11,rise);
          float seat=front*(1.-smoothstep(.12,.19,abs(abs(x)-.43)))*
            (1.-smoothstep(.46,.60,rise));
          vec3 cabin=vec3(.011,.022,.028)*(1.-.84*seat);
          float cloudRim=smoothstep(.36,.86,clouds+.13*runoff);
          vec3 reflected=env*(.18+.72*grazing+.24*cloudRim)*(.45+.55*edge);
          outgoingLight=outgoingLight*.053+cabin+reflected*(1.-.34*wiped);
          outgoingLight+=vec3(.086,.12,.14)*(bead+.19*smoothstep(.57,.89,runoff))*(1.-.78*wiped);
          outgoingLight*=1.-.65*trim;
          if(vEntRestP.z<-.98&&vEntRestY>.95){
            // Frit border and rear-window heater grid. Filter individual
            // traces as soon as several occupy the same screen pixel.
            float y=(vEntRestY-.95)/.56;
            float border=min(min(y,1.-y),.836-.109*y-abs(x));
            float footprint=max(.006,fwidth(y));
            float trace=abs(fract(y*12.)-.5);
            float wire=(1.-smoothstep(.015,.019+footprint*6.,trace))*
              (1.-smoothstep(.024,.07,footprint));
            float headrest=(1.-smoothstep(.135,.19,abs(abs(x)-.404)))*
              (1.-smoothstep(.31,.4,y));
            outgoingLight*=.93-.56*headrest;
            outgoingLight=mix(outgoingLight,vec3(.062,.038,.022),wire*.51);
            outgoingLight*=.24+.76*smoothstep(.018,.062+footprint,border);
          }
        }else if(abs(vFinish-2.)<.5){
          float lacquer=(.14+.51*grazing)*(1.-grime)*(.67+.48*wet);
          outgoingLight+=env*lacquer+vec3(.027,.033,.036)*bead;
          outgoingLight=mix(outgoingLight,vec3(.11,.064,.034),grime*smoothstep(.64,.88,runoff)*.52);
        }
        // Diffuse black rubber on the bumper and arch lips. Keep the
        // clear-coat glint off the unpainted trim in low sun.
        if(vFinish<.5 && max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))<.026)
          outgoingLight/=1.+outgoingLight*11.;
        if(abs(vFinish-3.)<.5 || vFinish>5.5){
          // Local metres survive both the parked tile merge and truck motion.
          float radius=vFinish>5.5?.402:.36;
          vec2 hub=vEntRestP.yz-vec2(radius,vEntRestP.z<0.?-1.46:1.47);
          float d=length(hub),ax=abs(vEntRestP.x)-.823;
          float footprint=max(.0008,length(fwidth(hub)));
          float nearWheel=1.-smoothstep(.012,.044,footprint);
          float ring=1.-smoothstep(.003,.007+footprint,abs(d-.214));
          float lip=1.-smoothstep(.002,.004+footprint,abs(d-.237));
          float angle=atan(hub.x,hub.y+.00001)+uWheelTurn;
          float hole=length(vec2((d-.157)*.77,sin(angle*6.)*.08));
          float vent=(1.-smoothstep(.014,.018+footprint,hole))*nearWheel;
          float bolt=length(vec2(d-.068,sin(angle*2.5)*.025));
          float nuts=(1.-smoothstep(.008,.011+footprint,bolt))*nearWheel;
          float boss=1.-smoothstep(.034,.039+footprint,d);
          float sidewall=smoothstep(.090,.112,ax);
          float tread=1.-smoothstep(.002,.006+footprint,abs(abs(ax)-.046));
          float blocks=smoothstep(.51,.84,cos(56.*angle+100.*abs(ax)));
          vec3 rubber=outgoingLight*(.47+.15*wet)+env*(.064+.13*grazing);
          rubber*=1.-.68*nearWheel*max(tread,blocks*.59)*(1.-sidewall);
          rubber+=vec3(.035,.029,.023)*lip*sidewall*nearWheel;
          vec3 alloy=(vec3(.076,.078,.072)+.96*env+.043*eClothGrain)*
            (.52+.48*smoothstep(-.22,.123,hub.x));
          alloy*=1.-.91*vent-.67*nuts-.47*boss;
          alloy+=vec3(.137,.132,.109)*nearWheel*(ring+.65*nuts+.33*boss);
          alloy*=.48+.32*wet+.16*runoff;
          outgoingLight=mix(rubber,alloy,sidewall*(1.-smoothstep(.219,.226,d)));
        }
        if(abs(vFinish-4.)<.5&&vEntRestP.z<0.){
          vec2 ribs=vEntRestP.xy*vec2(110.,42.);
          vec2 fade=1.-smoothstep(.27,.89,fwidth(ribs));
          vec2 prism=cos(ribs*6.28318)*fade;
          float sheen=.54+.16*prism.x+.14*prism.y;
          outgoingLight=outgoingLight*sheen+vec3(.098,.004,.001)*sheen
            +env*(.06+.34*grazing)+.064*bead;
        }else if(abs(vFinish-4.)<.5){
          float lens=.5+.5*sin(322.*vEntRestP.x);
          float filament=pow(max(0.,cos(19.64*vEntRestP.x)),6.);
          float glassY=fract((vEntRestY+.025)*7.14);
          float reflector=.49+.51*sin(42.*vEntRestY+3.8*filament);
          outgoingLight*=.37+.22*lens+.32*reflector;
          outgoingLight+=vec3(.59,.417,.208)*filament*(.14+.86*reflector);
          outgoingLight+=vec3(.13,.145,.154)*smoothstep(.78,1.,glassY);
        }
        #include <opaque_fragment>`);
    }
  };

  const suffix = isPhysical ? '-stylized-entity-std-v6' : '-stylized-entity-lambert-v6';
  material.customProgramCacheKey = () => previousKey() + suffix + (mode==='zombie'?'-skin-soft-key-pigment-eye-cloth':mode==='vehicle'||mode==='wreck'?'-fleet':'');
  material.needsUpdate = true;
  return material;
}

// Cheap local-space occlusion baked into the shared primitive geometries.
// It darkens lower faces and undersides without another texture or draw.
export function bakeLocalAO(geometry) {
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  if (!position || !normal) return geometry;
  const ao = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), ny = normal.getY(i);
    let value = .82 + .18 * Math.min(1, Math.max(0, y + .5));
    value *= 1 - .14 * Math.max(0, -ny);
    value *= 1 + .05 * Math.max(0, ny);
    ao[i] = Math.min(1, Math.max(.58, value));
  }
  geometry.setAttribute('artAO', new T.BufferAttribute(ao, 1));
  return geometry;
}

// Provide valid AO and UV attributes on custom foliage shapes so fronds/tufts
// darken near the root crown and highlight smoothly toward outer tips.
export function bakeFoliageAO(geometry) {
  const position = geometry.attributes.position;
  if (!position) return geometry;
  const count = position.count;
  const ao = new Float32Array(count);
  let maxY = .5, maxR = .5;
  for (let i = 0; i < count; i++) {
    maxY = Math.max(maxY, position.getY(i));
    maxR = Math.max(maxR, Math.hypot(position.getX(i), position.getZ(i)));
  }
  for (let i = 0; i < count; i++) {
    const h = Math.min(1, Math.max(0, position.getY(i) / maxY));
    const r = Math.min(1, Math.hypot(position.getX(i), position.getZ(i)) / maxR);
    ao[i] = Math.min(1, .38 + .48 * h + .14 * r);
  }
  geometry.setAttribute('artAO', new T.BufferAttribute(ao, 1));
  if (!geometry.attributes.uv) {
    const uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uv[i * 2] = position.getX(i) * .5 + .5;
      uv[i * 2 + 1] = Math.min(1, Math.max(0, position.getY(i) / maxY));
    }
    geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  }
  return geometry;
}
