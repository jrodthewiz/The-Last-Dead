import * as THREE from '../../vendor/three.module.js';
import {clone as cloneSkeleton} from '../../vendor/utils/SkeletonUtils.js';
import {installViewmodelDepthBoundary} from './viewmodel-depth.js';
import {FIRST_PERSON_HOLD_POSES} from './viewmodel-hold-poses.js';
import {FPS_GRIP_PROFILES} from './fps-grip-profiles.js';

export const FPS_ARM_REVISION=5;
export const FPS_ARM_URL=new URL('./fps-arms-v5.glb',import.meta.url).href;
const clamp=THREE.MathUtils.clamp;

function garmentEnvelope(rig,name,side,upper,lower){
 const mesh=rig.getObjectByName(`FPSSleeve_${name}_${side}`),elbow=lower.getWorldPosition(new THREE.Vector3()),axis=upper.getWorldPosition(new THREE.Vector3()).sub(elbow),length=axis.length();axis.normalize();
 const point=new THREE.Vector3(),vertices=[];let reach=0;
 mesh.updateMatrixWorld(true);mesh.skeleton.update();
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).sub(elbow);vertices.push(point.clone());reach=Math.max(reach,point.dot(axis));}
 let radius=0;
 for(const p of vertices)if(p.dot(axis)>reach-.03)radius=Math.max(radius,p.clone().addScaledVector(axis,-p.dot(axis)).length());
 return {garmentReach:(reach-.03)/length,capMargin:radius+.012};
}

function resources(root){
 const geometries=new Set(),materials=new Set();root.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of(Array.isArray(o.material)?o.material:[o.material]))materials.add(m);});
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();
}

