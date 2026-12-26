import {streetGlazing} from './street-glazing.js';
import {streetMasonry} from './street-facades.js';
import {roomLight,roomLightGLSL} from './room-light.js';
import * as T from '../vendor/three.module.js';
import {SPRAY_RANGE,pineProfile} from './coastal-canopy.js';
import {DETAIL_PARS,attachDetailUniforms,artDetailDebug,toonLambertChunk} from './detail-materials.js';
import {storm,stormLight} from './storm-sky.js';
import {attachPbrUniforms,pbrTextures,plankScan,pineScan,duffScan,pathScan} from './pbr-textures.js';
import {planarReflUniforms} from './planar-reflection.js';
import {CITY_GROUND} from './data.js';
import {wetSurfaceResponse} from './lighting-tuning.js';

// Printed three-band Lambert key light, one-tap dominant-axis surface detail,
// semantic architectural crevice AO, wet coastal asphalt sheen and stepped specular.
// All modular surfaces stay in the existing instanced Lambert draws; no material split.
const noise=`
float artHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float artNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(artHash(i),artHash(i+vec2(1,0)),f.x),mix(artHash(i+vec2(0,1)),artHash(i+vec2(1,1)),f.x),f.y);}
float artField(vec2 p){return artNoise(p)*.62+artNoise(p*2.03+9.1)*.26+artNoise(p*4.11-5.7)*.12;}
`;
const rgb=hex=>'vec3('+new T.Color(hex).toArray().map(v=>v.toFixed(5)).join(',')+')';

export function installCoastalFog(){
 if(T.ShaderChunk.fog_vertex.includes('vFogWorld'))return;
 T.ShaderChunk.fog_pars_vertex=`#ifdef USE_FOG
 varying float vFogDepth;
 varying vec3 vFogWorld;
#endif`;
 T.ShaderChunk.fog_vertex=`#ifdef USE_FOG
 vFogDepth = - mvPosition.z;
 #ifdef USE_INSTANCING
  vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
 #else
  vFogWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
 #endif
#endif`;
 T.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG
 uniform vec3 fogColor;
 varying float vFogDepth;
 varying vec3 vFogWorld;
 #ifdef FOG_EXP2
  uniform float fogDensity;
 #else
  uniform float fogNear;
  uniform float fogFar;
 #endif
#endif`;
 T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
 vec3 fdv = vFogWorld - cameraPosition;
 float fdist = length(fdv);
 vec3 fdir = fdv / max(fdist, 1e-4);
 #ifdef FOG_EXP2
  float baseAmt = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
 #else
  float baseAmt = smoothstep(fogNear, fogFar, vFogDepth);
 #endif
 float hb = 0.044;
 float ha = 0.0102;
 float dy = fdv.y;
 float hterm = abs(dy) > 0.05 ? (1.0 - exp(-hb * dy)) / (hb * dy) : 1.0;
 float hfog = ha * exp(-hb * max(cameraPosition.y, 0.0)) * min(fdist, 550.0) * hterm;
 float fogAmt = clamp(max(baseAmt, (1.0 - exp(-hfog)) * 0.77), 0.0, 1.0);
 vec3 sunDir = vec3(-0.5999, 0.7042, 0.3756);
 float sunAmt = max(dot(fdir, sunDir), 0.0);
 // A cooler marine layer settles between the banks while high ridges
 // keep the storm color. Leave the near field clear.
 // Break the low fog along the coast without adding a transparent layer.
 float bank=sin(dot(vFogWorld.xz,vec2(.037,.024)))+sin(dot(vFogWorld.xz,vec2(.015,-.051)));
 float lowMist=(1.-smoothstep(10.,36.,vFogWorld.y-3.5*bank))*smoothstep(13.,87.,fdist);
 float offshore=smoothstep(340.,1500.,fdist);
 vec3 fc = mix(fogColor,vec3(.47,.552,.587),lowMist*.74);
 fc=mix(fc,vec3(.49,.59,.67),offshore*.72);
 fc+=vec3(.012,.016,.018)*bank*offshore;
 fogAmt=mix(fogAmt,1.,(.17+.041*bank)*lowMist);
 fc = mix(fc, fogColor * vec3(0.76, 0.72, 0.70), smoothstep(0.02, 0.28, max(fdir.y, 0.0)) * 0.55);
 fc += vec3(0.11, 0.068, 0.036) * pow(sunAmt, 4.0) * 0.80;
 // Humid air between successive stands catches a low, broad break in
 // the cloud deck. Keep the near weapon, signs and interiors clear.
 float shelf=(1.-smoothstep(.035,.255,abs(fdir.y)))*lowMist;
 fc+=vec3(.22,.132,.056)*shelf;
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, fogAmt);
#endif`;
}

// R41 analytic streetlamp lighting: static lamps packed into shared uniform
// arrays, nearest-12 re-sorted as the camera moves. Diffuse pools use the
// windowed inverse-square falloff from Moving Frostbite to PBR; the wet
// specular streak only appears where the road/puddle wetness masks say the
// surface is rain-slick. Replaces the additive decal pools, which physically
// cannot produce a wet reflection streak.
export const lampUniforms={
 posRad:{value:Array.from({length:12},()=>new T.Vector4(0,-999,0,1))},
 colorInt:{value:Array.from({length:12},()=>new T.Vector3(0,0,0))},
 count:{value:0},
};
// R63 ground-shader per-foot analytic grounding & lifted-boot projected shadow:
// nearest-4 live actors (up to 8 individual boots) packed with sole center,
// floor height, actual sole lift above floor, and boot forward axis so planted
// soles seal tightly while raised boots keep wet asphalt & daylight visible
// underneath with a softer offset projected shadow.
export const contactCasterUniforms={
 casters:{value:Array.from({length:8},()=>new T.Vector4(0,-999,0,0))},
 count:{value:0},
 footPos:{value:Array.from({length:8},()=>new T.Vector4(0,-999,0,0))},
 footDir:{value:Array.from({length:8},()=>new T.Vector4(0,1,.18,.085))},
 footCount:{value:0},
};
const footContactGLSL=`
vec2 evalFootGrounding(vec3 wPos,vec2 lightOffDir,float puddleMask){
 float groundAO=1.;
 float reflAO=1.;
 for(int fi=0;fi<8;fi++){
  if(fi>=uFootCount)break;
  vec4 fp=uFootPos[fi];
  if(abs(wPos.y-fp.y)>1.25)continue;
  vec4 fd=uFootDir[fi];
  vec2 fwd=fd.xy;
  vec2 right=vec2(-fwd.y,fwd.x);
  float lift=max(fp.w,0.);
  vec2 d=wPos.xz-fp.xz;
  if(dot(d,d)>2.25)continue;
  vec2 local=vec2(dot(d,fwd)/max(fd.z,.08),dot(d,right)/max(fd.w,.05));
  float r2=dot(local,local);
  float planted=1.-smoothstep(.010,.072,lift);
  float soleCore=exp(-r2*1.38)*.67*planted;
  float soleRim=exp(-r2*.30)*.22*planted;
  float cOcc=clamp(soleCore+soleRim,0.,.83);
  float lifted=smoothstep(.016,.062,lift)*(1.-smoothstep(.34,.70,lift));
  vec2 pd=wPos.xz-(fp.xz+lightOffDir*(lift*.30));
  float spread=1.+lift*2.3;
  vec2 pLocal=vec2(dot(pd,fwd)/(max(fd.z,.08)*spread),dot(pd,right)/(max(fd.w,.05)*spread*1.15));
  float pr2=dot(pLocal,pLocal);
  float projOcc=exp(-pr2*.76)*.34*lifted;
  float puddleRim=exp(-r2*.24)*.32*planted*puddleMask;
  float totalOcc=clamp(max(cOcc,projOcc),0.,.95);
  groundAO*=1.-totalOcc;
  reflAO*=1.-clamp(max(cOcc*.99,max(projOcc*.70,puddleRim)),0.,.98);
 }
 // Slots 0..3 carry faint canopy AO for the 4 nearest per-foot actors (cc.w<=.2);
 // slots 4..7 carry full soft foot-zone grounding (cc.w>.5) for crowd ranks 5..8
 // so visual support degrades gracefully in crowds instead of disappearing.
 for(int ci=0;ci<8;ci++){
  if(ci>=uContactCount)break;
  vec4 cc=uContactCasters[ci];
  if(abs(wPos.y-cc.y)>1.35)continue;
  vec2 cd=wPos.xz-cc.xz;
  float cr2=dot(cd,cd);
  if(cc.w<.35){
   groundAO*=1.-exp(-cr2/.85)*cc.w;
  }else{
   float crowdOcc=clamp(exp(-cr2/.22)*.46+exp(-cr2/1.15)*.18,0.,.64)*cc.w;
   groundAO*=1.-crowdOcc;
   reflAO*=1.-crowdOcc*.88;
  }
 }
 return vec2(groundAO,reflAO);
}
`;
export function updateContactCasters(enemies,camPos){
 if(!enemies||!enemies.length||!camPos){contactCasterUniforms.count.value=0;contactCasterUniforms.footCount.value=0;return;}
 const near=[];
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i];
  if(!e||!e.alive||!e.root?.visible)continue;
  const p=e.root.position;
  const dx=p.x-camPos.x,dz=p.z-camPos.z,d2=dx*dx+dz*dz;
  if(d2<3600)near.push({e,x:p.x,y:p.y,z:p.z,d2});
 }
 near.sort((a,b)=>a.d2-b.d2);
 const n=Math.min(near.length,8);
 const footActors=Math.min(near.length,4);
 let fi=0;
 for(let i=0;i<8;i++){
  const u=contactCasterUniforms.casters.value[i];
  if(i<n){u.set(near[i].x,near[i].y,near[i].z,i<footActors?.19:.85);}
  else{u.set(0,-999,0,0);}
 }
 for(let i=0;i<footActors;i++){
  const e=near[i].e,fs=e.footState;
  if(fs){
   for(const f of [fs.left,fs.right]){
    if(fi>=8)break;
    contactCasterUniforms.footPos.value[fi].set(f.x,f.y,f.z,f.lift);
    contactCasterUniforms.footDir.value[fi].set(f.dx,f.dz,.215,.098);
    fi++;
   }
  }else if(fi<8){
   const sy=Math.sin(e.root.rotation.y||0),cy=Math.cos(e.root.rotation.y||0);
   contactCasterUniforms.footPos.value[fi].set(near[i].x,near[i].y,near[i].z,0);
   contactCasterUniforms.footDir.value[fi].set(sy,cy,.22,.15);
   fi++;
  }
 }
 for(let i=fi;i<8;i++){
  contactCasterUniforms.footPos.value[i].set(0,-999,0,0);
  contactCasterUniforms.footDir.value[i].set(0,1,.215,.098);
 }
 contactCasterUniforms.count.value=n;
 contactCasterUniforms.footCount.value=fi;
}
import {canopyUV} from './forest-light.js';

