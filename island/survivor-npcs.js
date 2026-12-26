import * as T from '../vendor/three.module.js';
import {createMeshySurvivor} from '../assets/survivor/meshy-survivor.js';
import {fitPlaneGrip} from './grip-curve.js';
import {createWorkProp} from './survivor-tools.js';
import {stylizeModel} from './retro-materials.js';
import {dressSurvivor} from './character-craft.js';
import {SURVIVORS} from './survivor-roles.js';
import {groundHeight} from './data.js';
import {supportHeight} from './simulation.js';

// Metres, +Y up. The imported survivor looks down local -Z. Fixed stations
// own translation; the mixer owns the base pose, followed by bounded work IK.
export function createSurvivorNPCs(scene,gltf,data){
 const people=[],colliders=[];
 for(const definition of SURVIVORS){
  const actor=createMeshySurvivor(gltf.scene,gltf.animations);stylizeModel(actor,{entity:'survivor'});dressSurvivor(actor,{operator:true,stationary:true,palette:definition.palette});
  const bounds=new T.Box3().setFromObject(actor),scale=(definition.id==='mara'?1.72:1.81)/(bounds.max.y-bounds.min.y),floor=supportHeight(data,definition.x,definition.z);
  actor.scale.setScalar(scale);actor.position.set(definition.x,floor-bounds.min.y*scale,definition.z);actor.rotation.y=definition.yaw;actor.name=definition.name;scene.add(actor);actor.updateMatrixWorld(true);
  const s=actor.userData,b=s.bones,rest=[b.LeftArm,b.LeftForeArm,b.LeftHand,b.RightArm,b.RightForeArm,b.RightHand,b.Head,b.Spine02].map(bone=>({bone,q:bone.quaternion.clone()}));
  const prop=createWorkProp(definition.id);
  if(definition.id!=='nell'){
   const box=new T.Box3().setFromObject(prop);
   const offset=-.0225-box.min.y;
   for(const part of prop.children)part.position.y+=offset;
   prop.userData.grip.y+=offset;
   if(definition.id==='mara'){
    prop.userData.grip.set(0,box.max.y+offset-.004,.092);
    const knob=prop.children.find(part=>part.name.endsWith('planeLight'));
    knob.geometry.computeBoundingBox();
    const k=knob.geometry.boundingBox;
    prop.userData.knob=new T.Vector3((k.min.x+k.max.x)/2,k.max.y+.0085,(k.min.z+k.max.z)/2).add(knob.position);
   }
  }
  scene.add(prop);
  const person={...definition,actor,prop,floor,rest,time:definition.id==='mara'?0:2.4,attention:0,gaze:0,turn:0,activity:'working',soles:[],arms:[]};
  s.body.skeleton.update();const p=new T.Vector3(),positions=s.body.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){s.body.getVertexPosition(i,p).applyMatrix4(s.body.matrixWorld);if(p.y<floor+.07)person.soles.push(i);}
  const stride=Math.max(1,Math.floor(person.soles.length/64));person.soles=person.soles.filter((_,i)=>i%stride===0);
  for(const side of ['Left','Right']){const hand=b[side+'Hand'],palm=new T.Vector3(),sample=new T.Vector3(),a=s.arms,indices=a.geometry.attributes.skinIndex,weights=a.geometry.attributes.skinWeight;let total=0;
   for(let i=0;i<a.geometry.attributes.position.count;i++){let w=0;for(let j=0;j<4;j++)if(a.skeleton.bones[indices.getComponent(i,j)]===hand)w+=weights.getComponent(i,j);if(w<.7)continue;a.getVertexPosition(i,sample).applyMatrix4(a.matrixWorld);palm.addScaledVector(sample,w);total+=w;}
   if(total)palm.multiplyScalar(1/total);else hand.getWorldPosition(palm);hand.worldToLocal(palm);
   person.arms.push({side,upper:b[side+'Arm'],lower:b[side+'ForeArm'],hand,palm,target:new T.Vector3(),restPalm:new T.Vector3()});
  }
  colliders.push({id:'survivor-'+definition.id,x:definition.x,z:definition.z,w:.65,d:.65,y:floor,h:1.8});people.push(person);
 }
 const a=new T.Vector3(),c=new T.Vector3(),h=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3(),elbow=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),point=new T.Vector3(),q=new T.Quaternion(),parent=new T.Quaternion(),inverse=new T.Quaternion();
 const turn=(bone,u,v)=>{q.setFromUnitVectors(u.normalize(),v.normalize());bone.parent.getWorldQuaternion(parent);inverse.copy(parent).invert();q.premultiply(inverse).multiply(parent).multiply(bone.quaternion);bone.quaternion.copy(q);bone.updateWorldMatrix(true,true);};
 function yawBone(bone,angle){
  bone.parent.getWorldQuaternion(parent).invert();
  axis.set(0,1,0).applyQuaternion(parent);
  bone.quaternion.premultiply(q.setFromAxisAngle(axis,angle));
 }
 function update(dt,state,camera){for(const n of people){
  const actor=n.actor,s=actor.userData,b=s.bones;actor.visible=camera.distanceToSquared(actor.position)<125**2;n.prop.visible=actor.visible;if(!actor.visible)continue;
  for(const r of n.rest)r.bone.quaternion.copy(r.q);s.mixer.update(dt);for(const r of n.rest)r.q.copy(r.bone.quaternion);
  const near=Math.hypot(state.x-n.x,state.z-n.z)<3.3&&Math.abs(state.y-n.floor)<2;n.attention=T.MathUtils.damp(n.attention,near?1:0,4,dt);n.time+=dt*(1-n.attention);n.activity=n.attention>.8?'listening':'working';
  // Work pauses before attention turns; feet and hips keep their planted stance.
  const facing=Math.atan2(state.x-n.x,state.z-n.z)+Math.PI-n.yaw;
  const look=Math.atan2(Math.sin(facing),Math.cos(facing));
  const target=T.MathUtils.clamp(look,-1.02,1.02)*n.attention;
  n.gaze=T.MathUtils.damp(n.gaze,target,13,dt);
  n.turn=T.MathUtils.damp(n.turn,target*.36,5,dt);
  const working=1-n.attention;
  const cycle=n.time%6.4,stroke=Math.sin(cycle*3.8)*(1-T.MathUtils.smoothstep(cycle,4,4.5));
  b.Spine02.rotation.x+=(.075+.036*stroke)*working;
  b.Head.rotation.x+=(.13-.018*stroke)*working;
  yawBone(b.Spine02,n.turn);
  yawBone(b.Head,T.MathUtils.clamp(n.gaze-n.turn,-.7,.7));
  actor.updateMatrixWorld(true);s.body.skeleton.update();let low=Infinity;for(const index of n.soles){s.body.getVertexPosition(index,point).applyMatrix4(s.body.matrixWorld);low=Math.min(low,point.y);}if(Number.isFinite(low))actor.position.y+=n.floor-low;actor.updateMatrixWorld(true);
  const work=1-T.MathUtils.smoothstep(cycle,4.5,5.1)+T.MathUtils.smoothstep(cycle,5.8,6.4);n.workWeight=work*(1-n.attention*.9);n.activity=n.attention>.8?'listening':work<.1?'resting':'working';
  const map=n.id==='nell',boat=n.id==='mara';
  const held=map?1:n.workWeight;
  const turnAngle=n.yaw+(map?n.turn:0);
  const workingY=boat?groundHeight(-541,175)+1.1325:15.2225;
  if(map){
   n.prop.position.set(0,1.22+.034*stroke*working,-.405-.025*stroke*working);
   n.prop.rotation.set(-.44+.09*stroke*working,turnAngle,0,'YXZ');
   n.prop.position.applyAxisAngle(T.Object3D.DEFAULT_UP,turnAngle).add(point.set(n.x,n.floor,n.z));
  }else{
   n.prop.position.set(boat?n.x+.08+.125*stroke:953.005+.035*stroke,workingY,boat?175.335:n.z+.205);
   n.prop.rotation.set(0,boat?Math.PI/2:n.yaw,0);
  }
  for(const arm of n.arms){
   arm.restPalm.copy(arm.palm);arm.hand.localToWorld(arm.restPalm);
   const right=arm.side==='Right';
   if(right||map){
    arm.target.copy(n.prop.userData.grip);
    if(!right)arm.target.x*=-1;
    arm.target.y+=map?(right?-.032:-.028):boat?.007:.024;
    arm.target.applyQuaternion(n.prop.quaternion).add(n.prop.position);
   }else if(boat)arm.target.copy(n.prop.userData.knob).applyQuaternion(n.prop.quaternion).add(n.prop.position);
   else arm.target.set(952.96,workingY+.016,n.z-.23);
   arm.target.lerp(arm.restPalm,1-held);
   if(boat&&right)arm.target.y+=.128*Math.sin(Math.PI*held);
   if(boat&&!right)arm.target.y+=.035*Math.sin(Math.PI*held);
   arm.upper.getWorldPosition(a);arm.lower.getWorldPosition(c);arm.hand.getWorldPosition(h);
   const l1=a.distanceTo(c),l2=c.distanceTo(h),palm=h.distanceTo(arm.restPalm);
   const flex=.12+held*(map?-.08:.095+.045*stroke);
   const distal=Math.sqrt(l2*l2+palm*palm+2*l2*palm*Math.cos(flex));
   const distance=T.MathUtils.clamp(a.distanceTo(arm.target),Math.abs(l1-distal)+.002,l1+distal-.005);
   axis.copy(arm.target).sub(a).normalize();
   pole.set(right?.32:-.32,-.58,.21).applyAxisAngle(T.Object3D.DEFAULT_UP,n.yaw);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const along=(l1*l1-distal*distal+distance*distance)/(2*distance);
   elbow.copy(a).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   point.copy(a).addScaledVector(axis,distance);
   turn(arm.upper,from.copy(c).sub(a),to.copy(elbow).sub(a));
   arm.lower.getWorldPosition(c);arm.hand.getWorldPosition(h);
   to.copy(point).sub(c).normalize();
   axis.crossVectors(to,T.Object3D.DEFAULT_UP).normalize();
   to.applyAxisAngle(axis,Math.atan2(palm*Math.sin(flex),l2+palm*Math.cos(flex)));
   turn(arm.lower,from.copy(h).sub(c),to);
   arm.hand.getWorldPosition(h);
   from.copy(arm.palm);arm.hand.localToWorld(from);
   turn(arm.hand,from.sub(h),to.copy(point).sub(h));
   axis.copy(point).sub(h).normalize();
   arm.hand.parent.getWorldQuaternion(parent).invert();
   axis.applyQuaternion(parent);
   arm.hand.quaternion.premultiply(q.setFromAxisAngle(axis,(right?-1:1)*held*(map?-.28:1.98)));
   arm.hand.updateWorldMatrix(true,true);
   if(boat&&right){
    if(!s.arms.geometry.morphAttributes.position)fitPlaneGrip(T,n.arms,s.arms);
    s.arms.morphTargetInfluences[0]=held;
   }
  }
 }}
 return {people,colliders,update};
}