function tailorCarrionGlove(mesh,hand,prefix){
 const geo=mesh.geometry,{position,skinIndex,skinWeight}=geo.attributes;
 const tailoring=new THREE.Float32BufferAttribute(new Float32Array(position.count*4),4);
 mesh.updateWorldMatrix(true,false);
 const joints=mesh.skeleton.bones.map(bone=>{
  if(!bone.name.startsWith(prefix))return null;
  const match=/^(Index|Middle|Ring|Little|Thumb)([012])$/.exec(bone.name.slice(prefix.length));
  if(bone!==hand&&!match)return null;
  bone.updateWorldMatrix(true,false);
  const local=bone.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const thumb=match?.[1]==='Thumb';
  if(thumb&&(match[2]==='0'||!prefix.endsWith('_left_')))return null;
  const segment=match?Number(match[2]):-1;
  const length=segment<0?1:segment===2?(match[1]==='Little'?.031:.036):bone.children[0].position.length();
  return {local,world:local.clone().invert(),length,segment,thumb};
 });
 const point=new THREE.Vector3(),p=new THREE.Vector3(),shift=new THREE.Vector3();
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i);
  shift.set(0,0,0);
  let section=0,across=0,outer=0,weight=0,wrist=0;
  for(let j=0;j<4;j++){
   const w=skinWeight.getComponent(i,j);
   if(!w)continue;
   const link=joints[skinIndex.getComponent(i,j)];
   if(!link)continue;
   const {local,world,length,segment,thumb}=link;
   p.copy(point).applyMatrix4(local);
   if(segment<0){
    wrist+=w*(1-THREE.MathUtils.smoothstep(p.y,.012,.084));
    continue;
   }
   const t=clamp(p.y/length,0,1),u=t+segment;
   const back=THREE.MathUtils.smoothstep(thumb?p.x:-p.z,-.003,.011);
   weight+=w;
   section+=w*u;
   across+=w*(thumb?(p.z+.006):p.x)/.014;
   outer+=w*back;
   if(thumb){
    const middle=segment===1;
    const lateral=middle?.54:.62,depth=middle?.84:.79;
    const center=middle?.015-.008*t:.006-.003*t;
    const radius=lateral*(p.x-.004)-depth*(p.z+center);
    const root=1-THREE.MathUtils.smoothstep(u,1.3,2.2);
    const joint=Math.exp(-(((u-2)/.22)**2));
    const taper=1-THREE.MathUtils.smoothstep(u,2.35,2.94);
    const span=Math.max(Math.hypot(p.x-.004,p.z+center),1e-5);
    const pad=length*.11*Math.sin(Math.PI*t)*Math.exp(-((span/(length*.85))**2));
    const bulge=(.24+.34*root+.14*joint+pad/span)*radius*taper;
    const fill=.92*THREE.MathUtils.smoothstep(u,1.29,1.83);
    p.x+=fill*(lateral*bulge+.007*root+.003*joint);
    p.z-=fill*depth*bulge;
    shift.addScaledVector(p.applyMatrix4(world).sub(point),w);
    continue;
   }
   const knuckle=Math.exp(-(((u-1)/.25)**2))+.75*Math.exp(-(((u-2)/.24)**2));
   const crease=Math.exp(-(((u-1.29)/.105)**2))+.75*Math.exp(-(((u-2.26)/.1)**2));
   const pad=THREE.MathUtils.smoothstep(u,.12,.68)*(1-THREE.MathUtils.smoothstep(u,2.22,2.95));
   p.x*=1+.15*knuckle+.065*pad-.11*crease;
   p.z-=back*(.0037*knuckle+.0018*pad-.0018*crease);
   shift.addScaledVector(p.applyMatrix4(world).sub(point),w);
  }
  point.add(shift);
  position.setXYZ(i,point.x,point.y,point.z);
  tailoring.setXYZW(i,section,across,outer,weight-wrist);
 }
 geo.setAttribute('gloveFit',tailoring);
 position.needsUpdate=true;
 geo.computeVertexNormals();geo.computeBoundingSphere();
 const leather=mesh.material;
 leather.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 gloveFit; varying vec4 glove;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nglove=gloveFit;');
  shader.fragmentShader='varying vec4 glove;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float finger=smoothstep(.55,.95,glove.w);
   float dorsal=clamp(glove.z,0.,1.)*finger;
   float bend=glove.x+.14*glove.y*glove.y+.035*sin(glove.x*4.+glove.y*3.);
   float section=fract(bend);
   float antialias=min(.2,max(.012,fwidth(bend)*.67));
   float fold=abs(section-.28);
   float crease=(1.-smoothstep(.025,.055+antialias,fold))*finger;
   float trim=abs(bend-1.48);
   float welt=(1.-smoothstep(.027,.053+antialias,trim))*dorsal;
   float stitch=(1.-smoothstep(.018,.036+antialias,trim))*(1.-smoothstep(.26,.48,abs(fract(glove.y*3.)-.5)))*dorsal*(1.-smoothstep(.05,.16,antialias));
   float cap=smoothstep(2.25,2.48,bend)*finger;
   float edge=1.-smoothstep(.025,.1+antialias,abs(glove.w+.3));
   float ridged=smoothstep(.48,.7,section)*(1.-smoothstep(.06,.28,abs(glove.y)*.28))*dorsal;
   #ifdef USE_ROUGHNESSMAP
   vec2 hideUV=vRoughnessMapUv*.25;
   #else
   vec2 hideUV=vec2(glove.x,glove.y)*.04;
   #endif
   float glove_detail=1.-smoothstep(.0007,.0027,length(fwidth(hideUV)));
   vec2 grainUV=hideUV*1720.;
   float glove_cell=sin(grainUV.x+.83*sin(grainUV.y))*sin(grainUV.y*1.23+.62*cos(grainUV.x));
   float glove_worn=clamp((roughnessFactor-.48)*1.8,-.5,.5);
   float glove_grain=glove_detail*glove_cell*.12+glove_worn*.21;
   float glove_web=(1.-finger)*smoothstep(-.95,-.2,glove.w);
   float glove_line=.152+glove.w*.085;
   float glove_aa=min(.009,max(.0004,fwidth(glove_line)));
   float padLine=abs(glove_line-.124);
   float glove_binding=glove_web*(1.-smoothstep(.002,.004+glove_aa,padLine));
   float glove_cord=glove_web*(1.-smoothstep(.0005,.001+glove_aa,abs(padLine-.005)))*(1.-smoothstep(.002,.005,glove_aa));
   float glove_thread=glove_cord*(1.-smoothstep(.22,.48,abs(fract(hideUV.x*158.)-.5)));
   float foldLight=finger*(1.-smoothstep(.08,.29,abs(section-.08)));
   float glove_piping=dorsal*(1.-smoothstep(.035,.095+antialias,abs(abs(glove.y)-.74)));
   diffuseColor.rgb=diffuseColor.rgb*1.26+vec3(.073,.056,.040);
   diffuseColor.rgb+=vec3(.074,.057,.039)*dorsal+vec3(.043,.033,.022)*(ridged+foldLight)+glove_web*vec3(.06,.050,.036);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.102,.085,.065),cap*.5);
   diffuseColor.rgb*=1.+glove_grain-.41*crease-.24*welt-.31*glove_binding-.18*glove_piping;
   diffuseColor.rgb+=vec3(.19,.145,.088)*(stitch+glove_thread)+vec3(.09,.069,.044)*edge;
   roughnessFactor=clamp(.46+.38*roughnessFactor+.1*cap-.1*welt+glove_grain*.28,.44,.94);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.65;');
 };
 leather.customProgramCacheKey=()=> 'carrion-stitched-leather-v3';
}