export function paintTerrain(shader,segments,roadPaint,roadBounds,groundAtlas){
 const physical=shader.fragmentShader.includes('roughnessmap_fragment');
 shader.vertexShader='attribute vec2 roadCell;varying vec2 vRoadCell;attribute float artSlope;attribute float artLitter;varying float vLitter;varying float vSlope;varying vec3 vGround;varying vec3 vGroundWorld;varying vec3 vGroundNormal;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadCell=roadCell;vGround=position;vSlope=artSlope;vLitter=artLitter;vGroundWorld=(modelMatrix*vec4(position,1.)).xyz;vGroundNormal=normalize(mat3(modelMatrix)*normal);');
 shader.uniforms.uReflTime=planarReflUniforms.uReflTime;
 shader.uniforms.artRoadSegments={value:segments};
 shader.uniforms.artRoadPaint={value:roadPaint};
 shader.uniforms.artRoadCount={value:segments.length};
 shader.uniforms.uLampPosRad=lampUniforms.posRad;
 shader.uniforms.uLampColorInt=lampUniforms.colorInt;
 shader.uniforms.uLampCount=lampUniforms.count;
 shader.uniforms.uContactCasters=contactCasterUniforms.casters;
 shader.uniforms.uContactCount=contactCasterUniforms.count;
 shader.uniforms.uFootPos=contactCasterUniforms.footPos;
 shader.uniforms.uFootDir=contactCasterUniforms.footDir;
 shader.uniforms.uFootCount=contactCasterUniforms.footCount;
 shader.uniforms.uTreeCover={value:groundAtlas.forest};
 shader.uniforms.uGroundAlbedo={value:groundAtlas.albedo};
 shader.uniforms.uGroundNormal={value:groundAtlas.normal};
 shader.uniforms.uLaneAlbedo=pbrTextures.asphalt.diff;
 shader.uniforms.uLaneNormal=pbrTextures.asphalt.nor;
 Object.assign(shader.uniforms,{
  ...storm,
  uDuffColour:duffScan.colour,uDuffNormal:duffScan.normal,uDuffReady:duffScan.ready,
  uTrackColour:pathScan.colour,uTrackNormal:pathScan.normal,uTrackReady:pathScan.ready
 });
 attachDetailUniforms(shader);
 shader.fragmentShader=`uniform vec4 uLampPosRad[12];uniform vec3 uLampColorInt[12];uniform int uLampCount;
uniform vec4 uContactCasters[8];uniform int uContactCount;
uniform vec4 uFootPos[8];uniform vec4 uFootDir[8];uniform int uFootCount;
varying vec2 vRoadCell;varying float vLitter;varying float vSlope;varying vec3 vGround;varying vec3 vGroundWorld;varying vec3 vGroundNormal;
 uniform float uReflTime;
 uniform vec4 artRoadSegments[${segments.length}];
 uniform vec4 artRoadPaint[${segments.length}];
 ${stormLight}
 uniform sampler2D uTreeCover;
 uniform sampler2D uDuffColour,uDuffNormal,uTrackColour,uTrackNormal;
 uniform bool uDuffReady,uTrackReady;
 uniform int artRoadCount;uniform sampler2D uGroundAlbedo,uGroundNormal,uLaneAlbedo,uLaneNormal;\n`+DETAIL_PARS+noise+wetRippleGLSL+footContactGLSL+shader.fragmentShader;
 if(!physical)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',toonLambertChunk);
 if(physical){
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(artRough,.04,1.);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  metalnessFactor=0.;
  `);
 }
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 artWorldNormal=normalize(vGroundNormal);
 float artRoad=0.;
 vec2 land=vGround.xz;float field=artField(land*.022),tuft=artNoise(land*.37),heather=artField(land*.065+3.7);
 vec3 soil=mix(${rgb(0x354838)},${rgb(0x4c5d43)},smoothstep(.20,.78,field));
 soil=mix(soil,${rgb(0x5d6448)},smoothstep(.52,.86,heather)*.62);
 // Dry meadow patches: large-scale olive-gold hue variation is what makes
 // grassland read as painterly meadow instead of uniform carpet at distance.
 float dry=smoothstep(.50,.82,artField(land*.013+8.4));
 soil=mix(soil,${rgb(0x6d6a3c)},dry*.38);
 soil=mix(soil,${rgb(0x42583f)},smoothstep(.55,.85,artField(land*.017+2.9))*.30);
 soil*=.92+tuft*.14;
 float meadowFoot=max(length(dFdx(land)),length(dFdy(land)));
 soil*=mix(.94+artNoise(land*.63)*.10,.99,smoothstep(.32,1.3,meadowFoot));
 soil*=1.+(artNoise(vec2(land.x*2.6,land.y*.36))-.5)*.10*(1.-smoothstep(.09,.44,meadowFoot));
 // R50/R60 splat feathering: widen slope band + stronger noise warp and add a
 // large-scale muted olive-ochre meadow tint to break up two-tone camo blobs.
 float meadowOchre=smoothstep(.38,.78,artField(land*.024+11.3));
 soil=mix(soil,${rgb(0x635b3a)},meadowOchre*.26);
 float laneMetres=0.,laneEnd=0.;
 float artAsphalt=0.,roadVerge=0.,roadNear=0.,rd=9999.,rw=0.;vec3 rc=vec3(0.);
 if(vRoadCell.y>.5&&vGround.x<110.&&${roadBounds}){
  float bestSquared=rd*rd;
  int stop=min(artRoadCount,int(vRoadCell.y+.5));
  for(int i=int(vRoadCell.x+.5);i<stop;i++){
   vec4 segment=artRoadSegments[i];vec2 a=segment.xy,ab=segment.zw-a;
   float t=clamp(dot(land-a,ab)/dot(ab,ab),0.,1.);
   vec2 delta=land-a-ab*t;
   float d2=dot(delta,delta);
   if(d2<bestSquared){
    bestSquared=d2;vec4 paint=artRoadPaint[i];rw=paint.w;rc=paint.rgb;
    float span=length(ab);
    laneMetres=t*span;
    laneEnd=min(t,1.-t)*span;
   }
  }
  rd=sqrt(bestSquared);
  float edge=(artNoise(land*1.7)-.5)*.28+(artField(land*.32)-.5)*.45;
  artRoad=1.-smoothstep(rw-.08,rw+.16,rd+edge*.32);
  artAsphalt=artRoad;
  roadVerge=(1.-smoothstep(rw-.06,rw+1.75,rd+edge*1.35))*(1.-artRoad);
  roadNear=1.-smoothstep(rw+.5,rw+6.5,rd);
 }
 float seamWarp=(artField(land*.06+5.3)-.5)*.16+(artNoise(land*.41)-.5)*.07;
 float microW=(artNoise(land*1.45)-.5)*.18;
 float exposed=smoothstep(.045,.34,vSlope+(field-.5)*.13+seamWarp+microW)*(1.-roadNear*.82);
 // R46 band-limiting: when the strata phase changes faster than ~1 cycle per
 // pixel the sine aliases into herringbone moire on steep cuts. Attenuate the
 // amplitude toward zero as fwidth(phase) approaches Nyquist instead — the
 // bands dissolve into the painterly mass rather than zebra-striping.
 float strataPhase=vGround.y*.65+artNoise(land*.045)*2.8+artNoise(land*.11+2.2)*4.2;
 float strataWidth=fwidth(strataPhase);
 float strata=sin(strataPhase)*(1.-smoothstep(1.6,4.2,strataWidth));
 vec3 rock=mix(${rgb(0x3e494f)},${rgb(0x6d777b)},artField(land*.1))*(.90+strata*.10);
 soil=mix(soil,rock,exposed);
 float shore=1.-smoothstep(2.6,7.0,vGround.y+field*1.1);
 vec3 sand=mix(${rgb(0x4d5752)},${rgb(0x7a7e72)},smoothstep(.2,3.6,vGround.y))*(.93+tuft*.12);
 soil=mix(soil,sand,shore*(1.-exposed*.5));
 float umber=smoothstep(.46,.94,artField(land*.019+4.2)+(artNoise(land*.31)-.5)*.14+(artNoise(land*1.3+2.7)-.5)*.22);
 soil=mix(soil,${rgb(0x5a4a33)},umber*.34*(1.-exposed*.35)*(1.-shore)*(1.-roadNear*.80));
 diffuseColor.rgb=mix(diffuseColor.rgb,soil,.86);
 if(artRoad>.001||roadVerge>.001){
  vec3 vergeCol=mix(${rgb(0x4a4c42)},${rgb(0x3a3b34)},artNoise(land*.62));
  diffuseColor.rgb=mix(diffuseColor.rgb,vergeCol,roadVerge*.72);
  float asphalt=artNoise(land*.16);
  float roadPatch=smoothstep(.66,.84,asphalt);
  float wheel=1.-smoothstep(.04,.13,abs(abs(rd/max(rw,.001))-.56));
  float useMark=.72+.14*artNoise(land*.5)-roadPatch*.12-wheel*.18;
  diffuseColor.rgb=mix(diffuseColor.rgb,rc*useMark,artRoad);
 }
 float artDist=length(cameraPosition-vGroundWorld);
 vec2 gRawUv=artDetailUv(vGroundWorld,artWorldNormal)*.5;
 vec2 gDx=dFdx(gRawUv)*.4375,gDy=dFdy(gRawUv)*.4375;
 vec2 gUv=clamp(fract(gRawUv),.015,.985);
 // Poly Haven Asphalt 02 spans three metres. Reuse its existing maps on
 // paved roads only. Keep both derivatives outside the material branch so
 // the shoulder boundary can't pull a random mip into the wheel paths.
 vec2 gSample=gUv*.4375+vec2(.03125)+vec2(.5,0.);
 vec2 laneUv=land/3.+vec2(field,heather)*.32;
 vec2 laneDx=dFdx(laneUv),laneDy=dFdy(laneUv);
 float paving=artAsphalt*step(2.95,rw);
 float rockLuma=.11;
 vec4 gAlbedo,gNormal;
 if(paving>.5){
  vec3 scan=textureGrad(uLaneAlbedo,laneUv,laneDx,laneDy).rgb;
  vec3 bed=textureGrad(uLaneNormal,laneUv,laneDx,laneDy).rgb;
  float valid=step(.2,bed.b);
  rockLuma=mix(.11,dot(scan,vec3(.2126,.7152,.0722)),valid);
  gNormal=vec4(mix(vec3(.5,.5,1.),bed,valid),.8);
  gAlbedo=vec4(.18,.18,.16,1.);
 }else{
  gAlbedo=textureGrad(uGroundAlbedo,gSample,gDx,gDy);
  gNormal=textureGrad(uGroundNormal,gSample,gDx,gDy);
 }
 float laneRock=clamp((rockLuma-.11)*7.5,-.65,1.15)*paving;
 float laneNear=1.-smoothstep(15.,49.,artDist);
 float atlasFade=(1.-artAsphalt*.70)*(1.-smoothstep(18.,58.,artDist));
 float grassAtlasMask=(1.-artAsphalt)*(1.-roadVerge*.78)*(1.-exposed*.70)*(1.-shore*.70);
 diffuseColor.rgb=mix(diffuseColor.rgb,gAlbedo.rgb,.44*atlasFade*grassAtlasMask);
 float gLum=dot(gAlbedo.rgb,vec3(.299,.587,.114));
 diffuseColor.rgb*=mix(1.,.86+gLum*.32,.40*atlasFade*(1.-grassAtlasMask));
 // Slivers of sun-bleached grass reveal the folds between the clumps.
 float strawField = artNoise(land*vec2(.53,.32)+gNormal.rg*.65);
 float blade = smoothstep(.38,.74,strawField+.36*(gNormal.r-gNormal.g));
 // R66 overcast-wet calibration: straw stays olive/tan instead of chartreuse.
 vec3 bankColour = mix(vec3(.43,.52,.48),vec3(1.12,.91,.55),blade);
 diffuseColor.rgb *= mix(vec3(1.),bankColour,grassAtlasMask*atlasFade);
 float litterMask=smoothstep(.07,.62,vLitter+(artNoise(land*.53)-.5)*.40)*(1.-artRoad)*(1.-roadNear*.75)*(1.-shore*.6)*(1.-exposed*.35);
 vec3 litterCol=mix(${rgb(0x453824)},${rgb(0x5d4c2e)},artNoise(land*.83));
 litterCol*=.86+artNoise(land*2.1)*.22+artNoise(land*.21)*.12;
 diffuseColor.rgb=mix(diffuseColor.rgb,litterCol,litterMask*.82);
 // Reuse the filtered ground samples for broken mats of straw and wet peat.
 float matWeight=grassAtlasMask*(1.-smoothstep(66.,158.,artDist));
 float tussock=smoothstep(.32,.71,strawField*.65+gLum*.55+tuft*.14);
 diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.57,.62,.56),vec3(1.06,.96,.72),tussock),matWeight);
 // Warm dead blades matted against the cooler exposed ground.
 float duff=smoothstep(.39,.69,.52*gNormal.x+.32*strawField+.16*heather);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.174,.063),matWeight*duff*.42);
 // Broken flecks of peat and dry blades, filtered before subpixel shimmer.
 float thatch=artNoise(land*vec2(3.6,2.3)+vec2(tuft,heather)*2.);
 diffuseColor.rgb*=1.+matWeight*(1.-smoothstep(.065,.31,meadowFoot))*
   (.39*(thatch-.5)+.26*(smoothstep(.28,.69,tuft)-.5));
 // Share high-frequency grit with the road, and add moss under the trees.
 float mineral=artNoise(land*17.3);
 float straw=.66*mineral+.34*thatch;
 float tuftMask=matWeight*(1.-smoothstep(.034,.14,meadowFoot));
 // Reuse filtered atlas relief to break up dead grass in sheltered pockets.
 float pocket=matWeight*(1.-smoothstep(.075,.32,meadowFoot));
 float chaff=smoothstep(.49,.78,.42*thatch+.28*tuft+.3*gNormal.g);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.185,.143,.05),chaff*pocket*.32);
 diffuseColor.rgb*=1.-.16*pocket*(1.-smoothstep(.19,.48,.72*thatch+.28*mineral));
 float stubble=smoothstep(.58,.82,straw)*tuftMask;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.228,.078),stubble*.48);
 diffuseColor.rgb*=1.-.29*tuftMask*(1.-smoothstep(.14,.43,straw));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.079,.027),litterMask*smoothstep(.42,.76,thatch)*matWeight*.63);
 vec2 gSlope=(gNormal.rg*2.-1.)*mix(.52,2.35,paving);
 artWorldNormal=artApplyDetail(artWorldNormal,vec4(gSlope*.5+.5,0.,0.),atlasFade);
 float artFade=1.-smoothstep(42.,70.,artDist);
 float artLayer=artRoad>.5?2.:(exposed>.2?5.:7.);
 vec4 artDetail=artDetailTap(vGroundWorld,artWorldNormal,artLayer,artFade);
 float artDetailStrength=artFade*mix(.42,.95,max(exposed,artRoad));
 artWorldNormal=artApplyDetail(artWorldNormal,artDetail,artDetailStrength);
 float artRough=clamp(.90+(artDetail.b-.5)*.16,.48,.99);artRough=mix(artRough,gNormal.a,.34*atlasFade);
 // Keep the clumps grounded in a bed of crushed stems and stone. Compute
 // derivatives before branching, including where the painted road runs out.
 vec2 duffUV=land*vec2(.318,-.318)+vec2(heather,field)*.25;
 vec2 pathUV=mat2(.8,-.6,.6,.8)*land*vec2(.255,-.255)+vec2(field,tuft)*.13;
 vec2 duffX=dFdx(duffUV),duffY=dFdy(duffUV);
 vec2 pathX=dFdx(pathUV),pathY=dFdy(pathUV);
 float cover=(1.-artRoad)*(1.-shore)*(1.-smoothstep(.28,.80,exposed))*(1.-smoothstep(31.,81.,artDist));
 if(cover>.006&&uDuffReady&&uTrackReady){
  vec3 stems=textureGrad(uDuffColour,duffUV,duffX,duffY).rgb;
  vec2 veins=textureGrad(uDuffNormal,duffUV,duffX,duffY).rg-vec2(.541,.538);
  vec3 loam=textureGrad(uTrackColour,pathUV,pathX,pathY).rgb;
  vec2 gritN=textureGrad(uTrackNormal,pathUV,pathX,pathY).rg-.5;
  // Rotate the relief back into the same basis as the X/-Z ground plane.
  gritN=mat2(.8,-.6,.6,.8)*gritN;
  float trail=smoothstep(.29,.71,.53*tuft+.30*thatch+.17*(1.-heather)+.47*roadVerge-.18*litterMask+.19*(loam.g-stems.g));
  float mud=.72+.32*blade+.27*field;
  vec3 moss=stems*mix(vec3(.245,.43,.27),vec3(.32,.34,.21),litterMask);
  vec3 gritBed=loam*mix(vec3(.29,.33,.25),vec3(.485,.50,.49),roadVerge);
  vec3 layer=mix(moss,gritBed,trail)*mud;
  float grain=dot(layer,vec3(.213,.715,.072));
  float pits=clamp(grain*8.,.08,1.62);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*(.295+1.17*pits),layer,.69),cover);
  vec2 facets=mix(veins*2.,gritN*3.8,trail);
  artWorldNormal=artApplyDetail(artWorldNormal,vec4(.5+facets,0.,0.),cover);
  artRough=mix(artRough,clamp(.58+pits*.25,.54,.96),cover);
 }
 // R50/R60: rain-soaked rural asphalt with distinct damp baseline and dark
 // reflective puddle pockets + damp roadside verge darkening.
 vec2 rwWarp=vGroundWorld.xz+vec2(artField(vGroundWorld.xz*.04+.5)-.5,artField(vGroundWorld.xz*.04+3.7)-.5)*9.;
 float rPuddleN=artField(rwWarp*.075)*.65+artNoise(vGroundWorld.xz*.26)*.35;
 // Drain the shoulders. The damp base stays broad and matte, with
 // interrupted, smoother pools inside the wheel paths.
 float axle=.54+.048*(tuft-.5)+.065*(heather-.5);
 float rut=1.-smoothstep(.035,.265,abs(rd/max(rw,.001)-axle));
 float roadFootprint=meadowFoot;
 float aggregate=(mineral-.5)*(1.-smoothstep(.018,.074,roadFootprint));
 float erosion=(artNoise(land*2.35)-.5)*(1.-smoothstep(.12,.48,roadFootprint));
 float pool=smoothstep(.49,.675,rPuddleN+.105*rut+.116*erosion-.10*aggregate-.091*laneRock)*smoothstep(.15,1.2,rw-rd);
 float wet=artAsphalt*(.16+.74*pool);
 float footprint=roadFootprint;
 float grit=mix(artNoise(land*4.8),.5,smoothstep(.065,.21,footprint));
 float shoulder=1.-smoothstep(.12,1.5,abs(rd-rw)+.36*(tuft-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.20,.155),shoulder*smoothstep(.49,.84,grit)*.32*artFade);
 // Pale grit gathers in the broken edge. The wet wheel paths stay dark.
 float wash=shoulder*smoothstep(.26,.72,grit+.24*erosion)*artFade;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.126,.092),wash*.38);
 diffuseColor.rgb*=1.+artAsphalt*artFade*((grit-.5)*.36+aggregate*.63-.16*rut);
 // Angular chips in compacted gravel. Filter individual cells out
 // before the projection shrinks to a pixel, preserving the rut edges.
 vec2 chipUV=mat2(.82,.57,-.57,.82)*land*vec2(32.,38.)+vec2(grit,erosion)*4.;
 chipUV+=vec2(aggregate,artNoise(land*13.4)-.5)*.65;
 float chipSeed=artNoise(floor(chipUV)*1.73);
 vec2 chip=abs(fract(chipUV)-.5+.44*vec2(chipSeed-.5,fract(chipSeed*9.)-.5));
 float facets=1.-smoothstep(.16,.47,max(chip.x,chip.y)+chip.x*.38);
 float chipMask=artAsphalt*(1.-smoothstep(.008,.039,roadFootprint))*(1.-pool*.87);
 float stone=(chipSeed-.46)*facets*(1.-paving);
 // Bring out pale aggregate against the darker binder on the damp road.
 // Water fills the low areas first and covers most of this contrast in pools.
 float grainRelief=laneRock*laneNear*(1.-.69*pool);
 diffuseColor.rgb*=1.+.97*grainRelief;
 artRough=clamp(artRough+.16*grainRelief,.18,.98);
 diffuseColor.rgb*=1.+chipMask*(.78*stone+.35*erosion+.42*aggregate);
 artRough=clamp(artRough+chipMask*.28*stone,.18,.98);
 // Lane paint belongs to the same wet surface as the aggregate. Analytic
 // coverage keeps the stripe from flickering at grazing angles. Leave the
 // minor paths unpainted and break the centre dash before road junctions.
 float lanePixel=max(.004,fwidth(rd));
 if(paving>.001){
  float scab=clamp(.51+.47*erosion+.57*aggregate+.51*grainRelief+.46*(grit-.5),0.,1.);
  float fringe=.024*(scab-.5);
  float border=abs(rd-rw+.37+fringe);
  float line=1.-smoothstep(.063-lanePixel*.54,.063+lanePixel*.54,border);
  float dash=1.-smoothstep(.077-lanePixel*.54,.077+lanePixel*.54,rd+fringe);
  float interval=abs(mod(laneMetres,12.)-6.);
  dash*=1.-smoothstep(1.48-footprint,1.48+footprint+.001,interval);
  dash*=smoothstep(1.,3.,laneEnd);
  float wear=smoothstep(.25,.61,scab)*(.56+.32*tuft)*(1.-.53*pool);
  float coverage=paving*wear*(1.-smoothstep(.13,.68,lanePixel));
  vec3 enamel=mix(vec3(.47,.445,.362),vec3(.57,.344,.086),dash);
  float pigment=coverage*max(line,dash);
  diffuseColor.rgb=mix(diffuseColor.rgb,enamel*(.69+.62*scab),pigment);
  artRough=mix(artRough,.57,pigment);
 }
 float wetSand=(1.-smoothstep(1.1,2.9,vGround.y))*(1.-artRoad);
 float artPuddle=clamp(wet+roadVerge*.28+wetSand*.46,0.,1.);
 // Desaturate sod near the gravel shoulder, with discontinuous peat seams.
 float turf=grassAtlasMask*roadNear*smoothstep(.26,.69,tuft*.52+field*.48+.21*erosion);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.076,.066,.041),turf*.56);
 float dampSoil=smoothstep(.40,.74,artField(land*.071+7.31)+.22*artNoise(land*.29))*(1.-artRoad)*(1.-exposed*.15)*(1.-shore*.5);
 diffuseColor.rgb*=1.-dampSoil*.34;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,1.05,.88),dampSoil*.7);
 artRough=mix(artRough,.74,dampSoil*.30);
 diffuseColor.rgb*=1.-wet*.46-roadVerge*.14-wetSand*.12;
 // R68: standing water is optically flat; only the damp aggregate around it
 // keeps directional texture. This separates level puddles from rough asphalt.
 artWorldNormal=mix(artWorldNormal,normalize(vGroundNormal),max(wet*.88,pool*.96*artAsphalt));
 artRough=mix(artRough,.22,artPuddle*.74);
 float midPatch=artField(land*.107+2.71)+.3*artNoise(land*.41);
 diffuseColor.rgb*=.83+midPatch*.30;
 float wetRock=smoothstep(.38,.72,artField(land*.083+5.17)+.25*artNoise(land*.33))*exposed*(1.-artRoad);
 diffuseColor.rgb*=1.-wetRock*.40;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.88,.96,1.02),wetRock*.6);
 artRough=mix(artRough,.52,wetRock*.45);
 artRough=clamp(artRough+(midPatch-.62)*.20,.18,.99);
 artRough=max(artRough,artAsphalt*mix(.57,.36,pool));
 diffuseColor.rgb*=.92+artDetail.a*.12;
 // Long coastal banks lose chroma and fine contrast in the sea mist.
 float seaAir=smoothstep(18.,214.,artDist);
 float groundLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,groundLuma*vec3(.83,.98,1.09),seaAir*.51);
 // Broken mineral seams on exposed faces with a dark damp lip below.
 float seamWeight=exposed*(1.-artRoad)*(1.-smoothstep(.035,.16,roadFootprint));
 if(seamWeight>.01){
  float strata=fract(vGroundWorld.y*2.3+dot(land,vec2(.32,-.16))+.53*midPatch);
  float edge=1.-smoothstep(.014,.085,abs(strata-.48));
  float lip=1.-smoothstep(.025,.115,abs(strata-.57));
  diffuseColor.rgb*=1.+(.21*edge-.27*lip)*seamWeight;
 }
 float grainMask=artAsphalt*(1.-smoothstep(.009,.047,roadFootprint))*(1.-pool*.82);
 float fleck=smoothstep(.14,.34,aggregate);
 diffuseColor.rgb+=vec3(.028,.024,.018)*fleck*grainMask;
 artRough=mix(artRough,.78,grainMask*fleck);
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  normal=normalize((viewMatrix*vec4(artWorldNormal,0.)).xyz);`);
 const outTarget=physical?'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;':'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
 shader.fragmentShader=shader.fragmentShader.replace(outTarget,`${outTarget}
  // Broad sky reflections stay visible without a white specular wedge.
  ${physical?'outgoingLight-=totalSpecular*artAsphalt*(.55-.22*pool);':''}
  vec3 artV=normalize(vViewPosition);
  vec3 smoothViewN=normalize((viewMatrix*vec4(normalize(vGroundNormal),0.)).xyz);
  float artFres=pow(1.-saturate(dot(smoothViewN,artV)),4.0);
  float artFresFade=1.-smoothstep(30.,95.,artDist);
  outgoingLight+=vec3(.44,.35,.27)*artFres*artPuddle*.24*artFresFade;
  // Sky light catches the shallow water that remains in broken tire ruts.
  // Stay in world space so the patches hold still as the player advances.
  // Aggregate, shallow hollows and road wear live in world coordinates.
  // Fade frequencies individually before their footprints exceed a pixel.
  float pebbles=mix(artNoise(land*1.74+tuft*.45),.5,smoothstep(.16,.50,footprint));
  float hollows=artNoise(land*.79+vec2(heather,tuft)*.54);
  float level=.30*rPuddleN+.41*hollows+.19*pebbles+.10*grit+.068*rut;
  // The crown drains first. Let the twin worn tracks collect water while
  // raised stones and wind-scoured islands break through the sky return.
  float track=1.-smoothstep(.063,.156,abs(rd/max(.1,rw)-axle)+.021*(grit-.5));
  float relief=.112*erosion+.061*(grit-.5)-.103*laneRock-.091*aggregate;
  float bedLevel=level+relief+paving*(.09*track-.098);
  float edgeSoft=.025+.047*smoothstep(.03,.42,footprint);
  float film=smoothstep(.548-edgeSoft,.548+edgeSoft,bedLevel);
  float gloss=(.045+.955*film)*(.73+.27*pool)*(1.+.51*stone*chipMask)*(.37+.26*rut+.21*tuft)*smoothstep(.04,.96,rw-rd);
  vec3 skyReturn=mix(vec3(.135,.186,.245),vec3(.29,.225,.163),smoothstep(.42,.84,tuft));
  // A sloping road cannot share the harbor mirror plane. Trace a broad,
  // rough reflection against nearby body proxies in the local ground plane.
  float sheen=artAsphalt*artFresFade;
  float reflectedBody=0.;
  if(sheen>.01&&artDist<19.&&uContactCount>0){
   vec3 ray=reflect(normalize(vGroundWorld-cameraPosition),normalize(vGroundNormal));
   float run=max(dot(ray.xz,ray.xz),.015);
   for(int ci=0;ci<8;ci++){
    if(ci>=uContactCount)break;
    vec3 offset=uContactCasters[ci].xyz-vGroundWorld;
    float t=dot(offset.xz,ray.xz)/run;
    float h=t*ray.y-offset.y;
    if(t<0.||h<0.||h>2.1)continue;
    vec2 across=offset.xz-t*ray.xz;
    float width=.19+.13*smoothstep(.44,1.,h)-.16*smoothstep(1.44,1.86,h);
    float spread=.07+.09*h;
    float profile=1.-smoothstep(width-spread,width+spread,length(across)+.11*aggregate);
    reflectedBody=max(reflectedBody,profile*smoothstep(.29,.86,h)*(1.-smoothstep(1.68,2.,h)));
   }
   // Split the return below the knees, following the two moving ankles.
   for(int fi=0;fi<8;fi++){
    if(fi>=uFootCount)break;
    vec4 foot=uFootPos[fi];
    vec3 delta=foot.xyz-vGroundWorld;
    float t=dot(delta.xz,ray.xz)/run;
    float h=t*ray.y-delta.y-foot.w;
    if(t<0.||h<-.04||h>.95)continue;
    float leg=1.-smoothstep(.038,.145+.095*h,length(delta.xz-ray.xz*t)+.07*aggregate);
    reflectedBody=max(reflectedBody,leg*smoothstep(-.04,.06,h)*(1.-smoothstep(.45,.95,h)));
   }
   reflectedBody*=1.-smoothstep(11.,19.,artDist);
  }
  // R68: damp asphalt is mostly porous mineral roughness, not a continuous
  // mirror. Reserve strong sky return for thresholded water films/pools.
  float waterFilm=clamp(.026+.66*film+.43*pool+.07*rut-.16*aggregate-.27*grainRelief,0.,1.);
  waterFilm*=1.-paving*(1.-pool)*.36;
  vec3 reflection=mix(vec3(.24,.31,.38),skyReturn,.38);
  // Camera-dependent sky return follows the local road grade. Filter the
  // broken wet film more than a pool and keep the body shadow above it.
  if(uStormReady&&sheen>.02){
   float standing=smoothstep(.473,.649,bedLevel+.045*pool);
   vec3 filmNormal=normalize(mix(artWorldNormal,vGroundNormal,.34+.58*standing));
   vec3 ray=reflect(normalize(vGroundWorld-cameraPosition),filmNormal);
   vec3 horizon=cloudRadiance(ray,uReflTime,5.6-2.7*pool-1.05*film);
   float opening=smoothstep(-.048,.123,ray.y);
   // The bluff shades the low angles. The parts that open to the sky
   // collect a stronger specular return in the hollows of each wheel rut.
   vec3 bank=mix(vec3(.026,.039,.042),horizon*(1.16+.24*film),opening);
   float pores=clamp(.12+1.6*max(0.,grainRelief)+.38*max(0.,aggregate),0.,.68);
   waterFilm=clamp(waterFilm*(.24+.94*standing)+.17*standing*pool,0.,1.);
   waterFilm*=1.-paving*pores*(1.-.8*standing);
   reflection=mix(reflection,bank,.82);
   skyReturn=mix(skyReturn,bank,.58);
  }
  float reflectionWeight=sheen*waterFilm*(.12+.72*artFres)*smoothstep(.03,.84,rw-rd);
  outgoingLight=mix(outgoingLight,reflection*(1.-.92*reflectedBody),reflectionWeight);
  outgoingLight+=skyReturn*sheen*gloss*.12*(1.-reflectedBody);
  // Resolve individual drops only on nearby wet asphalt.
  float rippleMask=artAsphalt*film*(1.-smoothstep(7.,17.,artDist))*(1.-smoothstep(.024,.07,roadFootprint));
  if(rippleMask>.015){
   vec2 rings=wetRippleLayer(land*1.9,uReflTime*1.05);
   outgoingLight+=skyReturn*rippleMask*(.28*length(rings)+.14*rings.y);
  }
  outgoingLight+=vec3(.036,.04,.046)*max(0.,stone)*chipMask;
  outgoingLight+=vec3(.045,.051,.055)*max(0.,grainRelief)*(1.-film*.69);
 {
  vec2 tGround=evalFootGrounding(vGroundWorld,vec2(.84,-.54),artPuddle);
  outgoingLight*=tGround.x;
  // A wide, cooler sky shadow stays under the trees even past the
  // dynamic shadow tile. Only exposed stone and wet leaves catch the key.
  vec2 coverAt=land+vec2(tuft-.5,heather-.5)*1.6;
  vec2 cover=texture2D(uTreeCover,${canopyUV.replace('xz','coverAt')}).rg;
  float aperture=1.-smoothstep(.12,.83,cover.g+cover.r*.37);
  vec3 openLight=mix(vec3(.72,.80,.93),vec3(1.16,1.10,1.02),aperture);
  outgoingLight*=openLight*(1.-cover.r*.32);
 }
 {
  float lampWet=saturate(artRoad*.85+artPuddle*1.2+wetSand*.4);
  vec3 lampDiffuse=vec3(0.),lampSpec=vec3(0.);
  for(int li=0;li<12;li++){
   if(li>=uLampCount)break;
   vec3 lp=uLampPosRad[li].xyz;float lr=uLampPosRad[li].w;
   vec3 ld=lp-vGroundWorld;
   // Height-compensated falloff: the high-mast heads sit ~20m up, where true
   // inverse-square crushes the pool to nothing. Painterly cheat — attenuate
   // as if the source were 6m up, but keep the true direction for ndl/spec.
   float d2=dot(ld.xz,ld.xz)+36.;float d=sqrt(d2);
   float dr=saturate(1.-pow(d/lr,4.));float atten=dr*dr/(d2+1.);
   if(atten<.0004)continue;
   vec3 ldir=ld/max(d,.001);
   float ndl=saturate(dot(artWorldNormal,ldir));
   lampDiffuse+=uLampColorInt[li]*atten*ndl;
   vec3 lh=normalize(artV+ldir);
   // Neon: roughness floor keeps smooth puddles catching a broad warm pool directly beneath the pole instead of a sub-pixel dot — the donut fix.
   float lspec=pow(saturate(dot(normal,lh)),mix(24.,90.,1.-min(artRough,.76)));
   // R48: cap each lamp's specular so the highlight saturates amber through
   // ACES instead of blowing to white (high linear intensities desaturate).
   lampSpec+=uLampColorInt[li]*min(atten*lspec,1.35)*lampWet;
  }
  outgoingLight+=lampDiffuse*diffuseColor.rgb*.85;
  outgoingLight+=lampSpec*vec3(1.,.80,.52)*.85;
 }${physical?'':`
  #if NUM_DIR_LIGHTS > 0
  vec3 artL=normalize(directionalLights[0].direction);
  vec3 artH=normalize(artV+artL);
  float artSpec=pow(saturate(dot(normal,artH)),mix(8.,52.,1.-artRough));
  float artBands=step(.30,artSpec)*.45+step(.66,artSpec)*.55;
  outgoingLight+=directionalLights[0].color*vec3(.24,.26,.28)*artBands*(.10*artRoad+.28*artPuddle)*(1.-artRough*.55);
  #endif`}
  if(uArtDebug>.5&&uArtDebug<1.5)outgoingLight=artWorldNormal*.5+.5;
  else if(uArtDebug>1.5&&uArtDebug<2.5)outgoingLight=vec3(pow(clamp(artRough,0.,1.),2.2));`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
   if(uArtDebug>.5&&uArtDebug<1.5)gl_FragColor=vec4(artWorldNormal*.5+.5,1.);
   else if(uArtDebug>1.5&&uArtDebug<2.5)gl_FragColor=vec4(vec3(clamp(artRough,0.,1.)),1.);`);
}

