import * as T from '../vendor/three.module.js';
import {createMeshySurvivor} from '../assets/survivor/meshy-survivor.js';
import {stylizeModel,consoleMaterial} from './retro-materials.js';
import {dressSurvivor} from './character-craft.js';
import {SURVIVORS} from './survivor-roles.js';
import {groundHeight} from './data.js';
import {supportHeight} from './simulation.js';

// Metres, +Y up. The imported survivor looks down local -Z. Fixed stations
// own translation; the mixer owns the base pose, followed by bounded work IK.
export function createSurvivorNPCs(scene,gltf,data){
 const people=[],colliders=[];
 for(const definition of SURVIVORS){
  const actor=createMeshySurvivor(gltf.scene,gltf.animations);stylizeModel(actor,{entity:'survivor'});dressSurvivor(actor,{operator:true,palette:definition.palette});
  const bounds=new T.Box3().setFromObject(actor),scale=(definition.id==='mara'?1.72:1.81)/(bounds.max.y-bounds.min.y),floor=supportHeight(data,definition.x,definition.z);
  actor.scale.setScalar(scale);actor.position.set(definition.x,floor-bounds.min.y*scale,definition.z);actor.rotation.y=definition.yaw;actor.name=definition.name;scene.add(actor);actor.updateMatrixWorld(true);
  const s=actor.userData,b=s.bones,rest=[b.LeftArm,b.LeftForeArm,b.LeftHand,b.RightArm,b.RightForeArm,b.RightHand,b.Head,b.Spine02].map(bone=>({bone,q:bone.quaternion.clone()}));
  const prop=new T.Group();prop.name=definition.id==='mara'?'Boatwright hand plane':definition.id==='nell'?'Courier map':'Folded clinic cloth';const mat=consoleMaterial(new T.MeshLambertMaterial({color:definition.id==='mara'?0x81765c:0xc9c7ac,flatShading:true})),dark=consoleMaterial(new T.MeshLambertMaterial({color:0x465a54,flatShading:true}));
  const mesh=new T.Mesh(new T.BoxGeometry(definition.id==='mara'?.14:.18,.045,definition.id==='mara'?.29:.22),mat);prop.add(mesh);
  if(definition.id==='mara'){const knob=new T.Mesh(new T.CylinderGeometry(.025,.03,.08,6),dark);knob.position.set(0,.06,-.075);prop.add(knob);const iron=new T.Mesh(new T.BoxGeometry(.09,.08,.045),dark);iron.position.set(0,.04,.055);iron.rotation.x=-.25;prop.add(iron);}
  if(definition.id==='nell'){
   mesh.scale.set(1.6,.18,1.02);
   mat.color.setHex(0xe8d6a1);
   const fold=new T.Mesh(new T.BoxGeometry(.008,.011,.22),dark);
   prop.add(fold);
  }
  scene.add(prop);
  const person={...definition,actor,prop,floor,rest,time:definition.id==='mara'?0:2.4,attention:0,gaze:0,turn:0,activity:'working',soles:[],arms:[]};
  s.body.skeleton.update();const p=new T.Vector3(),positions=s.body.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){s.body.getVertexPosition(i,p).applyMatrix4(s.body.matrixWorld);if(p.y<floor+.07)person.soles.push(i);}
  const stride=Math.max(1,Math.floor(person.soles.length/64));person.soles=person.soles.filter((_,i)=>i%stride===0);
  for(const side of ['Left','Right']){const hand=b[side+'Hand'],palm=new T.Vector3(),sample=new T.Vector3(),a=s.arms,indices=a.geometry.attributes.skinIndex,weights=a.geometry.attributes.skinWeight;let total=0;
   for(let i=0;i<a.geometry.attributes.position.count;i++){let w=0;for(let j=0;j<4;j++)if(a.skeleton.bones[indices.getComponent(i,j)]===hand)w+=weights.getComponent(i,j);if(w<.7)continue;a.getVertexPosition(i,sample).applyMatrix4(a.matrixWorld);palm.addScaledVector(sample,w);total+=w;}
   if(total)palm.multiplyScalar(1/total);else hand.getWorldPosition(palm);hand.worldToLocal(palm);
   person.arms.push({side,upper:b[side+'Arm'],lower:b[side+'ForeArm'],hand,palm,base:new T.Quaternion(),target:new T.Vector3(),restPalm:new T.Vector3()});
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
  for(const arm of n.arms){
   arm.hand.getWorldQuaternion(arm.base);arm.restPalm.copy(arm.palm);arm.hand.localToWorld(arm.restPalm);
   const right=arm.side==='Right';
   if(n.id==='mara')arm.target.set(n.x+(right?.19+stroke*.18:-.28),groundHeight(-541,175)+(right?1.19:1.16),175.3);
   else if(n.id==='nell'){
    const lateral=right?-.13:.13,reach=.36+.024*stroke;
    arm.target.set(n.x-lateral*Math.cos(n.yaw)-reach*Math.sin(n.yaw),n.floor+1.18+.035*stroke,n.z+lateral*Math.sin(n.yaw)-reach*Math.cos(n.yaw));
   }
   else arm.target.set(953.03+(right?stroke*.05:0),15.28,-301+(right?.23:-.3));
   const blend=work*(1-n.attention*.9);arm.target.lerp(arm.restPalm,1-blend);
   // Target the palm centre, preserving the imported wrist orientation. The
   // hand-carried tool follows this contact point, never an unrelated sine.
   arm.hand.getWorldPosition(h);point.copy(arm.restPalm).sub(h);arm.target.sub(point);
   arm.upper.getWorldPosition(a);arm.lower.getWorldPosition(c);arm.hand.getWorldPosition(h);const l1=a.distanceTo(c),l2=c.distanceTo(h),distance=T.MathUtils.clamp(a.distanceTo(arm.target),Math.abs(l1-l2)+.001,l1+l2-.001);axis.copy(arm.target).sub(a).normalize();pole.set(right?.44:-.44,-.55,.25).applyAxisAngle(T.Object3D.DEFAULT_UP,n.yaw);pole.addScaledVector(axis,-pole.dot(axis)).normalize();const along=(l1*l1-l2*l2+distance*distance)/(2*distance);elbow.copy(a).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   turn(arm.upper,from.copy(c).sub(a),to.copy(elbow).sub(a));arm.lower.getWorldPosition(c);arm.hand.getWorldPosition(h);turn(arm.lower,from.copy(h).sub(c),to.copy(arm.target).sub(c));arm.hand.parent.getWorldQuaternion(parent).invert();arm.hand.quaternion.copy(parent.multiply(arm.base));arm.hand.updateWorldMatrix(true,true);
   if(right){n.prop.position.copy(arm.palm);arm.hand.localToWorld(n.prop.position);if(n.id==='nell'){
     n.prop.position.x-=.13*Math.cos(n.yaw);
     n.prop.position.z+=.13*Math.sin(n.yaw);
    }
    n.prop.position.y-=.045;n.prop.rotation.set(0,n.id==='mara'?Math.PI/2:n.yaw,0);}
  }
 }}
 return {people,colliders,update};
}