const CARRION_WRAP={
 left:{
  Index:[[.021,-.115,-.422],[.079,-.096,-.425],[.085,-.056,-.428],[.080,-.018,-.430]],
  Middle:[[.014,-.117,-.465],[.078,-.097,-.466],[.087,-.054,-.468],[.081,-.012,-.479]],
  Ring:[[.018,-.118,-.506],[.078,-.099,-.508],[.086,-.059,-.515],[.080,-.024,-.528]],
  Little:[[.033,-.114,-.547],[.079,-.100,-.550],[.085,-.069,-.557],[.078,-.039,-.578]]
 },
 right:{
  Middle:[[.015,-.201,.228],[-.050,-.211,.211],[-.055,-.207,.167],[-.046,-.203,.130]],
  Ring:[[.008,-.242,.222],[-.052,-.250,.201],[-.055,-.247,.162],[-.044,-.240,.122]],
  Little:[[-.003,-.281,.214],[-.047,-.298,.193],[-.050,-.295,.162],[-.039,-.283,.129]]
 }
};
function fitCarrionDigits(rig,prefix,side,group,grip,offset){
 const frame=offset.clone().invert().multiply(grip.matrixWorld.clone().invert()).multiply(group.matrixWorld);
 return Object.entries(CARRION_WRAP[side]).map(([key,points])=>{
  const targets=points.map(point=>new THREE.Vector3(...point).applyMatrix4(frame));
  const bones=[0,1,2].map(i=>rig.getObjectByName(prefix+key+i));
  const basis=new THREE.Matrix4();
  const rotations=bones.map((bone,i)=>{
   const position=i?bone.position:targets[0];
   const direction=targets[i+1].clone().applyMatrix4(basis.clone().invert()).sub(position).normalize();
   const from=new THREE.Vector3(0,1,0).applyQuaternion(bone.quaternion);
   const rotation=new THREE.Quaternion().setFromUnitVectors(from,direction).multiply(bone.quaternion).normalize();
   basis.multiply(new THREE.Matrix4().compose(position,rotation,bone.scale));
   return rotation;
  });
  return {bones,rotations,base:targets[0]};
 });
}
const CARRION_THUMB=[[-.105,-.073,.084],[-.08,.012,.01],[-.062,.018,-.025]];
function fitGloveCuff(mesh,hand,knuckle,fit=null){
 const local=bone=>mesh.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
 const origin=local(hand),axis=local(knuckle).sub(origin),length=axis.length();
 if(length<1e-6)return;
 axis.normalize();
 const v=new THREE.Vector3(),center=new THREE.Vector3(),geo=mesh.geometry,p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).sub(origin);
  const distance=v.dot(axis),t=distance/length;
  if(t<-.65||t>.87)continue;
  const pad=THREE.MathUtils.smoothstep(t,-.65,-.14)*(1-THREE.MathUtils.smoothstep(t,.1,.87));
  center.copy(axis).multiplyScalar(distance);
  v.sub(center).multiplyScalar(1+.36*pad).add(center).add(origin);
  p.setXYZ(i,v.x,v.y,v.z);
 }
  if(fit){
   const toGrip=fit.clone().multiply(hand.matrixWorld.clone().invert()).multiply(mesh.matrixWorld),fromGrip=toGrip.clone().invert();
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(toGrip);
    const distance=Math.hypot((v.x+.115)/.063,(v.y+.065)/.089,(v.z-.077)/.093);
    if(distance>=1)continue;
    const volume=1-THREE.MathUtils.smoothstep(distance,0,1);
    v.y+=.054*volume;
    v.x-=.009*volume;
    v.applyMatrix4(fromGrip);
    p.setXYZ(i,v.x,v.y,v.z);
   }
  }
 p.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
}
export function installFPSArms(renderer,asset){
 const sources=renderer.weaponGroups.map((g,i)=>{
  const sourceIndex=renderer.fpsSourceIndices?.[i]??i,name=FIRST_PERSON_HOLD_POSES[sourceIndex].name,source=asset.scene.getObjectByName('FPSRig_'+name);
  if(!source)throw new Error('Missing Blender FPS rig: '+name);
  const clips=asset.animations.filter(c=>c.name.startsWith(name+'/'));
  const phases=['idle','walk','draw',sourceIndex<6?'fire':'strike'];
  if(clips.length!==phases.length||!phases.every(phase=>clips.filter(c=>c.name===name+'/'+phase).length===1)||!clips.every(c=>Number.isFinite(c.duration)&&c.duration>0&&c.tracks.some(t=>t.name.startsWith('FPS_')&&t.name.endsWith('.quaternion')))||!clips.some(c=>c.tracks.some(t=>t.name.includes('Index')&&t.name.endsWith('.quaternion'))))throw new Error('Missing articulated FPS actions: '+name);
  return {name,source,clips,sourceIndex};
 });
 let arms=0;
 for(const [index,group]of renderer.weaponGroups.entries()){
  const {name,source,clips,sourceIndex}=sources[index],rig=cloneSkeleton(source),owned=new Map();
  rig.name='AnimatedFPS_'+name;rig.traverse(o=>{
   o.layers.set(1);o.userData.viewmodelArm=true;o.userData.weaponBatchIgnore=true;
   if(!o.isMesh)return;
   o.userData.authoredFPSMesh=true;
   o.geometry=o.geometry.clone();o.frustumCulled=false;
   // The Blender 2.93 exporter converts authored loop colors through sRGB.
   // Restore the artist palette once on the owned copy, as verified by the
   // source manifest. The protected source and skeleton bind data stay intact.
   const c=o.geometry.attributes.color;
   if(c){const v=new THREE.Color();for(let i=0;i<c.count;i++){v.setRGB(c.getX(i),c.getY(i),c.getZ(i)).convertLinearToSRGB();c.setXYZ(i,v.r,v.g,v.b);}c.needsUpdate=true;}
   if(!o.geometry.attributes.uv){const p=o.geometry.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=p.getX(i)*5;uv[i*2+1]=p.getY(i)*5;}o.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
   o.material=(Array.isArray(o.material)?o.material:[o.material]).map(m=>{
    if(!owned.has(m)){const copy=m.clone();copy.side=THREE.FrontSide;copy.userData={...copy.userData,authoredHeroSurface:true,surfaceRole:o.name.startsWith('FPSGlove_')?'authored-glove':'authored-canvas'};owned.set(m,copy);}return owned.get(m);
   });if(o.material.length===1)o.material=o.material[0];
  });
  // Each side keeps its own rendered subtree for blood/severing. The complete
  // shared bone hierarchy remains under the cloned rig, never the body actor.
  for(const arm of Object.values(group.userData.viewArms||{}))if(arm?.isObject3D)resources(arm);
  // The old cap solver moved the complete weapon to accommodate its wrong
  // wrist frame. The Blender rig owns the fit from this point forward.
  if(group.userData.foregroundFitRig)group.userData.foregroundFitRig.position.set(0,0,0);
  group.add(rig);delete group.userData.foregroundArmFits;delete group.userData.foregroundFitRig;delete group.userData.meleeArms;
  const state={rig,camera:renderer.camera,mixer:new THREE.AnimationMixer(rig),actions:new Map(),arms:[],sampled:[],phase:null,name,index:sourceIndex,elapsed:0,
   scratch:{s:new THREE.Vector3(),e:new THREE.Vector3(),w:new THREE.Vector3(),d:new THREE.Vector3(),axis:new THREE.Vector3(),pole:new THREE.Vector3(),goal:new THREE.Vector3(),old:new THREE.Vector3(),next:new THREE.Vector3(),parent:new THREE.Quaternion(),rigRotation:new THREE.Quaternion(),delta:new THREE.Quaternion(),local:new THREE.Quaternion(),position:new THREE.Vector3(),rotation:new THREE.Quaternion(),scale:new THREE.Vector3(),matrix:new THREE.Matrix4()}};
  state.scratch.clothDelta=new THREE.Quaternion();
  state.scratch.clothBind=new THREE.Quaternion();
  rig.traverse(o=>{if(o.isBone)state.sampled.push({bone:o,position:o.position.clone(),quaternion:o.quaternion.clone(),scale:o.scale.clone()});});
  for(const clip of clips){const action=state.mixer.clipAction(clip);action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;state.actions.set(clip.name.split('/')[1],{action,duration:clip.duration,
   samplers:clip.tracks.map(track=>({binding:THREE.PropertyBinding.create(rig,track.name),interpolant:track.createInterpolant()}))});}
  group.userData.viewArms={};group.updateWorldMatrix(true,true);
  for(const side of ['right','left']){
   const wrapper=rig.getObjectByName('FPS_'+name+'_'+side);if(!wrapper)continue;
   const prefix='FPS_'+name+'_'+side+'_',upper=rig.getObjectByName(prefix+'Upper'),lower=rig.getObjectByName(prefix+'Lower'),hand=rig.getObjectByName(prefix+'Hand');
   const grip=renderer._findWeaponSocket(group.userData.model||group,side==='right'?'grip':'supportGrip');
   if(!upper?.isBone||!lower?.isBone||!hand?.isBone||!grip)throw new Error('Invalid FPS chain/socket: '+name+'/'+side);
   grip.updateWorldMatrix(true,false);hand.updateWorldMatrix(true,false);
   const offset=grip.matrixWorld.clone().invert().multiply(hand.matrixWorld);
   wrapper.userData.side=side==='right'?1:-1;wrapper.userData.viewmodelSource='blender-skinned-fps-v5';
   const mcp=rig.getObjectByName(prefix+'Middle0'),wristAxis=hand.getWorldPosition(new THREE.Vector3()).sub(mcp.getWorldPosition(new THREE.Vector3())).normalize().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()).invert());
   if(name==='carrion'&&side==='left'){
    const fit=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0,.50,.18,'YXZ'));
    fit.setPosition(-.028,.001,.046);
    offset.premultiply(fit);
   }
   const glove=rig.getObjectByName('FPSGlove_'+name+'_'+side);
   if((index===0||index===4)&&glove?.isMesh)fitGloveCuff(glove,hand,mcp,name==="carrion"&&side==="left"?offset:null);
   if(name==='carrion'&&glove?.material?.isMeshStandardMaterial)tailorCarrionGlove(glove,hand,prefix);
   const localPoint=bone=>rig.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
   const bindForearm=localPoint(lower).sub(localPoint(hand)).normalize(),bindUpper=localPoint(upper).sub(localPoint(lower)).normalize();
   const cloth=rig.getObjectByName(prefix+'ElbowCloth'),rigInverse=rig.getWorldQuaternion(new THREE.Quaternion()).invert();
   const bindRotation=bone=>rigInverse.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
   const clothFrames=cloth?{cloth,clothBindRotation:bindRotation(cloth),upperBindRotation:bindRotation(upper),lowerBindRotation:bindRotation(lower)}:{};
   group.userData.viewArms[side+'Arm']=wrapper;state.arms.push({
    wrap:name==='carrion'?fitCarrionDigits(rig,prefix,side,group,grip,offset):null,
    trigger:name==='carrion'&&side==='right'?{
     frame:group,chain:[0,1,2].map(i=>rig.getObjectByName(prefix+'Index'+i)),
     radius:rig.getObjectByName(prefix+'Index0').position.length(),
     targets:[new THREE.Vector3(.051,-.149,.165),new THREE.Vector3(.045,-.152,.101),new THREE.Vector3(.015,-.162,.0756),new THREE.Vector3(-.026,-.156,.087)]
    }:null,
    thumb:name==="carrion"&&side==="left"?[0,1,2].map(i=>rig.getObjectByName(prefix+"Thumb"+i)):null,side,wrapper,upper,lower,hand,grip,offset,wristAxis,bindForearm,bindUpper,...clothFrames,...garmentEnvelope(rig,name,side,upper,lower),wristLimit:THREE.MathUtils.degToRad(FPS_GRIP_PROFILES[sourceIndex][side].wristConeDegrees),gap:0});arms++;
  }
  group.userData.authoredFPS=state;sampleFPSClip(group,'idle',0);
 }
 installViewmodelDepthBoundary(renderer.weaponRig);return arms;
}