export function paintArchitecture(material,floorLight){
 const physical=!!material.isMeshStandardMaterial;
 const wind={value:0};material.userData.wind=wind;material.userData.artDebug=artDetailDebug;
 const previous=material.onBeforeCompile;
 const previousKey=material.customProgramCacheKey?material.customProgramCacheKey.bind(material):()=>'';
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  attachDetailUniforms(shader);
  attachPbrUniforms(shader);
  shader.uniforms.uPlankScan=plankScan;
  shader.uniforms.uPineScan=pineScan;
  shader.uniforms.uCottageFloor={value:floorLight};
  shader.uniforms.uLampPosRad=lampUniforms.posRad;
  shader.uniforms.uLampColorInt=lampUniforms.colorInt;
  shader.uniforms.uLampCount=lampUniforms.count;
  shader.uniforms.uContactCasters=contactCasterUniforms.casters;
  shader.uniforms.uContactCount=contactCasterUniforms.count;
  shader.uniforms.uFootPos=contactCasterUniforms.footPos;
  shader.uniforms.uFootDir=contactCasterUniforms.footDir;
  shader.uniforms.uFootCount=contactCasterUniforms.footCount;
  shader.uniforms.uArtWind=wind;
  Object.assign(shader.uniforms,roomLight);
  shader.fragmentShader='uniform vec4 uRoomBox,uRoomHeight,uRoomFinish,uRoomMood;\nuniform vec2 uRoomService;\n'+shader.fragmentShader;
  shader.vertexShader='varying vec2 vBoardUv;uniform float uArtWind;\nattribute float artRole;\nattribute float artAO;\nattribute vec4 artMeta;\nvarying float vArtRole;\nvarying float vArtAO;\nvarying vec4 vArtMeta;\nvarying float vArtInstHash;\nvarying vec3 vArtWorld;\nvarying vec3 vArtNormal;\nvarying vec2 vArtUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vArtRole=artRole;vArtAO=artAO;vArtMeta=artMeta;vArtUv=uv;
   vec4 artPoint=vec4(position,1.);
   vec3 artNorm=normal;
   float artHashSeed=0.;
   #ifdef USE_INSTANCING
   artPoint=instanceMatrix*artPoint;
   artNorm=mat3(instanceMatrix)*artNorm;
   artHashSeed=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453);
   #endif
   vBoardUv=vec2(0.);
   #ifdef USE_INSTANCING
   if(abs(artRole-3.)<.01){
    // Work in the board's own frame before the instance rotation. Each
    // side follows the longer physical dimension of that face.
    vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 an=abs(normal);
    vec2 span=an.y>.7?size.xz:an.x>.7?size.zy:size.xy;
    vec2 p=(uv-.5)*span;
    if(span.x>span.y)p=p.yx;
    float strip=floor(artHashSeed*9.)/9.;
    vBoardUv=p*.5+vec2(strip,fract(artHashSeed*37.));
   }
   #endif
   // The lathe UV follows profile indices. Wear needs physical height.
   if(abs(artRole-.125)<.001)vArtUv.y=position.y+.5;
   vArtInstHash=artHashSeed;
   vArtWorld=(modelMatrix*artPoint).xyz;
   vArtNormal=normalize(mat3(modelMatrix)*artNorm);
   if(artRole>3.5&&artRole<4.5){
    float gust=sin(uArtWind*1.25+vArtWorld.x*.08+vArtWorld.z*.06);
    float lift=sin(uArtWind*.9+vArtWorld.x*.09);
    if(artRole>4.1){
     #ifdef USE_INSTANCING
      float treeDistance=distance(cameraPosition,(modelMatrix*instanceMatrix[3]).xyz);
      // Keep the solid skirt inside the bark at the base, with no hanging
      // shards where the low sprays meet the leader.
      float collar=smoothstep(3.8,6.2,position.y);
      transformed.xz*=mix(.055+.14*collar,1.,smoothstep(54.,120.,treeDistance));
      // Open up the outer ring as the fine silhouette recedes.
      float fringe=smoothstep(52.,115.,treeDistance);
      if(uv.y>=0.){
       float tip=smoothstep(.55,1.65,length(position.xz));
       // The needles carry the outer edge. Keep dark, offset boughs inside.
       float lee=sin(position.y*3.7+artHashSeed*19.);
       transformed.xz*=1.+tip*fringe*(-.49+.19*lee+.46*smoothstep(215.,382.,treeDistance));
       transformed.x+=fringe*.27*lee;
       transformed.y-=tip*fringe*.37;
      }
      ${pineProfile}
      if(uv.y<0.)transformed.xz*=1.-smoothstep(82.,${SPRAY_RANGE.toFixed(1)},treeDistance);
     #endif
     float bend=smoothstep(6.8,14.,position.y);
     // Continuous per-tree windward shear keeps shared branch seams together.
     float rake=artHashSeed-.5;
     transformed.xz+=vec2(1.65,-.68)*rake*bend*bend;
     transformed.y+=.22*sin(position.y*2.1+artHashSeed*25.)*bend;
     transformed.xz+=vec2(.14*gust,.076*lift)*bend;
    }else{
     #ifdef USE_INSTANCING
     if(artRole>4.001 && artRole<4.01){
      float d=distance(cameraPosition,(modelMatrix*instanceMatrix[3]).xyz);
      float farCrown=smoothstep(72.,167.,d);
      float lobe=sin(position.z*8.+position.x*5.+artHashSeed*16.);
      transformed*=mix(.54,.72+.21*lobe+.16*smoothstep(170.,280.,d),farCrown);
     }
     #endif
     float rooted=artRole>4.01?max(0.,position.y)*3.:max(0.,position.y+.6);
     transformed.xz+=vec2(.052*gust,.031*lift)*rooted;
    }
   }`);
  shader.fragmentShader=`varying vec2 vBoardUv;
uniform sampler2D uCottageFloor,uPlankScan,uPineScan,uPlasterD,uPlasterN,uPlasterA,uBrickD,uBrickN,uBrickA;
uniform vec4 uLampPosRad[12];uniform vec3 uLampColorInt[12];uniform int uLampCount;
uniform vec4 uContactCasters[8];uniform int uContactCount;
uniform vec4 uFootPos[8];uniform vec4 uFootDir[8];uniform int uFootCount;
varying float vArtRole;
varying float vArtAO;
varying vec4 vArtMeta;
varying float vArtInstHash;
varying vec3 vArtWorld;
varying vec3 vArtNormal;
varying vec2 vArtUv;\n`+DETAIL_PARS+noise+footContactGLSL+`
vec3 artWindowRoom(vec2 wf,vec3 vDir,vec3 nW,float seed,float isLit,float shopFloor,out vec3 rEmit){
 vec3 tAx=abs(nW.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
 vec3 bAx=vec3(0.,1.,0.);
 vec3 ray=vec3(dot(vDir,tAx),dot(vDir,bAx),max(-dot(vDir,nW),.06));
 vec2 rs=vec2(2.0,2.3);float depth=4.2;
 vec3 ro=vec3(wf*rs,0.);
 vec3 dir=vec3(abs(ray.x)<1e-4?1e-4:ray.x,abs(ray.y)<1e-4?1e-4:ray.y,ray.z);
 vec3 t3=(vec3(dir.x>0.?rs.x:0.,dir.y>0.?rs.y:0.,depth)-ro)/dir;
 float t=min(t3.x,min(t3.y,t3.z));
 vec3 h=ro+dir*t;
 float fade=clamp(1.-.78*h.z/depth,.14,1.);
 vec3 wall=vec3(.56)*fade;
 if(t3.z<=t+1e-4){
  if(shopFloor>.5){
   vec2 sq=h.xy*vec2(2.4,2.8);
   vec2 scell=floor(sq),scf=fract(sq);
   vec3 stock=.28+.72*vec3(artHash(scell+seed),artHash(scell+seed+1.7),artHash(scell+seed+3.1));
   float shelf=step(.08,scf.y)*(1.-step(.16,scf.y));
   float item=step(.14,scf.x)*step(scf.x,.86)*step(.18,scf.y)*step(scf.y,.82)*step(.24,artHash(scell+seed+9.));
   wall=mix(vec3(.24),mix(stock*.96,vec3(.12),shelf),max(item,shelf))*fade;
  }else{
   vec2 q=h.xy/rs;
   float furn=(1.-smoothstep(.36,.42,q.y))*step(.26,artHash(vec2(seed,5.1)));
   float desk=step(abs(q.x-.5),.24)*step(q.y,.24)*step(.40,artHash(vec2(seed,7.9)));
   float pic=step(abs(q.x-.3-.4*artHash(vec2(seed,6.3))),.14)*step(abs(q.y-.64),.15)*step(.45,artHash(vec2(seed,8.7)));
   wall=(vec3(.58-.40*max(furn,desk*.85))+vec3(.20,.36,.52)*pic*.42)*fade;
  }
 }else if(t3.y<=t+1e-4){
  vec2 cUv=h.xz/vec2(rs.x,depth);
  float ceilLamp=dir.y>0.?(1.-smoothstep(.06,.35,length(cUv-vec2(.5,.45)))):0.;
  wall=(dir.y>0.?vec3(.38)+vec3(1.35,.95,.55)*ceilLamp:vec3(.16))*fade;
 }
 float reveal=smoothstep(0.,.14,min(wf.x,1.-wf.x))*smoothstep(0.,.12,min(wf.y,1.-wf.y));
 float blindMask=step(.46,artHash(vec2(seed,2.3)))*(1.-shopFloor*.65);
 float cut=.25+.55*artHash(vec2(seed,4.7));
 float blind=mix(1.,.26+.28*step(.5,fract(wf.y*16.)),blindMask*step(cut,wf.y));
 wall*=blind*(.32+.68*reveal);
 float pick=artHash(vec2(seed,11.3));
 vec3 tint=pick<.68?vec3(2.85,1.45,.42):pick<.90?vec3(2.15,1.58,.82):vec3(1.10,1.42,1.56);
 float bright=.68+.52*artHash(vec2(seed,9.7));
 vec3 skyRefl=vec3(.07,.10,.13)*pow(clamp(1.-max(-dot(vDir,nW),0.),0.,1.),2.0);
 rEmit=isLit>.5?wall*tint*bright*mix(.34,1.0,blind):vec3(0.);
${streetGlazing}
 return mix(vec3(.018,.028,.042)+wall*.06+skyRefl,wall*tint*.42+skyRefl*.35,isLit);
}\n`+shader.fragmentShader;
  if(!physical)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',toonLambertChunk);
  if(physical){
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(artRough,.04,1.);
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   metalnessFactor=clamp(artMetal,0.,1.);
   `);
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec3 artWorldNormal=vec3(0.,1.,0.),artWinEmissive=vec3(0.);
  float artRough=.80,artMetal=.02,artSemAO=1.,artCityWet=0.,artWetRefl=0.,artDist=0.,artInRoom=0.,artCottageIn=0.;
  float artTag=vArtMeta.z;
  if(artTag>1.3&&artTag<1.8)artInRoom=1.;
  else if(artTag>5.5){
   vec3 gn=normalize(vArtNormal);
   if(artTag<6.5)artCottageIn=gn.z<-.5?1.:0.;
   else if(artTag<7.5)artCottageIn=gn.z>.5?1.:0.;
   else if(artTag<8.5)artCottageIn=gn.x<-.5?1.:0.;
   else artCottageIn=gn.x>.5?1.:0.;
  }else if(artTag>1.8){
   vec3 gn=normalize(vArtNormal);
   if(artTag<2.5)artInRoom=gn.z<-.5?1.:0.;
   else if(artTag<3.5)artInRoom=gn.z>.5?1.:0.;
   else if(artTag<4.5)artInRoom=gn.x<-.5?1.:0.;
   else artInRoom=gn.x>.5?1.:0.;
  }
  vec3 nWorld=vec3(0.,1.,0.);
  if(vArtRole>-.5){
   vec3 rawCross=cross(dFdx(vArtWorld),dFdy(vArtWorld));
   nWorld=dot(rawCross,rawCross)>1e-10?normalize(rawCross):normalize(vArtNormal);
   if(dot(nWorld,cameraPosition-vArtWorld)<0.)nWorld=-nWorld;
   bool drum=abs(vArtRole-.125)<.001;
   if(drum&&dot(vArtNormal.xz,vArtNormal.xz)>.0001){
    // Smooth the circumference, retaining the actual slope of the
    // rolled rims and hoops. Nonuniform instance height cannot skew it.
    nWorld.xz=normalize(vArtNormal.xz)*length(nWorld.xz);
   }
   artWorldNormal=nWorld;
   vec3 n=abs(nWorld);
   vec2 uv=n.y>.7?vArtWorld.xz:(n.x>n.z?vArtWorld.zy:vArtWorld.xy);
   // Water collects below the projecting sills of the travel office.
   if(vArtRole>.5&&vArtRole<1.5&&nWorld.z>.85&&abs(vArtWorld.z+14.596)<.06&&abs(uv.x-599.)<12.1&&uv.y<17.34){
     float bay=abs(mod(uv.x-599.+1.728,3.456)-1.728);
     float streak=(1.-smoothstep(.04,.18,abs(bay-.74)))*(1.-smoothstep(14.92,15.1,uv.y));
     float damp=1.-smoothstep(14.64,15.38,uv.y+artNoise(uv*vec2(12.,1.5))*.18);
     diffuseColor.rgb*=1.-.28*damp-.19*streak;
     if(uv.x>605.35 && uv.x<610.95){
       vec2 course=uv*vec2(2.22,5.7);
       course.x+=.5*mod(floor(course.y),2.);
       vec2 joint=abs(fract(course)-.5);
       float mortar=smoothstep(.424,.49,max(joint.x,joint.y));
       diffuseColor.rgb*=mix(vec3(.52,.25,.17)*(.8+.36*artNoise(floor(course))),vec3(.72,.7,.62),mortar);
     }
   }
   float yMeters=vArtUv.y*max(vArtMeta.w,.25);
   float fromTop=max(0.,vArtMeta.w-yMeters);
   float topCrevice=n.y<.65?mix(vArtMeta.x,1.,smoothstep(0.,.95,fromTop)):1.;
   float botCrevice=n.y<.65?mix(vArtMeta.y,1.,smoothstep(0.,1.05,yMeters)):1.;
   artSemAO=vArtMeta.y>2.?1.:topCrevice*botCrevice;
   float baseGrime=1.-smoothstep(.04,.26,vArtUv.y);
   float patina=artField(uv*.22);
   if(abs(vArtRole-.25)<.01){
    vec2 bed=vArtWorld.xz+vec2(.73,-.56)*vArtWorld.y;
    float fault=artField(bed*2.3);
    float layer=vArtWorld.y*3.6+dot(vArtWorld.xz,vec2(.94,-.69))+fault*1.2+artNoise(bed*9.)*.21;
    float fracture=smoothstep(.39,.49,abs(fract(layer*.41)-.5))*smoothstep(.28,.63,fault);
    vec3 worn=normalize(vArtNormal);
    vec3 grain=vec3(artNoise(bed*8.),artNoise(bed*9.2+4.),artNoise(bed*16.-3.))-.5;
    artWorldNormal=normalize(mix(nWorld,worn,.54)+grain*.24);
    float moss=smoothstep(.36,.8,artWorldNormal.y)*smoothstep(.33,.69,fault+grain.z*.22);
    // A second projection breaks stretching on faces parallel to the bed.
    vec2 cleavage=vArtWorld.yz+vec2(-.65,.53)*vArtWorld.x;
    float faceBlend=smoothstep(.36,.81,abs(dot(worn,normalize(vec3(-.73,1.,.56)))));
    float crystal=mix(artNoise(cleavage*29.),artNoise(bed*32.),faceBlend);
    diffuseColor.rgb*=vec3(.57,.62,.68)*(.46+fault*.78+.38*crystal-.35*fracture);
    float quartz=smoothstep(.72,.93,mix(artNoise(cleavage*17.),artNoise(bed*13.+fault*1.2),faceBlend));
    diffuseColor.rgb+=vec3(.093,.082,.067)*quartz;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.089,.107,.038)*(.52+crystal),moss*.83);
    artRough=.54+.22*moss+.16*grain.y;
   }else if(vArtRole<.5){
    // A thin film of salt chalks exposed paint. Oxide starts at a seam
    // or chip and washes down that panel, never across adjacent hardware.
    // Paint breaks across the ferry's formed plates at their rolled edges.
    if(abs(vArtRole-.375)<.001){
      float band=vArtUv.x;
      if(band>3.5)diffuseColor.rgb=vec3(.105,.136,.123);
      else if(band>2.5)diffuseColor.rgb=vec3(.56,.54,.428);
      else if(band>1.5)diffuseColor.rgb=vec3(.012,.017,.019);
      else if(band>.5)diffuseColor.rgb=vec3(.215,.046,.026);
    }
    if(drum&&n.y<.7)uv=vec2(vArtUv.x*1.76,vArtWorld.y);
    vec2 panel=uv+vec2(vArtInstHash*17.,vArtInstHash*5.);
    float enamel=artField(panel*vec2(2.4,3.1));
    float fadeDetail=1.-smoothstep(.012,.062,length(fwidth(uv)));
    float grain=mix(.5,artNoise(panel*37.),fadeDetail);
    float vertical=1.-smoothstep(.40,.72,n.y);
    float edgeDepth=min(yMeters,fromTop);
    float seam=(1.-smoothstep(.008,.09,edgeDepth)) * vertical;
    float flake=mix(.5,artNoise(panel*vec2(15.,23.)),fadeDetail);
    float drip=artNoise(vec2(panel.x*18.+.33*enamel,panel.y*.83));
    float breach=.55*enamel+.24*flake+.21*grain;
    float run=smoothstep(.61,.91,drip)*vertical*exp(-fromTop*1.24);
    float rust=smoothstep(.68,.84,breach+seam*.152+run*.21);
    rust*=mix(.20,1.,fadeDetail)*mix(.38,1.,smoothstep(.09,.34,vArtMeta.w));
    float chalk=(enamel-.46)*.38+(grain-.5)*.14;
    diffuseColor.rgb*=.96+chalk-.16*baseGrime-.23*run;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.107,.044,.021)*(.62+.78*flake),rust*.83);
    diffuseColor.rgb+=vec3(.009,.009,.008)*smoothstep(.58,.80,breach)*(1.-rust);
    artRough=clamp(.48+.28*rust+chalk*.51,.30,.88);
    artMetal=.35-.28*rust;
    if(drum){
     float band=abs(vArtUv.y-.5);
     float rim=1.-smoothstep(.009,.024,min(abs(band-.18),abs(band-.488)));
     float scuff=rim*smoothstep(.45,.81,breach+.09*grain);
     float wash=artNoise(panel*vec2(27.,1.9));
     diffuseColor.rgb*=vec3(.78,.82,.86)*(.82+.24*wash+.13*rim);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.16,.13),scuff*.68);
     artRough=clamp(.31+.32*rust+.09*wash-.07*rim,.21,.78);
     artMetal=.12+.48*scuff;
    }
   }else if(artCottageIn>.5){
    // Wall segments end at the sill, lintel and jambs. A finish tied to
    // each segment's UV repeats stripes of dirt and light at every cut.
    // Carry one coat of plaster across the room and age the lower edge.
    vec2 wallInset=uRoomBox.zw-abs(vArtWorld.xz-uRoomBox.xy);
    float localRoom=uRoomHeight.w*smoothstep(-.4,.08,min(wallInset.x,wallInset.y));
    float h=vArtWorld.y-uRoomHeight.x;
    float sideGap=abs(nWorld.z)>.5?wallInset.x:wallInset.y;
    float corner=1.-smoothstep(.2,1.35,sideGap);
    float ceiling=smoothstep(uRoomHeight.y-.79,uRoomHeight.y-.14,h);
    float wash=artField(uv*.94+patina*.38);
    baseGrime=localRoom*(1.-smoothstep(.23,.69,h+.16*(wash-.5)));
    artSemAO=1.-localRoom*(.20*corner+.13*ceiling)-.21*baseGrime;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.394,.337),.31);
    diffuseColor.rgb*=(.86+.24*wash)*(1.-.16*baseGrime);
    artRough=.85;artMetal=0.;
   }else if(vArtRole<1.5){
    vec2 bCell=floor(vArtWorld.xz/18.);
    float bTone=artHash(bCell);
    float bVal=.84+.28*artHash(bCell+7.3);
    vec3 bShift=mix(vec3(.86,.90,.94),vec3(1.08,1.01,.92),bTone)*bVal;
    float runoff=artNoise(vec2(uv.x*.65,uv.y*.085));
    float floorBand=vArtMeta.w>3.2&&n.y<.65?(1.-.26*(1.-smoothstep(0.,.32,fract(yMeters/3.4)))):1.;
    float cornerAO=n.y<.65?mix(.80,1.,smoothstep(0.,.055,min(vArtUv.x,1.-vArtUv.x))):1.;
    // Rain-weathered plaster: bold tonal patching, visible runoff streaking and
    // a damp base course — the treatment has to survive warm-light compression
    // at 40-80m, so it is deliberately stronger than a close-up material would be.
    float plasterPatch=artField(uv*.062+4.7);
    diffuseColor.rgb*=bShift*(.82+patina*.22)*(1.-baseGrime*.22)*floorBand*cornerAO;
    diffuseColor.rgb*=1.-smoothstep(.56,.84,plasterPatch)*.13;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.73,.75),smoothstep(.58,.86,runoff)*.38);
    float rainTrace=artNoise(uv*vec2(5.1,.36)+plasterPatch*2.);
    float washed=smoothstep(.43,.81,rainTrace)*(.32+.68*baseGrime);
    diffuseColor.rgb*=1.-.31*washed;
    artRough=.84-.17*washed;artMetal=.02;
   }else if(vArtRole<2.5){
    vec2 tile=vArtWorld.xz*vec2(1.8,2.5);tile.x+=mod(floor(tile.y),2.)*.5;
    vec2 cell=fract(tile),aa=max(fwidth(tile),vec2(.02));
    float seam=(1.-smoothstep(.025,.025+aa.x,cell.x))+(1.-smoothstep(.06,.06+aa.y,cell.y));
    diffuseColor.rgb*=.84+.14*artHash(floor(tile))-.14*min(1.,seam);
    artRough=.40;artMetal=.52;
   }else if(vArtRole<3.5){
    if(vArtRole>3.2){
     vec2 bark=vec2(vArtWorld.x+vArtWorld.z*.73,vArtWorld.y);
     bark.x+=.055*artNoise(bark*vec2(7.,1.8));
     float grain=.65*artNoise(bark*vec2(33.,2.8))+.35*artNoise(bark*vec2(83.,8.5));
     float ridges=smoothstep(.19,.55,grain);
     float moss=artNoise(vArtWorld.zy*vec2(3.,7.)+vArtWorld.x);
     float closeBark=1.-smoothstep(6.,36.,distance(cameraPosition,vArtWorld));
     diffuseColor.rgb*=mix(.85,mix(.61,1.09,ridges),closeBark)*(.81+.29*moss);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.082,.099,.035),smoothstep(.57,.88,moss)*(1.-smoothstep(.1,.46,vArtUv.y)));
     // The trunk wraps continuously around the cylinder. Use height in
     // metres so narrowing rings and tall trees never stretch the bark.
     vec2 stem=vec2(vArtUv.x*2.+vArtInstHash,vArtWorld.y*.72+vArtInstHash*7.);
     vec3 plates=texture2D(uPineScan,stem).rgb;
     float scaleLight=dot(plates,vec3(.21,.72,.07));
     float visibleBark=(1.-smoothstep(21.,76.,distance(cameraPosition,vArtWorld)))
                       *smoothstep(.001,.014,scaleLight);
     float split=smoothstep(.023,.119,scaleLight);
     float foot=1.-smoothstep(.042,.32,vArtUv.y+.16*(moss-.5));
     vec3 barkTint=plates*vec3(.81,.94,.98)*(.46+.53*split+.22*ridges);
     float lichen=smoothstep(.49,.80,moss+.24*(1.-split))*foot;
     barkTint=mix(barkTint,vec3(.052,.081,.027)*(.53+.89*grain),lichen);
     diffuseColor.rgb=mix(diffuseColor.rgb,barkTint*(1.-.26*foot),visibleBark*.92);
     artRough=mix(.86,.63+.23*split-.13*foot,visibleBark);artMetal=0.;
    }else if(abs(vArtRole-2.7)<.03){
     vec2 loc=vArtWorld.xz-uRoomBox.xy;
     vec3 sn=abs(nWorld);
     float upright=step(.5,sn.x);
     float weave=artNoise(vec2(loc.x*33.+loc.y*12.,vArtWorld.y*76.));
     float cloth=artNoise(vec2(loc.x*9.-loc.y*118.+vArtInstHash*37.,vArtWorld.y*142.));
     float scuff=artNoise(vec2(loc.x*54.+loc.y*55.+vArtInstHash*23.,vArtWorld.y*9.));
     float edge=1.-smoothstep(.02,.27,min(vArtUv.x,1.-vArtUv.x));
     diffuseColor.rgb*=mix(.76,1.12,weave*.55+cloth*.45)*(.87+.24*scuff);
     diffuseColor.rgb*=1.-edge*upright*.22;
     diffuseColor.rgb*=1.-(1.-smoothstep(0.,.18,vArtUv.y))*upright*.20;
     diffuseColor.rgb*=1.-smoothstep(.90,1.,vArtUv.y)*upright*.13;
     artRough=clamp(.70+(scuff-.5)*.22+cloth*.08,.42,.94);artMetal=0.;
    }else if(abs(vArtRole-2.8)<.03){
     float paper=artNoise(vArtWorld.xy*vec2(43.,67.)+vArtWorld.z*29.);
     diffuseColor.rgb*=.88+paper*.20;
     diffuseColor.rgb*=mix(1.,.83,smoothstep(.86,1.,vArtUv.y));
     artRough=.56+paper*.12;artMetal=.04;
    }else if(abs(vArtRole-2.55)<.025){
     vec2 loc=vArtWorld.xz-uRoomBox.xy;
     vec3 sn=abs(nWorld);
     float along=sn.y>.7?loc.y:(sn.x>.5?vArtWorld.y:loc.x);
     float across=sn.y>.7?loc.x:(sn.x>.5?loc.y:vArtWorld.y);
     float grain=artNoise(vec2(along*1.7,across*23.))*.55+artNoise(vec2(along*4.6+3.1,across*61.))*.30+artNoise(vec2(along*12.4,across*137.))*.15;
     float board=artNoise(vec2(along*.42+vArtInstHash*7.,across*3.3));
     float wear=artNoise(vec2(along*7.4,across*37.+vArtInstHash*13.));
     diffuseColor.rgb*=mix(.76,1.17,grain)*(.86+.26*board);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.08,.98),smoothstep(.48,.80,wear)*.30);
     artRough=clamp(.68+(grain-.5)*.24,.42,.92);artMetal=.01;
    }else if(abs(vArtRole-3.)<.01){
     vec3 scan=texture2D(uPlankScan,vBoardUv).rgb;
     float value=dot(scan,vec3(.2126,.7152,.0722));
     float fibre=clamp((value-.056)*10.,-.52,.58);
     diffuseColor.rgb*=vec3(.86,.90,.94)*(.93+fibre);
     artRough=clamp(.74+.20*fibre-.10*baseGrime,.51,.9);
     artMetal=0.;
    }else{diffuseColor.rgb*=.86+.22*artNoise(uv*vec2(3.,.18));artRough=.86;artMetal=0.;}
   }else if(vArtRole<4.5){
    vec3 hueShift=mix(vec3(.86,.93,.82),vec3(1.05,1.02,.88),vArtInstHash);
    float canopyLight=artNoise(vArtWorld.xz*.55+vArtWorld.y*.14);
    diffuseColor.rgb*=hueShift*(.78+.44*canopyLight);
    if(vArtRole>4.1){
     float crown=smoothstep(.34,.94,vArtAO);
     diffuseColor.rgb*=mix(vec3(.46,.67,.72),vec3(1.42,1.31,.88),crown);
    }
    // Canopy volume: undersides and interior-facing facets fall toward shadow,
    // tops keep the sky light. This is what separates a canopy from a toy cone.
    float fleck = artNoise(vArtWorld.xz*2.8+vArtWorld.y*vec2(1.2,2.3));
    fleck = mix(fleck,canopyLight,.56);
    if(vArtRole>4.01 && vArtRole<4.1){
     // Soft sky-facing lobes prevent two-sided blades from turning ink black.
     artWorldNormal=normalize(vec3(artWorldNormal.x*.56,.78+.21*abs(artWorldNormal.y),artWorldNormal.z*.56));
     // Give the blades a shaded fold and paler upper ribs. The arc of
     // each stem stays visible when backlit against the pale marine sky.
     float stem=smoothstep(.025,.61,vArtUv.y);
     float fold=1.-smoothstep(.02,.29,abs(vArtUv.x-.5));
     float heads=smoothstep(.68,.94,vArtUv.y);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.096,.131,.056),.36);
     diffuseColor.rgb*=mix(vec3(.21,.30,.27),vec3(.95,1.,.86),stem);
     diffuseColor.rgb*=.84+.26*fold+.12*(vArtInstHash-.5);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.34,.14),heads*.45);
    }
    diffuseColor.rgb *= mix(vec3(.62,.69,.75),vec3(1.20,1.12,.90),smoothstep(.22,.82,fleck));
    float leafDown=1.-clamp(artWorldNormal.y,0.,1.);
    diffuseColor.rgb*=1.-leafDown*leafDown*.34;
    float leafLum=dot(diffuseColor.rgb,vec3(.333));
    diffuseColor.rgb=mix(vec3(leafLum),diffuseColor.rgb,.78);
    float leafWet=artNoise(vArtWorld.xz*.75+vArtWorld.y*.85);
    artRough=clamp(.32+.44*leafWet+leafDown*.18,.24,.90);artMetal=0.;
   }else if(vArtRole<5.5){
    vec2 wBez=min(vArtUv,1.-vArtUv);
    float jamb=smoothstep(0.,.07,wBez.x)*smoothstep(0.,.06,wBez.y);
    vec2 wPaneGrid=abs(vArtUv-.5);
    float wMullion=smoothstep(.016,.040,wPaneGrid.x)*smoothstep(.016,.040,wPaneGrid.y);
    float gMask=jamb*wMullion;
    vec3 vWDir=normalize(vArtWorld-cameraPosition);
    vec3 dummyEmit;
    float shopFloor=step(vArtWorld.y,18.2)*step(14.0,vArtWorld.y);
    float winSeed=vArtInstHash*97.;
    vec3 rmCol=artWindowRoom(vArtUv,vWDir,nWorld,winSeed,0.,shopFloor,dummyEmit);
    artWinEmissive=dummyEmit*gMask;
    vec3 frameCol=diffuseColor.rgb*.42*mix(.48,1.,smoothstep(0.,.24,1.-vArtUv.y));
    diffuseColor.rgb=mix(frameCol,rmCol,gMask);
    artRough=mix(.66,.16,gMask);artMetal=mix(.04,.28,gMask);
   }else if(vArtRole<6.5){
    vec2 wBez=min(vArtUv,1.-vArtUv);
    float jamb=smoothstep(0.,.07,wBez.x)*smoothstep(0.,.06,wBez.y);
    vec2 wPaneGrid=abs(vArtUv-.5);
    float wMullion=smoothstep(.016,.040,wPaneGrid.x)*smoothstep(.016,.040,wPaneGrid.y);
    float gMask=jamb*wMullion;
    vec3 vWDir=normalize(vArtWorld-cameraPosition);
    vec3 roomEmit;
    float shopFloor=step(vArtWorld.y,18.2)*step(14.0,vArtWorld.y);
    float winSeed=vArtInstHash*97.;
    vec3 rmCol=artWindowRoom(vArtUv,vWDir,nWorld,winSeed,1.,shopFloor,roomEmit);
    vec3 frameCol=diffuseColor.rgb*.40*mix(.50,1.,smoothstep(0.,.22,1.-vArtUv.y));
    diffuseColor.rgb=mix(frameCol,rmCol,gMask);
    artWinEmissive=roomEmit*gMask;
    artRough=mix(.64,.16,gMask);artMetal=mix(.04,.22,gMask);
   }else if(vArtRole<7.5){
    artRough=.86;artMetal=0.;
   }else if(vArtRole<8.5){
    vec2 slab=vArtWorld.xz*.6;slab.x+=mod(floor(slab.y),2.)*.5;
    vec2 f=fract(slab),aa=max(fwidth(slab),vec2(.012));
    float joint=max(1.-smoothstep(.016,.016+aa.x,f.x),1.-smoothstep(.02,.02+aa.y,f.y));
    float rxW=abs(mod(vArtWorld.x-392.+38.,76.)-38.);
    float rzW=abs(mod(vArtWorld.z+456.+38.,76.)-38.);
    float curbWear=(rxW<8.15||rzW<8.15)?.84:1.;
    float walkNoise=artField(vArtWorld.xz*.048+vec2(4.1,1.7))+artNoise(vArtWorld.xz*.19)*.22;
    float curbPool=(rxW<9.4||rzW<9.4)?.08:0.;
    float walkDamp=(n.y>.7?1.:0.)*smoothstep(.44,.68,walkNoise+curbPool);
    float walkPuddle=(n.y>.7?1.:0.)*smoothstep(.74,.90,walkNoise+curbPool);
    diffuseColor.rgb*=(.69+.08*artHash(floor(slab))-.18*joint)*curbWear;
    diffuseColor.rgb*=mix(1.,.84,walkDamp)*mix(1.,.74,walkPuddle);
    artWetRefl=n.y>.7?walkPuddle*.54:0.;
    artCityWet=n.y>.7?(walkDamp*.28+walkPuddle*.56):0.;
    artRough=mix(.84,.58,walkDamp);
    artRough=mix(artRough,.20,walkPuddle);artMetal=0.;
   }else if(vArtRole>15.5){
    // Tiny reflector lenses should not inherit the window grid.
    artWinEmissive=diffuseColor.rgb*1.28;
    artRough=.21;artMetal=.12;
   }else if(vArtRole>14.5){
    // The shuttle has a single laminated pane in each rubber gasket.
    vec2 edge=min(vArtUv,1.-vArtUv);
    float pane=smoothstep(.018,.055,min(edge.x,edge.y));
    vec3 eye=normalize(cameraPosition-vArtWorld);
    float horizon=reflect(-eye,nWorld).y;
    float column=artNoise(vec2(uv.x*43.,uv.y*1.8));
    float run=smoothstep(.58,.83,column)*(1.-smoothstep(.008,.045,fwidth(uv.x)));
    vec3 glass=mix(vec3(.019,.042,.049),vec3(.13,.21,.24),smoothstep(-.23,.28,horizon+.29*(vArtUv.y-.5)));
    diffuseColor.rgb=mix(vec3(.009,.012,.014),glass*(.88+.24*run),pane);
    artRough=mix(.72,.122,pane);artMetal=.12*pane;
   }else if(vArtRole>13.5){
    float stoneGrain=artNoise(vArtWorld.xz*1.9)+artNoise(vArtWorld.xz*.21)*.5;
    float stonePatch=artField(vArtWorld.xz*.033+5.7);
    float stoneDamp=(n.y>.7?1.:0.)*smoothstep(.52,.78,stonePatch+artNoise(vArtWorld.xz*.11)*.25);
    diffuseColor.rgb*=.82+stoneGrain*.09+stonePatch*.16;
    diffuseColor.rgb*=mix(1.,.72,stoneDamp);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.88,.96,.90),stoneDamp*.6);
    artRough=mix(.88,.52,stoneDamp)+artNoise(vArtWorld.xz*.7)*.05;artMetal=0.;
    if(n.y>.7&&abs(vArtWorld.x-734.)<57.1&&abs(vArtWorld.z)<65.1){
     vec2 flag=(vArtWorld.xz-vec2(734.,0.))*vec2(1.,1.5);
     flag.x+=.5*mod(floor(flag.y),2.);
     vec2 aa=clamp(fwidth(vArtWorld.xz)*vec2(1.,1.5),vec2(.002),vec2(.65));
     vec2 edges=min(fract(flag),1.-fract(flag));
     vec2 seam=(1.-smoothstep(vec2(.002),aa+.009,edges))*(1.-smoothstep(.04,.4,aa));
     float joint=max(seam.x,seam.y),age=artHash(floor(flag));
     diffuseColor.rgb*=vec3(.82,.84,.88)*(.83+.23*age-.45*joint+.09*stoneGrain);
     artRough=min(.99,artRough+.08*joint);
    }
   }else if(vArtRole>12.5){
    float lawnPatch=artField(vArtWorld.xz*.041+3.3)+.3*artNoise(vArtWorld.xz*.23);
    float lawnWorn=smoothstep(.58,.86,artField(vArtWorld.xz*.017+9.1));
    vec3 lawnHue=mix(vec3(.92,1.02,.78),vec3(1.06,.98,.66),artNoise(vArtWorld.xz*.13));
    diffuseColor.rgb*=lawnHue*(.80+lawnPatch*.26);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.88,.62),lawnWorn*.5);
    diffuseColor.rgb*=1.-lawnWorn*.18;
    // The ten trees on the common wear down the turf under the drip line.
    // Reuse the broad noise for foot traffic along both stone paths.
    vec2 garden=abs(vArtWorld.xz-vec2(734.,0.));
    if(garden.x<=57.01&&garden.y<=65.01&&n.y>.7){
     vec2 root=vec2(garden.x-44.,mod(garden.y+13.5,27.)-13.5);
     float grain=artNoise(vArtWorld.xz*3.35);
     float drip=1.-smoothstep(.84,5.18,length(root*vec2(.88,1.11))+1.58*(grain-.5));
     float verge=min(57.-garden.x,65.-garden.y);
     float wear=1.-smoothstep(3.96,5.36,min(garden.x,garden.y)+grain*.74);
     float moss=smoothstep(.38,.95,lawnPatch+.14*(grain-.5));
     diffuseColor.rgb*=mix(vec3(.64,.71,.59),vec3(.88,.98,.79),moss)*(.90+.14*grain);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.156,.113,.064),.68*max(drip,wear));
     diffuseColor.rgb*=1.-.49*drip-.22*(1.-smoothstep(.23,2.08,verge+.61*grain));
    }
    float lawnLum=dot(diffuseColor.rgb,vec3(.333));
    diffuseColor.rgb=mix(vec3(lawnLum),diffuseColor.rgb,.90);
    if(n.y<.65){
     // Salvaged granite blocks retain the elevated lawn along the road.
     float run=abs(nWorld.x)>.6?vArtWorld.z:vArtWorld.x;
     float gap=abs(fract(run/1.3)-.5);
     float bed=1.-smoothstep(.005,.016+min(.041,fwidth(run)),gap);
     float coping=smoothstep(14.372,14.398,vArtWorld.y);
     float grain=artNoise(vec2(run,vArtWorld.y)*7.3);
     diffuseColor.rgb=vec3(.192,.182,.154)*(.74+.19*grain+.17*artHash(vec2(floor(run/1.3+.5),.15))+.26*coping-.44*bed);
    }
    artRough=.82+artNoise(vArtWorld.xz*.6)*.10;artMetal=0.;
   }else if(vArtRole>10.5){
    artRough=.66;artMetal=.025;
    if(n.y>.7){
     // The cottages run in different directions. One strip of the scan
     // covers a 22 cm board. Take gradients before staggering the joints,
     // so a new strip never forces a blurry mip along a board edge.
     vec2 along=vArtRole<11.5?vArtWorld.xz:vArtWorld.zx;
     vec2 plank=along*vec2(4.5,.31);
     vec2 aa=max(fwidth(plank),vec2(.0001));
     vec2 continuous=plank*vec2(.104,1.61);
     vec2 dx=dFdx(continuous),dy=dFdy(continuous);
     plank.y+=artHash(vec2(floor(plank.x),7.4));
     vec2 id=floor(plank),cell=fract(plank);
     float boards=artHash(id);
     vec2 scanUv=vec2(floor(boards*9.)/9.,artHash(id+7.))+vec2((cell.x-.5)*.104,cell.y*1.61);
     vec3 oak=textureGrad(uPlankScan,scanUv,dx,dy).rgb;
     float grain=clamp((dot(oak,vec3(.2126,.7152,.0722))-.056)*8.,-.39,.42);
     vec2 edge=min(cell,1.-cell);
     vec2 seam=1.-smoothstep(vec2(.006,.0007),vec2(.006,.0007)+aa*.63,edge);
     seam*=1.-smoothstep(vec2(.055,.009),vec2(.49,.10),aa);
     float joint=max(seam.x,seam.y);
     float keeper=vArtRole>11.5?1.:0.;
     float tone=mix(.86,.78,keeper)+boards*.14+patina*.055;
     diffuseColor.rgb*=tone*(1.+grain)*(1.-joint*.37);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.93,.97,1.03),keeper);
     artRough=clamp(.66+.21*grain+.11*joint,.48,.86);
    }
   }else if(vArtRole>9.5){
    vec3 treadWear=vec3(1.18,1.12,1.04)*(.92+patina*.11);
    diffuseColor.rgb*=n.y>.7?treadWear:vec3(.74,.78,.80);
    artRough=.74;artMetal=.02;
   }else{
    float aggregate=artNoise(vArtWorld.xz*2.7),repair=artNoise(vArtWorld.xz*.09);
    float lotWear=artNoise(vArtWorld.xz*.06);
    float rx=mod(vArtWorld.x-392.+38.,76.)-38.;
    float rz=mod(vArtWorld.z+456.+38.,76.)-38.;
    float onNS=1.-smoothstep(6.2,7.6,abs(rx));
    float onEW=1.-smoothstep(6.2,7.6,abs(rz));
    float laneNS=max(1.-smoothstep(.18,.48,abs(abs(rx)-2.15)),1.-smoothstep(.18,.48,abs(abs(rx)-3.65)))*onNS;
    float laneEW=max(1.-smoothstep(.18,.48,abs(abs(rz)-2.15)),1.-smoothstep(.18,.48,abs(abs(rz)-3.65)))*onEW;
    float tread=mix(sin(vArtWorld.z*16.),sin(vArtWorld.x*16.),step(onEW,onNS))*.5;
    vec2 warp=vArtWorld.xz+vec2(artField(vArtWorld.xz*.04+.5)-.5,artField(vArtWorld.xz*.04+3.7)-.5)*14.;
    float basePool=artField(warp*.042)*.72+artNoise(vArtWorld.xz*.15)*.28;
    float tracks=clamp(max(laneNS,laneEW)*(.45+.55*artNoise(warp*.14)),0.,1.);
    float dampRoad=smoothstep(.40,.62,basePool+tracks*.10);
    float roadPuddle=smoothstep(.64,.82,basePool+tracks*.08);
    artWetRefl=n.y>.7?clamp(roadPuddle*.56,0.,.72):0.;
    artCityWet=n.y>.7?clamp(dampRoad*.30+roadPuddle*.54,0.,.84):0.;
    diffuseColor.rgb*=.52+lotWear*.14;
    diffuseColor.rgb*=.92+aggregate*.09-smoothstep(.68,.82,repair)*.10;
    diffuseColor.rgb*=1.-tracks*(.16+.04*tread);
    diffuseColor.rgb*=1.-artCityWet*.22;
    artRough=mix(.84,.48,dampRoad);
    artRough=mix(artRough,.14,roadPuddle);artMetal=0.;
   }
   float pbrOn=0.;
   vec2 pbrUv=artDetailUv(vArtWorld,nWorld);
   vec4 pbrD=vec4(1.),pbrN=vec4(.5,.5,1.,1.),pbrA=vec4(1.,.8,0.,1.);
   // The outside of village shells carries lapped cedar. All cut pieces
   // in a bay use the same world-space courses, including above windows.
   bool streetWall=vArtRole>1.04&&vArtRole<1.48&&n.y<.4&&artInRoom<.5&&artCottageIn<.5;
   bool siding=vArtRole<1.04&&artTag>5.5&&artCottageIn<.5&&(artTag<7.5?n.z:n.x)>.9;
   if(streetWall){
${streetMasonry}
   }else if(siding){
    vec2 board=uv*vec2(.29,5.7);
    float row=floor(board.y);
    float phase=artHash(vec2(row,17.));
    vec2 uvFlow=vec2(board.y*.092,board.x*1.72);
    vec2 dx=dFdx(uvFlow),dy=dFdy(uvFlow);
    vec2 width=max(fwidth(board),vec2(.00001));
    board.x+=phase;
    vec2 f=fract(board);
    float tone=artHash(floor(board));
    vec2 scan=vec2(floor(tone*9.)/9.+(f.y-.5)*.092,f.x*1.72+phase);
    float wood=dot(textureGrad(uPlankScan,scan,dx,dy).rgb,vec3(.2126,.7152,.0722));
    float grain=clamp((wood-.056)*4.,-.27,.38);
    float edge=1.-smoothstep(.013,.062+.46*width.y,min(f.y,1.-f.y));
    float under=smoothstep(.62,.99,f.y);
    float lap=1.-smoothstep(.12,.91,width.y);
    float joint=1.-smoothstep(.0006,.0014+.66*width.x,min(f.x,1.-f.x));
    float peeling=smoothstep(.16,.34,abs(grain)+.14*under)*lap;
    vec3 paint=mix(vec3(1.07,1.09,1.09),vec3(.90,.74,.56),peeling*.74);
    diffuseColor.rgb*=paint*(.97+.19*tone+.7*grain);
    diffuseColor.rgb*=1.-lap*(.37*edge+.23*under+.24*joint);
    artWorldNormal=normalize(nWorld+vec3(0.,(.091-.22*under+.035*grain)*lap,0.));
    artRough=clamp(.65+.18*grain+.10*peeling,.48,.83);
    artMetal=0.;
   }else if(vArtRole>.5&&vArtRole<1.5){
    pbrOn=1.;pbrUv*=.26;pbrD=texture2D(uPlasterD,pbrUv);pbrN=texture2D(uPlasterN,pbrUv);pbrA=texture2D(uPlasterA,pbrUv);
   }else if(vArtRole>6.5&&vArtRole<7.5){
    pbrOn=1.;pbrUv*=.48;pbrD=texture2D(uBrickD,pbrUv);pbrN=texture2D(uBrickN,pbrUv);pbrA=texture2D(uBrickA,pbrUv);
   }
   if(pbrOn>.5){
    float pbrLum=dot(pbrD.rgb,vec3(.333));
    diffuseColor.rgb*=mix(1.,pbrLum*1.48,.42);
    artRough=clamp(mix(artRough,clamp(.46+(pbrA.g-.5)*.78,.22,.96),.66*(1.-artCityWet*.75)),.08,1.);
    artMetal=clamp(mix(artMetal,pbrA.b,.24),0.,1.);
    artSemAO*=mix(1.,pbrA.r,.52);
    artWorldNormal=artApplyDetail(artWorldNormal,pbrN,1.18*(1.-artCityWet*.78));
   }
   float artLayer=vArtRole<.5?7.:vArtRole<1.5?0.:vArtRole<2.5?4.:vArtRole<3.5?3.:vArtRole<4.5?7.:vArtRole<5.5?6.:vArtRole<6.5?6.:vArtRole<7.5?1.:vArtRole<8.5?6.:vArtRole<9.5?2.:vArtRole<10.5?5.:vArtRole<12.5?3.:vArtRole<13.5?7.:2.;
   artDist=length(cameraPosition-vArtWorld);
   float artFade=1.-smoothstep(42.,70.,artDist);
   bool hasNormalDetail=(vArtRole<3.5||vArtRole>6.5)&&abs(vArtRole-.25)>.01&&abs(vArtRole-2.7)>.03&&abs(vArtRole-2.8)>.03;
   vec4 artDetail=hasNormalDetail?artDetailTap(vArtWorld,nWorld,drum?4.:artLayer,artFade):vec4(.5,.5,artRough,.85);
   if(hasNormalDetail)artWorldNormal=artApplyDetail(artWorldNormal,artDetail,artFade*mix(.95,.35,pbrOn)*(1.-artCityWet*.84));
   artRough=clamp(artRough+(artDetail.b-.5)*mix(.28,.16,pbrOn),.06,.99);
   artMetal=clamp(artMetal*(.42+.58*artDetail.a),0.,1.);
   // Inlaid stoneware stops at the walls and does not bleed across
   // the entry mat or floor-level contact decals.
   if(artInRoom>.5 && uRoomMood.z>.5 && abs(vArtWorld.y-uRoomHeight.x-.20)<.003 && nWorld.y>.9){
    vec2 local=vArtWorld.xz-uRoomBox.xy;
    vec2 tile=local/.423;
    vec2 aa=max(fwidth(tile),vec2(.003));
    vec2 seam=abs(fract(tile+.5)-.5);
    vec2 gap=(1.-smoothstep(vec2(.003),.007+aa*.75,seam))*(1.-smoothstep(.06,.4,aa));
    float joint=max(gap.x,gap.y);
    float age=artHash(floor(tile));
    float check=mod(floor(tile.x)+floor(tile.y),2.)*(1.-smoothstep(.14,.55,max(aa.x,aa.y)));
    float band=1.-smoothstep(.092,.105+.35*aa.x,abs(abs(local.x)-1.69));
    vec3 tileTone=mix(vec3(.28,.235,.175),vec3(.147,.162,.153),uRoomFinish.w);
    vec3 ceramic=mix(tileTone,vec3(.046,.080,.078),max(band,check*.58));
    float worn=1.-smoothstep(.24,2.7,abs(local.x+.24));
    float field=uRoomHeight.w*smoothstep(-.05,.15,min(uRoomBox.z-abs(local.x),uRoomBox.w-abs(local.y)));
    diffuseColor.rgb=mix(diffuseColor.rgb,ceramic*(.77+.27*age+.24*patina-.28*joint+.11*worn),field);
    artSemAO*=1.-.16*joint*field;
    artRough=mix(artRough,.48+.16*age+.20*joint-.18*worn,field);
   }
   if(hasNormalDetail)diffuseColor.rgb*=.93+artDetail.a*.10;
   if(vArtRole<3.5||vArtRole>6.5){
    diffuseColor.rgb*=mix(1.,artSemAO,.42);
    float grime=artNoise(vArtWorld.xz*.55+vArtWorld.y*.18);
    float rain=baseGrime*artNoise(vec2(vArtWorld.x*.9,vArtWorld.y*.085));
    diffuseColor.rgb*=.92+grime*.10-rain*.07;
    artRough=clamp(artRough+(grime-.5)*.08+baseGrime*.06,.06,.99);
   }
  }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize((viewMatrix*vec4(artWorldNormal,0.)).xyz);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   float artCombineAO=mix(vArtAO,1.,artCottageIn)*mix(1.,artSemAO,.68);
   vec2 artBookEdge=uRoomBox.zw-abs(vArtWorld.xz-uRoomBox.xy);
   float artBookMask=uRoomMood.x*uRoomHeight.w*smoothstep(-.05,.12,min(artBookEdge.x,artBookEdge.y));
   vec3 artCosyLift=(vArtMeta.z>.35&&vArtMeta.z<1.2)?vec3(2.80,2.55,2.25):vec3(1.);
   vec3 artOldLift=artInRoom>.5?vec3(2.35,1.80,1.22):(artCottageIn>.5?vec3(1.65,1.55,1.42):artCosyLift);
   artOldLift=mix(artOldLift,vec3(1.62,1.61,1.58),clamp(artBookMask,0.,1.));
   artOldLift=mix(artOldLift,vec3(1.58,1.53,1.46),cafeFinish);
   artOldLift=mix(artOldLift,vec3(1.06,1.11,1.14),portRoom);
   // Orin Travel Office. Keep the rear of the hall cool beyond the ticket desk.
   if(artInRoom>.5 && abs(vArtWorld.x-599.)<12.3 && vArtWorld.z< -14.5 && vArtWorld.z> -56.8)
     artOldLift*=mix(.46,.92,smoothstep(-30.,-15.,vArtWorld.z));
   reflectedLight.indirectDiffuse*=artOldLift*mix(1.,artCombineAO,.48);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 cafeEdge=uRoomBox.zw-abs(vArtWorld.xz-uRoomBox.xy);
   float cafeHeight=vArtWorld.y-uRoomHeight.x;
   float cafeFinish=uRoomFinish.w*uRoomHeight.w*smoothstep(-.08,.22,min(cafeEdge.x,cafeEdge.y))
    *step(.14,cafeHeight)*(1.-step(uRoomHeight.y,cafeHeight))*artInRoom;
   float portRoom=uRoomMood.z*uRoomHeight.w*smoothstep(-.08,.22,min(cafeEdge.x,cafeEdge.y))
    *step(.14,cafeHeight)*(1.-step(uRoomHeight.y,cafeHeight))*artInRoom;
   totalEmissiveRadiance+=artWinEmissive;
   if(artInRoom>.5){
    vec3 roomFill=mix(vec3(.24,.13,.040),vec3(.052,.058,.051),cafeFinish);
    vec2 bookRoomEdge=uRoomBox.zw-abs(vArtWorld.xz-uRoomBox.xy);
    float bookRoomMask=uRoomMood.x*uRoomHeight.w*smoothstep(-.05,.12,min(bookRoomEdge.x,bookRoomEdge.y));
    float bookFillH=clamp((vArtWorld.y-uRoomHeight.x)/max(uRoomHeight.y,.5),0.,1.);
    vec3 bookFill=mix(vec3(.043,.038,.033),vec3(.106,.102,.099),.24+.76*bookFillH);
    if(vArtRole>2.51&&vArtRole<2.84){
     float shelfLight=.58+.42*smoothstep(0.,.65,abs(vArtWorld.z-uRoomBox.y));
     bookFill=(diffuseColor.rgb*vec3(.78,.68,.55)+vec3(.015,.014,.013))*shelfLight;
    }
    bookFill*=mix(.72,1.,smoothstep(0.,1.25,min(bookRoomEdge.x,bookRoomEdge.y)));
    roomFill=mix(roomFill,bookFill,clamp(bookRoomMask,0.,1.));
    if(abs(vArtWorld.x-599.)<12.3 && vArtWorld.z< -14.5 && vArtWorld.z> -56.8){
      vec2 desk=(vArtWorld.xz-vec2(594.5,-25.30))*vec2(.78,.33);
      roomFill*=.09+.46*smoothstep(-24.,-15.,vArtWorld.z);
      roomFill+=vec3(.32,.185,.062)*exp(-dot(desk,desk));
    }
    roomFill=mix(roomFill,vec3(.007,.008,.010)+diffuseColor.rgb*vec3(.072,.069,.066),portRoom);
    totalEmissiveRadiance+=roomFill*mix(.45,1.,artSemAO);
   }else if(artCottageIn>.5){
    // Daylight comes from the actual bays in roomLightGLSL.
    totalEmissiveRadiance+=vec3(.035,.033,.030)*artSemAO;
   }else if(vArtMeta.z>.35&&vArtMeta.z<1.2){
    float ceilFace=step(.45,-artWorldNormal.y);
    float cDist=dot(vArtWorld.xz-vec2(-795.,-279.),vArtWorld.xz-vec2(-795.,-279.));
    float cPool=exp(-cDist*.042);
    float cWallCorner=smoothstep(0.,.35,min(vArtUv.x,1.-vArtUv.x))*smoothstep(0.,.35,min(vArtUv.y,1.-vArtUv.y));
    vec3 ceilLit=mix(vec3(.042,.038,.034),vec3(.17,.135,.092),cPool*mix(.4,1.,cWallCorner));
    totalEmissiveRadiance+=mix(vec3(.020,.018,.016),ceilLit,ceilFace)*mix(.55,1.,artSemAO);
   }`);
  const archOutTarget=physical?'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;':'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;';
  shader.fragmentShader=shader.fragmentShader.replace(archOutTarget,`${archOutTarget}
   vec3 artV=normalize(vViewPosition);
   float artFres=pow(1.-saturate(dot(normal,artV)),3.4);
   // R48/R60 shared analytic streetlamps on props/architecture: softened
   // horizontal falloff + wrapped diffuse so poles, crates, barrels and
   // containers beside a lit streetlamp visibly catch warm amber spill.
   {
    vec3 aLampD=vec3(0.),aLampGlint=vec3(0.);
    for(int li=0;li<12;li++){
     if(li>=uLampCount)break;
     vec3 lp=uLampPosRad[li].xyz;float lr=uLampPosRad[li].w;
     vec3 ld=lp-vArtWorld;
     float d2=dot(ld.xz,ld.xz)*.55+10.;float d=sqrt(d2);
     float dr=saturate(1.-pow(d/lr,4.));float atten=dr*dr/(d2+1.);
     if(atten<.0004)continue;
     vec3 ldir=ld/max(d,.001);
     float ndl=clamp(dot(artWorldNormal,ldir)*.68+.32,0.,1.);
     aLampD+=uLampColorInt[li]*atten*ndl;
     if(abs(vArtRole-.125)<.001&&atten>.002){
      vec3 h=normalize(normalize(ld)+normalize(cameraPosition-vArtWorld));
      float spec=pow(saturate(dot(artWorldNormal,h)),mix(92.,16.,artRough));
      aLampGlint+=uLampColorInt[li]*atten*spec*(1.-artRough);
     }
    }
    vec3 aWarm=aLampD*diffuseColor.rgb*2.65+aLampGlint*.85;
    float awMax=max(max(aWarm.r,aWarm.g),aWarm.b);
    outgoingLight+=aWarm/(1.+awMax*.45);
   }
   if(nWorld.y>.7&&(uFootCount>0||uContactCount>0)){
    vec2 aGround=evalFootGrounding(vArtWorld,vec2(.84,-.54),artCityWet);
    outgoingLight*=aGround.x;
   }
   if(!${physical}){
    vec3 artWorldV=normalize(cameraPosition-vArtWorld);
    vec3 artRefl=reflect(-artWorldV,artWorldNormal);
    vec3 artSunWorld=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);
    float artSky=clamp(artRefl.y*.5+.5,0.,1.);
    vec3 artEnvCol=mix(vec3(.10,.14,.17),vec3(.56,.65,.70),artSky);
    artEnvCol+=directionalLights[0].color*pow(max(dot(artRefl,artSunWorld),0.),18.)*.30;
    float artEnvSpec=pow(1.-clamp(artRough,0.,1.),2.2)*(.12+.88*artFres)*(.18+artMetal*1.7);
    if(vArtRole>4.5&&vArtRole<6.5)artEnvSpec+=.10*(.30+.70*artFres);
    outgoingLight+=artEnvCol*clamp(artEnvSpec,0.,.42);
    #if NUM_DIR_LIGHTS > 0
    vec3 artL=normalize(directionalLights[0].direction);
    vec3 artH=normalize(artV+artL);
    if(vArtRole<3.5||vArtRole>4.5){
     float spec=pow(saturate(dot(normal,artH)),mix(8.,52.,1.-artRough));
     float bands=step(.32,spec)*.45+step(.68,spec)*.55;
     vec3 tint=mix(vec3(.20,.23,.25),vec3(.82,.84,.86),artMetal);
     outgoingLight+=directionalLights[0].color*tint*bands*(.08+.20*artFres+artCityWet*.22)*(1.-artRough*.52);
    }
    #endif
   }
   if(vArtRole>7.5&&vArtRole<9.5){
    float roadFres=pow(1.-saturate(dot(normal,artV)),4.2);
    float roadFade=1.-smoothstep(35.,110.,artDist);
    outgoingLight+=vec3(.38,.48,.54)*roadFres*artCityWet*.18*roadFade;
   }
   if(vArtRole>3.5&&vArtRole<4.5){
    #if NUM_DIR_LIGHTS > 0
    vec3 artL=normalize(directionalLights[0].direction);
    float wrap=saturate(dot(normal,artL)*.5+.5);
    float back=pow(saturate(dot(-normal,artL)),2.);
    float tips=smoothstep(.46,.94,vArtAO)*artFres;
    outgoingLight+=vec3(.072,.083,.054)*tips*(.4+.6*wrap);
    outgoingLight+=directionalLights[0].color*diffuseColor.rgb*(wrap*.16+back*.22);
    #endif
    float under=clamp(-artWorldNormal.y,0.,1.);
    outgoingLight+=diffuseColor.rgb*(vec3(.070,.088,.058)+vec3(.085,.105,.065)*under+artFres*.22);
   }
   #if NUM_DIR_LIGHTS > 0
   // Leave direct light and its visibility intact. Only add diffuse bounce.
   if(abs(vArtRole-.25)<.01){
     float bounce=.19+.29*smoothstep(-.5,.8,artWorldNormal.y);
     outgoingLight+=diffuseColor.rgb*vec3(.94,1.,1.05)*bounce*artSemAO;
   }
   #endif
   ${roomLightGLSL}
   if(vArtRole>10.5&&vArtRole<12.5&&artWorldNormal.y>.8){
    vec2 tile=vec2(vArtUv.x,(clamp(vArtUv.y,.004,.996)+step(11.5,vArtRole))*.5);
    vec2 floorLight=texture2D(uCottageFloor,tile).rg;
    vec3 windowFill=mix(vec3(.57,.56,.55),vec3(1.13,1.21,1.28),floorLight.g);
    outgoingLight*=floorLight.r*windowFill;
   }
   if(uArtDebug>.5&&uArtDebug<1.5)outgoingLight=artWorldNormal*.5+.5;
   else if(uArtDebug>1.5&&uArtDebug<2.5)outgoingLight=vec3(pow(clamp(artRough,0.,1.),2.2));`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
   if(uArtDebug>.5&&uArtDebug<1.5)gl_FragColor=vec4(artWorldNormal*.5+.5,1.);
   else if(uArtDebug>1.5&&uArtDebug<2.5)gl_FragColor=vec4(vec3(clamp(artRough,0.,1.)),1.);`);
 };
 material.customProgramCacheKey=()=>previousKey()+'-pbr-r10-v9';
 return material;
}