// Two fixed anatomical segments seat the hand on the complete live grip.
// Blender supplies joint flex relative to its bind pose; camera-space reach
// corrects the old fallback approach without erasing that performance.
function seatGrip(state,arm){
 const q=state.scratch,{upper,lower,hand,grip}=arm;
 grip.updateWorldMatrix(true,false);q.matrix.multiplyMatrices(grip.matrixWorld,arm.offset);q.matrix.decompose(q.position,q.rotation,q.scale);
 q.rotation.normalize();
 upper.getWorldPosition(q.s);lower.getWorldPosition(q.e);hand.getWorldPosition(q.w);
 const a=q.s.distanceTo(q.e),b=q.e.distanceTo(q.w);
 q.pole.copy(q.s).sub(q.e).normalize();state.rig.getWorldQuaternion(q.rigRotation);
 if(state.index<6){
  // Camera-space elbow approach: the support forearm returns toward the
  // player, instead of following the old fallback's forward elbow pole.
  const close=state.index===4||state.index===0;
  const approach=arm.side==='right'?[.48,-.65,.59]:close?[-1.16,-.83,.97]:[-.60,-.50,.62];
  state.camera.getWorldQuaternion(q.parent);q.next.set(...approach).normalize().applyQuaternion(q.parent);
 }else{
  // Separate the stacked bat wrists and lower the saw's front sleeve so the
  // rear control/casing stays readable. Clamp these camera-space approaches
  // to the anatomical wrist cone below; fixed segment lengths still govern.
  const approach=state.index===6?(arm.side==='right'?[.50,-.75,.42]:[-.60,-.65,.47]):(arm.side==='right'?[.40,-.80,.45]:[-.22,-.90,.38]);
  state.camera.getWorldQuaternion(q.parent);q.next.set(...approach).normalize().applyQuaternion(q.parent);
 }
 q.d.copy(arm.bindForearm).applyQuaternion(q.rigRotation);q.old.copy(q.e).sub(q.w).normalize();
 // A dedicated tool trajectory already owns the grip motion. Keep its elbow
 // approach in camera space rather than applying an inherited swing twice.
 q.delta.setFromUnitVectors(q.d,q.old);if(!state.gripDriven)q.next.applyQuaternion(q.delta);q.goal.copy(q.position).addScaledVector(q.next,b);
 // The metacarpal-to-wrist axis supplies the anatomical cone. If a moving
 // melee socket exceeds it, move the hidden shoulder instead of folding the
 // visible wrist backward. Neither segment is scaled or stretched.
 q.axis.copy(arm.wristAxis).applyQuaternion(q.rotation).normalize();q.next.copy(q.goal).sub(q.position).normalize();
 const wristAngle=Math.acos(clamp(q.axis.dot(q.next),-1,1));
 const bend=(state.index===4||state.index===0)?arm.wristLimit*(arm.side==="left"?1:.62):arm.wristLimit;
 if(wristAngle>bend){
  q.delta.setFromUnitVectors(q.axis,q.next);q.local.identity().slerp(q.delta,bend/wristAngle);q.next.copy(q.axis).applyQuaternion(q.local);
  q.goal.copy(q.position).addScaledVector(q.next,b);
 }
 // Keep the garment termination below the actual camera's lower plane.
 // Wrist contact and the fixed upper/forearm lengths are independent of this
 // hidden-shoulder placement; a close saw grip must not reveal a sleeve disk.
 state.camera.getWorldQuaternion(q.parent);
 q.next.set(arm.side==='right'?.36:-.36,-.44,.12).applyQuaternion(q.parent);
 state.camera.getWorldPosition(q.old);q.next.add(q.old).sub(q.goal).normalize();
 q.d.copy(arm.bindUpper).applyQuaternion(q.rigRotation);q.delta.setFromUnitVectors(q.d,q.pole);if(!state.gripDriven)q.next.applyQuaternion(q.delta);
 q.axis.set(0,1,-Math.tan(THREE.MathUtils.degToRad(state.camera.fov*.5))).normalize().applyQuaternion(q.parent);
 state.camera.getWorldPosition(q.old);q.old.negate().add(q.goal);
 // Blender's upper garment extends past the anatomical shoulder. Constrain
 // that actual cloth end, not the much nearer bone: the latter can make the
 // target unreachable and collapse the upper arm into a vertical tube.
 const capLimit=clamp((-arm.capMargin-q.axis.dot(q.old))/(a*arm.garmentReach),-1,1);
 if(q.axis.dot(q.next)>capLimit){q.d.copy(q.next).addScaledVector(q.axis,-q.axis.dot(q.next));if(q.d.lengthSq()<1e-10)q.d.set(1,0,0);q.next.copy(q.axis).multiplyScalar(capLimit).addScaledVector(q.d.normalize(),Math.sqrt(1-capLimit*capLimit));}
 q.next.multiplyScalar(a).add(q.goal).sub(q.s);upper.parent.getWorldQuaternion(q.parent);q.next.applyQuaternion(q.parent.invert());upper.parent.getWorldScale(q.scale);q.next.divide(q.scale);upper.position.add(q.next);upper.updateWorldMatrix(true,true);upper.getWorldPosition(q.s);lower.getWorldPosition(q.e);
 const rotate=(bone,from,to)=>{q.delta.setFromUnitVectors(from.normalize(),to.normalize());bone.parent.getWorldQuaternion(q.parent);q.local.copy(q.parent).invert().multiply(q.delta).multiply(q.parent).multiply(bone.quaternion);bone.quaternion.copy(q.local).normalize();bone.updateWorldMatrix(true,true);};
 rotate(upper,q.old.copy(q.e).sub(q.s),q.next.copy(q.goal).sub(q.s));
 lower.getWorldPosition(q.e);hand.getWorldPosition(q.w);rotate(lower,q.old.copy(q.w).sub(q.e),q.next.copy(q.position).sub(q.e));
 hand.parent.getWorldQuaternion(q.parent).normalize();hand.quaternion.copy(q.parent.invert().multiply(q.rotation)).normalize();hand.updateWorldMatrix(true,true);
 if(arm.trigger){
  const {frame,chain,radius,targets}=arm.trigger;
  chain[0].position.copy(targets[0]).applyMatrix4(frame.matrixWorld);
  hand.worldToLocal(chain[0].position).setLength(radius);
  chain[0].updateWorldMatrix(true,true);
  for(let i=0;i<chain.length;i++){
   const digit=chain[i];
   digit.getWorldPosition(q.w);
   q.next.copy(targets[i+1]).applyMatrix4(frame.matrixWorld).sub(q.w).normalize();
   q.old.set(0,1,0).applyQuaternion(digit.getWorldQuaternion(q.parent));
   rotate(digit,q.old,q.next);
  }
 }
 if(arm.thumb){
  arm.thumb[0].position.set(-.017,.051,.015);
  arm.thumb[0].updateWorldMatrix(true,true);
  for(let i=0;i<arm.thumb.length;i++){
   const digit=arm.thumb[i];
   digit.getWorldPosition(q.w);
   q.next.fromArray(CARRION_THUMB[i]).applyMatrix4(grip.matrixWorld).sub(q.w).normalize();
   digit.getWorldQuaternion(q.parent);
   q.old.set(0,1,0).applyQuaternion(q.parent);
   rotate(digit,q.old,q.next);
  }
 }
 if(arm.cloth){
  // Blend bend rotations around one elbow pivot rather than averaging skin
  // matrices, which collapses the cloth ring into a circumferential pinch.
  q.clothBind.copy(q.rigRotation).multiply(arm.upperBindRotation).invert();
  upper.getWorldQuaternion(q.delta);q.delta.multiply(q.clothBind);
  q.clothBind.copy(q.rigRotation).multiply(arm.lowerBindRotation).invert();
  lower.getWorldQuaternion(q.clothDelta);q.clothDelta.multiply(q.clothBind);
  q.delta.slerp(q.clothDelta,.5);
  q.clothBind.copy(q.rigRotation).multiply(arm.clothBindRotation);q.delta.multiply(q.clothBind);
  arm.cloth.parent.getWorldQuaternion(q.parent);arm.cloth.quaternion.copy(q.parent.invert().multiply(q.delta)).normalize();arm.cloth.updateWorldMatrix(true,true);
 }
 arm.gap=hand.getWorldPosition(q.w).distanceTo(q.position);
}

export function sampleFPSClip(group,phase,seconds,blend=false,deferSeat=false){
 const s=group?.userData.authoredFPS;if(!s)return false;
 if(!blend)s.transition=null;
 const clip=s.actions.get(phase)||s.actions.get('idle');
 for(const p of s.sampled){p.bone.position.copy(p.position);p.bone.quaternion.copy(p.quaternion);p.bone.scale.copy(p.scale);}
 if(s.phase!==phase){s.mixer.stopAllAction();clip.action.reset().play();s.phase=phase;}
 const loop=phase==='idle'||phase==='walk',time=loop?((seconds%clip.duration)+clip.duration)%clip.duration:clamp(seconds,0,clip.duration);
 // LoopOnce clamps by pausing the action. Absolute sampling must also work
 // after a completed attack, or when a second attack rewinds the same phase.
 if(clip.action.paused||time<(s.sampleTime??-1))clip.action.reset().play();
 s.sampleTime=time;
 // Evaluate every authored track even when the absolute time repeats. Mixer
 // property caches can skip a write after a transition or IK edited the bone,
 // leaving the previous blended pose in place instead of the authored pose.
 for(const sampler of clip.samplers)sampler.binding.setValue(sampler.interpolant.evaluate(time),0);
 for(const p of s.sampled)p.bone.quaternion.normalize();
 // Blend authored local bone poses before solving contacts. Store the blended
 // performance, never the solved IK pose, so a transition cannot accumulate.
 if(s.transition){
  const f=clamp((s.elapsed-s.transition.started)/s.transition.duration,0,1),weight=f*f*(3-2*f);
  for(let i=0;i<s.sampled.length;i++){
   const bone=s.sampled[i].bone,from=s.transition.poses[i];
   bone.position.lerpVectors(from.position,bone.position,weight);
   bone.quaternion.slerpQuaternions(from.quaternion,s.scratch.local.copy(bone.quaternion),weight);
  }
  if(f===1)s.transition=null;
 }
 for(const p of s.sampled){p.position.copy(p.bone.position);p.quaternion.copy(p.bone.quaternion);p.scale.copy(p.bone.scale);}
 if(deferSeat)return true;
 return seatFPSArms(group);
}