const wetRippleGLSL=`
vec2 wetRippleLayer(vec2 p,float t){
 vec2 id=floor(p),f=fract(p)-.5;
 float n=artHash(id),n2=artHash(id+31.7);
 float ph=fract(t+n);
 vec2 c=(vec2(n,n2)-.5)*.5;
 vec2 d=f-c;float r=length(d);
 float R=ph*.42;
 float x=(r-R)*14.;
 float wave=sin(x*1.6)*exp(-x*x*.35)*(1.-ph)*(1.-ph)*step(.05,ph);
 return (r>1e-4?d/r:vec2(0.))*wave;
}
vec2 wetRainSlope(vec2 p,float t){
 vec2 g=wetRippleLayer(p*1.9,t*1.05)*.8;
 g+=wetRippleLayer(p*3.1+7.3,t*1.28+.37)*.5;
 g+=wetRippleLayer(p*1.2+3.1,t*.88+.71)*.85;
 return g;
}
`;

export function createWetCityMaterial(kind='road'){
 const isRoad=kind==='road';
 const material=new T.MeshStandardMaterial({
  color:isRoad?0x4c5156:0x7e837e,
  roughness:isRoad?.68:.80,
  metalness:0,
  envMapIntensity:isRoad?.46:.44,
 });
 material.userData.artDebug=artDetailDebug;
 const {minX:ox,minZ:oz}={minX:CITY_GROUND.originX,minZ:CITY_GROUND.originZ};
 const spacing=CITY_GROUND.spacing;
 material.onBeforeCompile=function(shader){
  attachDetailUniforms(shader);
  shader.uniforms.uLampPosRad=lampUniforms.posRad;
  shader.uniforms.uLampColorInt=lampUniforms.colorInt;
  shader.uniforms.uLampCount=lampUniforms.count;
  shader.uniforms.uContactCasters=contactCasterUniforms.casters;
  shader.uniforms.uContactCount=contactCasterUniforms.count;
  shader.uniforms.uFootPos=contactCasterUniforms.footPos;
  shader.uniforms.uFootDir=contactCasterUniforms.footDir;
  shader.uniforms.uFootCount=contactCasterUniforms.footCount;
  const set=isRoad?pbrTextures.asphalt:pbrTextures.concrete;
  shader.uniforms.uCityD=set.diff;
  shader.uniforms.uCityN=set.nor;
  shader.uniforms.uCityA=set.arm;
  shader.uniforms.tRefl=planarReflUniforms.tRefl;
  shader.uniforms.tReflBlur=planarReflUniforms.tReflBlur;
  shader.uniforms.uReflMatrix=planarReflUniforms.uReflMatrix;
  shader.uniforms.uReflTime=planarReflUniforms.uReflTime;
  shader.uniforms.uReflEnabled=planarReflUniforms.uReflEnabled;
  shader.uniforms.uReflPlane=planarReflUniforms.uReflPlane;

  shader.vertexShader='varying vec3 vPad;uniform mat4 uReflMatrix;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;\nvarying vec4 vReflUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   mat4 cityM=modelMatrix;
   #ifdef USE_INSTANCING
    cityM=modelMatrix*instanceMatrix;
   #endif
   vec4 cityWp=cityM*vec4(position,1.);
   vWPos=cityWp.xyz;
   vPad=vec3(cityWp.x-cityM[3].x,cityM[3].y,cityWp.z-cityM[3].z);
   vWNorm=normalize(mat3(cityM)*normal);
   vReflUv=uReflMatrix*cityWp;`);

  shader.uniforms.uWetSurfaceResponse=wetSurfaceResponse;
  shader.uniforms.tInfected=planarReflUniforms.tInfected;
  shader.uniforms.uInfectedMatrix=planarReflUniforms.uInfectedMatrix;
  shader.uniforms.uInfectedVisible=planarReflUniforms.uInfectedVisible;
  shader.fragmentShader=`uniform sampler2D uCityD,uCityN,uCityA,tRefl,tReflBlur;
uniform vec4 uLampPosRad[12];uniform vec3 uLampColorInt[12];uniform int uLampCount;
uniform vec4 uContactCasters[8];uniform int uContactCount;
uniform vec4 uFootPos[8];uniform vec4 uFootDir[8];uniform int uFootCount;
uniform float uReflTime,uReflEnabled,uReflPlane,uWetSurfaceResponse,uInfectedVisible;
uniform sampler2D tInfected;
uniform mat4 uInfectedMatrix;
varying vec3 vPad;
varying vec3 vWPos;
varying vec3 vWNorm;
varying vec4 vReflUv;\n`+DETAIL_PARS+noise+wetRippleGLSL+footContactGLSL+shader.fragmentShader;

  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 wN=normalize(vWNorm);
   float wUp=step(.7,abs(wN.y));
   vec2 wp=vWPos.xz;
   float wDist=length(cameraPosition-vWPos);
   float wPuddle=0.,wDamp=0.,wRough=.76;
   vec3 wWorldN=wN;
   vec2 rSlope=vec2(0.);
   vec2 cityUv=artDetailUv(vWPos,wN)*(${isRoad?'.52':'.28'});
   vec4 pD=texture2D(uCityD,cityUv),pN=texture2D(uCityN,cityUv),pA=texture2D(uCityA,cityUv);
   float pLum=dot(pD.rgb,vec3(.333));
   float rx=mod(wp.x-(${ox.toFixed(1)})+${(spacing*.5).toFixed(1)},${spacing.toFixed(1)})-${(spacing*.5).toFixed(1)};
   float rz=mod(wp.y-(${oz.toFixed(1)})+${(spacing*.5).toFixed(1)},${spacing.toFixed(1)})-${(spacing*.5).toFixed(1)};
   ${isRoad?`
   // Multi-scale crisp mineral asphalt aggregate & fine stones (kills smooth clay)
   float grit1=artNoise(wp*8.5),grit2=artNoise(wp*19.5),grit3=artNoise(wp*42.0);
   float stoneGrain=grit1*.48+grit2*.34+grit3*.18;
   float wear=artField(wp*.085),rep=smoothstep(.70,.84,artNoise(wp*.09));
   float crack=smoothstep(.80,.94,1.-abs(artNoise(wp*1.55+vec2(artField(wp*.42),artField(wp*.42+5.2))*.75)*2.-1.));
   float onNS=1.-smoothstep(6.2,7.6,abs(rx)),onEW=1.-smoothstep(6.2,7.6,abs(rz));
   float laneNS=max(1.-smoothstep(.20,.54,abs(abs(rx)-2.15)),1.-smoothstep(.20,.54,abs(abs(rx)-3.65)))*onNS;
   float laneEW=max(1.-smoothstep(.20,.54,abs(abs(rz)-2.15)),1.-smoothstep(.20,.54,abs(abs(rz)-3.65)))*onEW;
   // R63 physically-based wet asphalt: gritty cool-charcoal mineral road broken
   // by crisp multi-scale organic standing puddles pooled in micro-depressions.
   vec2 warp=wp+vec2(artField(wp*.085+.5)-.5,artField(wp*.085+3.7)-.5)*5.8;
   float basin=artField(warp*.17)*.50+artField(wp*.46+vec2(4.3,-2.1))*.32+artNoise(wp*1.35)*.18;
   float microH=(pA.g-.5)*.14+(stoneGrain-.5)*.11;
   float tracks=clamp(max(laneNS,laneEW)*(.45+.55*artNoise(warp*.14)),0.,1.);
   // The road crown drains towards each gutter. At junctions keep
   // the highest ridge dry except where compacted tracks cross it.
   float roadOffset=min(abs(rx),abs(rz));
   float gutter=smoothstep(4.45,6.93,roadOffset);
   float crown=(1.-smoothstep(.35,2.64,roadOffset))*(1.-.76*tracks);
   float curbNear=.099*gutter-.054*crown;
   float wheelGrit=tracks*(stoneGrain-.5)*.17;
   float pField=basin+tracks*.091+curbNear-microH-wheelGrit;
   wDamp=wUp*smoothstep(.18,.40,pField);
   // R70: puddles are discontinuous pockets trapped in ruts and low basins,
   // not a citywide mirror sheet. Keep the broad damp halo but reserve the
   // mirror/roughness collapse for the upper tail of the depression field.
   wPuddle=wUp*smoothstep(.535,.665,pField);
   float grainFade=(1.-smoothstep(10.,36.,wDist))*(1.-smoothstep(.08,.30,length(fwidth(wp))));
   float grainMod=mix(1.,.74+stoneGrain*.48-crack*.24,grainFade);
   diffuseColor.rgb*=mix(.82,1.14,wear)*grainMod*(1.-rep*.10)*mix(.72,1.28,pLum);
   // Keep the actual granite flecks visible in the dark binder.
   // pD is a linear scan. Its dark values contain most of the contrast.
   float grit=smoothstep(.017,.19,pLum);
   vec3 chips=mix(vec3(.032,.030,.026),vec3(.183,.165,.135),grit);
   float polish=(.43+.63*stoneGrain+.36*wear)*(1.-.43*crack*grainFade);
   diffuseColor.rgb=mix(diffuseColor.rgb,chips*polish,.57*wUp);
   diffuseColor.rgb*=1.-tracks*.19;
   // Lay the markings into the scanned asphalt so paint, grit, shadows
   // and puddles share a surface. Fold the two street axes at junctions.
   vec2 metres=abs(vec2(rx,rz)),pixel=max(fwidth(wp),vec2(.001));
   vec2 way=mix(metres,metres.yx,step(metres.y,metres.x));
   vec2 px=mix(pixel,pixel.yx,step(metres.y,metres.x));
   vec2 limits=vec2(${(ox+spacing*10).toFixed(1)},${(oz+spacing*12).toFixed(1)});
   vec2 left=wp-vec2(${ox.toFixed(1)},${oz.toFixed(1)});
   float street=step(-7.48,min(min(left.x,left.y),min(limits.x-wp.x,limits.y-wp.y)))*wUp;
   float aaLine=clamp(px.x*.65,.003,.15);
   float aaEnd=clamp(px.y*.53,.005,.61);
   float stripeEdge=(stoneGrain-.5)*.102*grainFade;
   float dash=abs(mod(way.y+3.,9.5)-4.75);
   float line=(1.-smoothstep(.069-aaLine,.069+aaLine,way.x+stripeEdge))
             *(1.-smoothstep(1.78-aaEnd,1.78+aaEnd,dash))*smoothstep(12.38,12.58,way.y);
   float stripe=abs(mod(way.x+.63,1.26)-.63);
   float crossing=(1.-smoothstep(.295-aaLine,.295+aaLine,stripe+stripeEdge))
                  *(1.-smoothstep(1.42-aaEnd,1.42+aaEnd,abs(way.y-9.76)+stripeEdge))
                  *(1.-smoothstep(5.45,5.80,way.x));
   float traffic=abs(rx)<abs(rz)?rx*rz:-rx*rz;
   float stopLine=step(0.,traffic)*smoothstep(.19,.23,way.x)*(1.-smoothstep(5.5,5.7,way.x))
                  *(1.-smoothstep(.157-aaEnd,.157+aaEnd,abs(way.y-12.08)+stripeEdge));
   float abrasion=grit1*.38+stoneGrain*.26+grit2*.16+wear*.2;
   float tooth=smoothstep(.26,.48,abrasion-.10*tracks-.14*crack);
   float paint=max(line,max(crossing,stopLine))*street*(.32+.66*tooth)*(.94-.36*tracks);
   vec3 dye=mix(vec3(.67,.63,.52),vec3(.76,.473,.134),line);
   diffuseColor.rgb=mix(diffuseColor.rgb,dye*(.51+.51*grit),paint);
   // Interrupted parallel parking tees. Use the same road coordinates,
   // wear field and derivative footprint as the crossing paint.
   float bayEdge=abs(mod(way.y-14.+3.,6.)-3.);
   float apron=smoothstep(13.75,14.05,way.y)*(1.-smoothstep(37.94,38.,way.y));
   float tee=(1.-smoothstep(.054-aaLine,.054+aaLine,abs(way.x-4.88)+stripeEdge))*
             (1.-smoothstep(.56-aaEnd,.56+aaEnd,bayEdge));
   float tick=(1.-smoothstep(.051-aaEnd,.051+aaEnd,bayEdge+stripeEdge))*
              smoothstep(4.79,4.93,way.x)*(1.-smoothstep(5.83,6.08,way.x));
   float shoulder=max(tee,tick)*apron*(1.-smoothstep(.08,.31,aaEnd));
   float parkPaint=shoulder*street*tooth*(.87-.36*tracks);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.575,.551,.463)*(.55+.45*grit),parkPaint);
   // A damp sweep of grit and tannin follows the curb, collecting before
   // the drains. Do not carry the dark strip through the intersection.
   float wash=smoothstep(6.59,7.53,way.x+.37*(grit1-.5)+.57*(wear-.5))*
              smoothstep(8.32,10.,way.y)*street;
   diffuseColor.rgb*=1.-.54*wash;
   float drift=wash*smoothstep(.56,.84,grit2*.72+grit1*.28)*grainFade;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.143,.052)*(.47+.71*grit3),drift);
   // Recessed drain with an iron perimeter and daylight between slats.
   vec2 grate=abs(way-vec2(7.15,13.2));
   float rim=1.-smoothstep(.96,1.03,max(grate.x/.296,grate.y/.56));
   float slots=step(grate.x,.227)*step(grate.y,.47)*smoothstep(.033,.045,abs(fract(way.y*10.)-.5)*.1);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.042,.04)*(.18+.84*slots),rim*street*grainFade);
   diffuseColor.rgb*=mix(1.,mix(.74,.82,uWetSurfaceResponse),wDamp)*mix(1.,.36,wPuddle);
   wRough=clamp(.64+(pA.g-.5)*.50+(stoneGrain-.5)*.26*grainFade,.40,.94);
   wRough=mix(wRough,clamp(mix(.52,.58,uWetSurfaceResponse)+(pA.g-.5)*.34+(stoneGrain-.5)*.18*grainFade,.34,.78),wDamp);
   wRough=mix(wRough,.055,wPuddle);
   `:`
   // The heavy crane pads use large concrete pours on a 65 cm rise.
   // Keep these damp but out of the road-plane mirror below the deck.
   float craneDeck=step(14.25,vPad.y);
   vec2 slab=mix(wp*.6,(vPad.xz+vec2(14.,22.5))/vec2(4.,5.),craneDeck);
   slab.x+=mod(floor(slab.y),2.)*.5*(1.-craneDeck);
   vec2 sf=fract(slab),saa=max(fwidth(slab),vec2(.012));
   float joint=max(1.-smoothstep(.018,.018+saa.x,sf.x),1.-smoothstep(.022,.022+saa.y,sf.y));
   joint*=mix(1.,.65*wUp,craneDeck);
   float curbWear=(abs(rx)<8.25||abs(rz)<8.25)?.82:1.;
   float slabTilt=(artHash(floor(slab))-.5)*.14;
   float walkNoise=artField(wp*.088+vec2(4.1,1.7))*.58+artNoise(wp*.28)*.28+artNoise(wp*.68)*.14-slabTilt;
   float curbPool=(abs(rx)<9.4||abs(rz)<9.4)?.06:0.;
   wDamp=wUp*smoothstep(.30,.56,walkNoise+curbPool);
   wPuddle=wUp*smoothstep(.64,.74,walkNoise+curbPool)*(1.-craneDeck);
   diffuseColor.rgb*=mix(.84,1.,curbWear)*(.78+.12*artHash(floor(slab))-.22*joint)*mix(.80,1.22,pLum);
   // Water spreads from recessed edges, with cooler damp concrete
   // and lighter chipped aggregate on the raised lip.
   vec2 seam=min(sf,1.-sf);
   float pores=artNoise(wp*12.1),run=artNoise(wp*2.25);
   float edgeWet=(1.-smoothstep(.015,.125,min(seam.x,seam.y)+.054*(run-.5)))*wUp;
   vec3 dryStone=vec3(.89,.95,1.04)*(.89+.21*run+.15*(pores-.5));
   diffuseColor.rgb*=mix(vec3(1.),dryStone,wUp*(1.-smoothstep(12.,32.,wDist)));
   diffuseColor.rgb*=1.-edgeWet*.16;
   wDamp=max(wDamp,edgeWet*.46);
   if(wUp<.5)diffuseColor.rgb*=.72;
   if(craneDeck>.5){
    // Abraded safety paint on the drop edge. Continue the concrete
    // aggregate down the riser with runoff and a dark damp foot.
    vec2 inset=vec2(14.,22.5)-abs(vPad.xz);
    float lip=min(inset.x,inset.y);
    float h=vWPos.y-vPad.y;
    float runAlong=inset.x<inset.y?vPad.z:vPad.x;
    vec2 edgeUv=vec2(runAlong,wUp>.5?lip:h);
    float salt=artNoise(edgeUv*vec2(17.,11.))*.63+artNoise(edgeUv*59.)*.37;
    float stripe=wUp>.5?abs(lip-.135):abs(h-.24);
    float paint=(1.-smoothstep(.054,.087,stripe))*smoothstep(.26,.58,salt);
    float drip=artNoise(edgeUv*vec2(6.,.77));
    float edgeAO=mix(.58,1.,smoothstep(-.29,.04,h));
    diffuseColor.rgb*=mix((.93+.62*drip+.34*salt)*edgeAO,1.19,wUp);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.295,.055)*(.65+.49*salt),paint*.81);
   }
   diffuseColor.rgb*=mix(1.,.76,wDamp)*mix(1.,.50,wPuddle);
   wRough=clamp(.66+(pA.g-.5)*.64,.38,.96);
   wRough=mix(wRough,clamp(.48+(pA.g-.5)*.40,.30,.72),wDamp);
   wRough=mix(wRough,.08,wPuddle);
   `}
   wWorldN=artApplyDetail(wWorldN,pN,${isRoad?'1.32':'1.35'}*(1.-wPuddle*.94));
   ${isRoad?`
   float pebbleFade=(1.-smoothstep(8.,26.,wDist))*(1.-smoothstep(.04,.16,length(fwidth(wp))))*(1.-wPuddle*.95)*wUp;
   if(pebbleFade>.01){
    vec2 rotUv=mat2(.8,-.6,.6,.8)*cityUv*2.35;
    vec4 pN2=texture2D(uCityN,rotUv);
    wWorldN=artApplyDetail(wWorldN,pN2,.78*pebbleFade);
   }
   `:''}
   float ripFade=(1.-smoothstep(16.,46.,wDist))*(1.-smoothstep(.08,.28,length(fwidth(wp))));
   rSlope=wetRainSlope(wp,uReflTime)*wPuddle*ripFade*.028;
   wWorldN=normalize(mix(wWorldN,normalize(vec3(-rSlope.x,1.,-rSlope.y)),wPuddle*.93));
   wN=wWorldN;
  `);

  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(wRough,.04,1.);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize((viewMatrix*vec4(wN,0.)).xyz);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   // R63 glare separation: damp mineral asphalt stays matte-gritty instead of
   // catching a continuous gray IBL band; standing puddles stay mirror-crisp.
   vec3 cSpec=reflectedLight.directSpecular;
   float cSpecMax=max(max(cSpec.r,cSpec.g),cSpec.b);
   reflectedLight.directSpecular=(cSpec/(1.+cSpecMax*1.75))*vec3(.96,.88,.80)*mix(.38,1.,wPuddle);
   vec3 cIndSpec=reflectedLight.indirectSpecular;
   float cIndMax=max(max(cIndSpec.r,cIndSpec.g),cIndSpec.b);
   reflectedLight.indirectSpecular=(cIndSpec/(1.+cIndMax*1.55))*vec3(.88,.86,.84)*mix(.20,.88,wPuddle);
  `);
  const outTarget='vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
  shader.fragmentShader=shader.fragmentShader.replace(outTarget,`${outTarget}
   // R63 cool-charcoal mineral dusk bounce + physical lamp-local warm amber
   // puddle reflection streaks (derivative-safe, zero coordinate moire).
   vec2 cShadowDir=vec2(.84,-.54);
   float cBestLamp=0.;
   outgoingLight+=diffuseColor.rgb*vec3(.074,.080,.090)*wUp*(1.-wPuddle*.64);
   ${isRoad?`
    // Broad sky return on damp aggregate is separated from the
    // sharper mirror image, which is confined to the deepest water.
    float glancing=1.-saturate(dot(normal,normalize(vViewPosition)));
    float skim=wDamp*(1.-wPuddle)*glancing*glancing;
    outgoingLight+=vec3(.024,.029,.032)*skim*(.39+.82*stoneGrain);
   `:''}
   {
    vec3 cLampD=vec3(0.),cLampS=vec3(0.),cPuddleAmber=vec3(0.);
    vec3 cVW=normalize(cameraPosition-vWPos);
    float cNoV=clamp(dot(wN,cVW),0.,1.);
    float cFres=0.06+0.94*pow(1.-cNoV,3.6);
    vec3 cReflDir=reflect(-cVW,wN);
    vec2 rXZ=normalize(cReflDir.xz+vec2(1e-5));
    for(int li=0;li<12;li++){
     if(li>=uLampCount)break;
     vec3 lp=uLampPosRad[li].xyz;float lr=uLampPosRad[li].w;
     vec3 ld=lp-vWPos;
     float d2=dot(ld.xz,ld.xz)+24.;float d=sqrt(d2);
     float dr=saturate(1.-pow(d/lr,4.));float atten=dr*dr/(d2+1.);
     if(atten<.0004)continue;
     float hl=length(ld.xz);
     if(atten>cBestLamp){
      cBestLamp=atten;
      if(hl>.05)cShadowDir=-ld.xz/hl;
     }
     // Only a nearby lamp casts a distinct shadow. Trace from the pavement
     // toward that lamp through the ankle and lower shin. Keep sky return,
     // reflections and other lamps independent of this light's visibility.
     if(uFootCount>0&&wUp>.5&&wDist<18.&&d2<100.&&ld.y>1.){
      vec2 slope=ld.xz/ld.y;
      float block=0.;
      for(int fi=0;fi<8;fi++){
       if(fi>=uFootCount)break;
       vec4 sole=uFootPos[fi];
       vec3 delta=sole.xyz-vWPos;
       if(abs(delta.y)>.24||dot(delta.xz,delta.xz)>2.25)continue;
       vec2 ankle=delta.xz-uFootDir[fi].xy*.062;
       float bottom=max(0.,delta.y+sole.w+.045);
       float h=clamp(dot(ankle,slope)/max(dot(slope,slope),.0001),bottom,bottom+.64);
       float penumbra=.032+.17*h;
       float shade=1.-smoothstep(.045,.09+penumbra,length(ankle-slope*h));
       block=max(block,shade*(1.-smoothstep(.23,.74,h-bottom)));
      }
      atten*=1.-.86*block*(1.-smoothstep(10.,18.,wDist))*(1.-smoothstep(60.,100.,d2));
     }
     vec3 ldir=ld/max(d,.001);
     float ndl=saturate(dot(wN,ldir));
     cLampD+=uLampColorInt[li]*atten*ndl;
     vec3 lh=normalize(cVW+ldir);
     // Damp gritty asphalt catches restrained warm mineral sheen (no orange wash)
     float dampSp=pow(saturate(dot(wN,lh)),28.)*wDamp*(1.-wPuddle)*.22;
     cLampS+=uLampColorInt[li]*min(atten*dampSp,.42);
     // Standing puddles reflect warm golden-amber strictly along the physical
     // lamp reflection corridor, broken organically by rain-rippled wN + soft
     // lamp-local water variation (zero absolute-coord sine moire).
     vec2 lXZ=ld.xz/max(hl,.05);
     float hAlign=pow(saturate(dot(rXZ,lXZ)),22.);
     float vAlign=exp(-pow((cReflDir.y-ldir.y)*2.5,2.0));
     vec2 lpLocal=vWPos.xz-lp.xz;
     float ripVar=.49+.51*artNoise(lpLocal*1.8+vec2(0.,uReflTime*.45));
     float pudTight=pow(saturate(dot(wN,lh)),95.)*1.45;
     float pudRibbon=hAlign*vAlign*(.38+.62*cFres)*ripVar*1.95;
     cPuddleAmber+=uLampColorInt[li]*min(atten*(pudTight+pudRibbon),2.15)*wPuddle*wUp;
    }
    outgoingLight+=cLampD*diffuseColor.rgb*1.12;
    outgoingLight+=cLampS*vec3(1.,.72,.40)*.68;
    outgoingLight+=cPuddleAmber*vec3(1.,.62,.22)*1.28;
   }
   if(uArtDebug>.5&&uArtDebug<1.5)outgoingLight=wN*.5+.5;
   else if(uArtDebug>1.5&&uArtDebug<2.5)outgoingLight=vec3(pow(clamp(wRough,0.,1.),2.2));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 cGround=evalFootGrounding(vWPos,cShadowDir,wPuddle);
   float cContactAO=cGround.x;
   float cReflAO=cGround.y;
   if(wUp>.5&&uReflPlane>1.&&uReflEnabled>.5&&uArtDebug<.5){
    vec2 ruv=vReflUv.xy/max(vReflUv.w,1e-4);
    vec2 gJit=(wN.xz)*(0.044*wPuddle+0.008);
    vec2 uvSharp=clamp(ruv+gJit,0.002,0.998);
    vec2 uvBlur=clamp(ruv+gJit*0.45,0.002,0.998);
    vec2 aa=vec2(.0016,.0028);
    vec3 rSharp=(texture2D(tRefl,clamp(uvSharp+vec2(aa.x,aa.y),0.002,0.998)).rgb+texture2D(tRefl,clamp(uvSharp+vec2(-aa.x,aa.y),0.002,0.998)).rgb+texture2D(tRefl,clamp(uvSharp+vec2(aa.x,-aa.y),0.002,0.998)).rgb+texture2D(tRefl,clamp(uvSharp+vec2(-aa.x,-aa.y),0.002,0.998)).rgb)*.25;
    vec3 rBlur=texture2D(tReflBlur,uvBlur).rgb;
    vec3 rCol=mix(rBlur,rSharp,smoothstep(.12,.68,wPuddle)*.88);
    rCol*=vec3(.91,.96,1.);
    float rPeak=max(max(rCol.r,rCol.g),rCol.b);
    rCol=rCol/(1.+rPeak*.93);
    vec3 rV=normalize(vViewPosition);
    float NoV=clamp(dot(normal,rV),0.,1.);
    float fres=0.05+0.85*pow(1.-NoV,4.0);
    float dFade=1.-smoothstep(85.,230.,wDist);
    // Crisp reflections live strictly inside standing puddles; damp asphalt
    // keeps its gritty charcoal mineral texture without a gray glare sheet.
    float reflAmt=mix(${isRoad?'mix(.012,.009,uWetSurfaceResponse)':'.012'},${isRoad?'.72':'.54'},wPuddle)*mix(.28,1.,fres)*dFade;
    reflAmt*=cReflAO;
    outgoingLight=outgoingLight*(1.-reflAmt*.50)+rCol*reflAmt;
    if(uInfectedVisible>.5&&wDist<24.){
      vec4 projected=uInfectedMatrix*vec4(vWPos,1.);
      vec2 actorUV=projected.xy/max(projected.w,.001);
      actorUV+=gJit*.72+rSlope*.085;
      if(projected.w>0.&&all(greaterThan(actorUV,vec2(0.)))&&all(lessThan(actorUV,vec2(1.)))){
        vec4 silhouette=texture2D(tInfected,actorUV);
        float weight=silhouette.a*wPuddle*(.33+.39*fres)*(1.-min(.32,length(rSlope)*4.))*(1.-smoothstep(14.,24.,wDist));
        outgoingLight=mix(outgoingLight,silhouette.rgb,weight);
      }
    }
   }
   outgoingLight*=cContactAO;
   #include <opaque_fragment>
   if(uArtDebug>.5&&uArtDebug<1.5)gl_FragColor=vec4(wN*.5+.5,1.);
   else if(uArtDebug>1.5&&uArtDebug<2.5)gl_FragColor=vec4(vec3(clamp(wRough,0.,1.)),1.);
  `);
 };
 material.customProgramCacheKey=()=>`blackwater-wet-city-${kind}-v6`;
 return material;
}

export const skyNoise=noise;

export function paintBridge(material,finish){
 const previous=material.onBeforeCompile;
 const previousKey=material.customProgramCacheKey?material.customProgramCacheKey.bind(material):()=>'';
 material.customProgramCacheKey=()=>previousKey()+`-blackwater-bridge-${finish}-v3`;
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);
  shader.vertexShader='varying vec3 vBridge;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBridge=position;');
  shader.fragmentShader='varying vec3 vBridge;\n'+noise+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',toonLambertChunk);
  const detail=finish==='asphalt'?`
   vec2 p=vBridge.xz;
   float wear=artField(p*vec2(.2,.68));
   float grain=artNoise(p*3.7)*(1.-smoothstep(.16,.48,length(fwidth(p))));
   float tracked=1.-smoothstep(.35,1.5,abs(abs(p.y)-3.8));
   float bridgeTracks=1.-smoothstep(.18,.52,abs(abs(p.y)-2.4));
   float repair=smoothstep(.71,.79,artField(p*vec2(.14,.38)));
   float bridgeWet=clamp(smoothstep(.34,.68,artField(p*.048))+bridgeTracks*.22,0.,1.);
   diffuseColor.rgb*=(.66+wear*.20+grain*.10+tracked*.12-repair*.18-bridgeTracks*.16)*(1.-bridgeWet*.28);
  `:`
   vec2 p=vec2(vBridge.x,vBridge.z+vBridge.y*2.);
   float stain=artField(p*vec2(.25,.39));
   float runoff=artNoise(vec2(p.x*.93,p.y*.12));
   float joint=1.-smoothstep(.012,.012+max(.006,fwidth(p.x)*.1),abs(fract(p.x*.1)-.5));
   diffuseColor.rgb*=.72+stain*.24-smoothstep(.56,.80,runoff)*.20-joint*.14;
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+detail);
  if(finish==='asphalt'){
   shader.fragmentShader=shader.fragmentShader.replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',`vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
    vec3 bV=normalize(vViewPosition);
    float bFres=pow(1.-saturate(dot(normal,bV)),4.2);
    float bWet=smoothstep(.34,.68,artField(vBridge.xz*.048));
    outgoingLight+=vec3(.38,.48,.54)*bFres*bWet*.18;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
    float bDist=length(cameraPosition-vBridge);
    gl_FragColor.a=.82-clamp(bWet*(1.-smoothstep(90.,220.,bDist)),0.,1.)*.42;`);
  }
 };
 material.needsUpdate=true;
}