// Final camera-relative placement must precede IK. Callers with a clearance
// pose can defer seating without evaluating or advancing the animation twice.
export function seatFPSArms(group){
 const s=group?.userData.authoredFPS;if(!s)return false;
 for(const p of s.sampled){p.bone.position.copy(p.position);p.bone.quaternion.copy(p.quaternion);p.bone.scale.copy(p.scale);}
 for(const arm of s.arms)if(arm.wrap)for(const {bones,rotations,base} of arm.wrap){
  bones[0].position.copy(base);
  for(let i=0;i<3;i++)bones[i].quaternion.copy(rotations[i]);
 }
 s.beforeSeat?.();group.updateWorldMatrix(true,true);for(const arm of s.arms)seatGrip(s,arm);
 // SkinnedMesh updates its inverse world bind in updateMatrixWorld. Make
 // CPU surface/contact queries agree with the following native render.
 s.rig.updateMatrixWorld(true);
 s.rig.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});return true;
}

// Explicit phase/time callers share the same authored-pose transition owner.
// Blend before IK, so palms stay seated and solved rotations never accumulate.
export function advanceFPSClip(group,phase,time,dt,deferSeat=false){
 const s=group?.userData.authoredFPS;if(!s)return false;s.elapsed+=Math.max(0,Math.min(.05,dt||0));
 if(s.phase!==phase){
  // A trigger/impact remains immediate. Breathing, gait and equip recovery
  // ease between performances instead of snapping to another clip's frame 0.
  s.transition=phase==='fire'||phase==='strike'?null:{started:s.elapsed,duration:phase==='draw'?.065:.12,
   poses:s.sampled.map(p=>({position:p.position.clone(),quaternion:p.quaternion.clone()}))};
 }
 return sampleFPSClip(group,phase,time,true,deferSeat);
}

export function updateFPSArms(group,run,presentation,dt){
 const s=group?.userData.authoredFPS;if(!s)return false;
 let phase='idle',time=s.elapsed+Math.max(0,Math.min(.05,dt||0));
 if(presentation.pose?.phase==='draw'){phase='draw';time=presentation.equipAge;}
 else if(s.index<6&&Math.min(presentation.shotAge,presentation.attachmentAge??10)<.5){phase='fire';time=Math.min(presentation.shotAge,presentation.attachmentAge??10);}
 else if(s.index>=6&&run.meleeActive){phase='strike';time=run.meleeProgress||0;}
 else if((run.speed||0)>.15){phase='walk';time=(run.distance||0)*1.1;}
 return advanceFPSClip(group,phase,time,dt);
}

export function fpsGripDiagnostics(group){
 const s=group?.userData.authoredFPS;if(!s)return null;const v=new THREE.Vector3(),w=new THREE.Vector3(),matrix=new THREE.Matrix4(),rotation=new THREE.Quaternion(),actual=new THREE.Quaternion(),scale=new THREE.Vector3();
 return {source:'Blender weighted FPS v5',phase:s.phase,arms:s.arms.map(a=>{
  a.grip.updateWorldMatrix(true,false);matrix.multiplyMatrices(a.grip.matrixWorld,a.offset).decompose(v,rotation,scale);
  const handRotation=a.hand.getWorldQuaternion(actual).normalize(),axis=a.wristAxis.clone().applyQuaternion(handRotation),forearm=a.lower.getWorldPosition(v).sub(a.hand.getWorldPosition(w)).normalize();
  return {side:a.side,gap:a.gap,rotationGap:rotation.normalize().angleTo(handRotation),wristDegrees:THREE.MathUtils.radToDeg(Math.acos(clamp(axis.dot(forearm),-1,1))),wristLimitDegrees:THREE.MathUtils.radToDeg(a.wristLimit),upperMetres:a.upper.getWorldPosition(v).distanceTo(a.lower.getWorldPosition(w)),forearmMetres:a.lower.getWorldPosition(v).distanceTo(a.hand.getWorldPosition(w))};
 })};
}
