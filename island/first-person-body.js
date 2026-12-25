import * as T from '../vendor/three.module.js';
import {createMeshySurvivor} from '../assets/survivor/meshy-survivor.js';
import {stylizeModel} from './retro-materials.js';
import {dressSurvivor} from './character-craft.js';

// The on-foot body lives in world space. Camera pitch belongs only to the view
// and its weapon/arms; it must never tip the survivor's legs through the floor.
export function createFirstPersonBody(scene,gltf){
 const actor=createMeshySurvivor(gltf.scene,gltf.animations),rig=actor.userData;
 actor.name='Blackwater local survivor';
 stylizeModel(actor,{entity:'survivor'});
 dressSurvivor(actor,{palette:[0x91aeb4,0x5c7581,0x56635a,0x343c3d]});
 const bounds=new T.Box3().setFromObject(actor),scale=1.83/(bounds.max.y-bounds.min.y),base=-bounds.min.y*scale;
 // Tailor the upper jacket behind the eye, preserving hips, knees and boots.
 // Imported POSITION is in skin bind units, so deform through each vertex's
 // actual rest-pose skin transform rather than assuming metre-sized vertices.
 const body=rig.body,geometry=body.geometry.clone(),positions=geometry.attributes.position;
 const indices=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
 const garment=new T.BufferAttribute(new Float32Array(positions.count*3),3);
 const skin=new T.Matrix4(),bone=new T.Matrix4(),transform=new T.Matrix4(),inverse=new T.Matrix4(),point=new T.Vector3();
 body.skeleton.update();
 for(let i=0;i<positions.count;i++){
  skin.elements.fill(0);
  for(let k=0;k<4;k++){
   const weight=weights.getComponent(i,k);if(!weight)continue;
   bone.fromArray(body.skeleton.boneMatrices,indices.getComponent(i,k)*16);
   for(let j=0;j<16;j++)skin.elements[j]+=bone.elements[j]*weight;
  }
  transform.copy(body.matrixWorld).multiply(body.bindMatrixInverse).multiply(skin).multiply(body.bindMatrix);
  point.fromBufferAttribute(positions,i).applyMatrix4(transform);
  const height=(point.y-bounds.min.y)*scale,t=T.MathUtils.smoothstep(height,.76,1.36);
  garment.setXYZ(i,point.x*scale,height,point.z*scale);
  point.z+=.38*t/scale;inverse.copy(transform).invert();point.applyMatrix4(inverse);
  positions.setXYZ(i,point.x,point.y,point.z);
 }
 positions.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();body.geometry=geometry;
 rig.head.visible=rig.arms.visible=false;
 actor.scale.setScalar(scale);actor.visible=false;
 // The back-mounted pack/shoulder straps sit outside the local view. Keeping
 // them out also avoids disconnected straps after tailoring the local jacket.
 actor.getObjectByName('Expedition field kit').visible=false;
 // The hip pouch and loop are attached to the pelvis independently of
 // the pack. They hang in open space after tailoring the local jacket.
 for(const child of rig.bones.Hips.children)if(child.isMesh)child.visible=false;
 geometry.setAttribute('garment',garment);
 for(const mat of [body.material].flat()){
   mat.flatShading=false;
   const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey.bind(mat);
   mat.customProgramCacheKey=()=>key()+'-local-oilskin';
   mat.onBeforeCompile=function(shader,renderer){
     previous.call(this,shader,renderer);
     shader.vertexShader='attribute vec3 garment;varying vec3 tailoring;\n'+shader.vertexShader.replace(
       '#include <begin_vertex>','#include <begin_vertex>\ntailoring=garment;');
     shader.fragmentShader='varying vec3 tailoring;\n'+shader.fragmentShader.replace(
       '#include <roughnessmap_fragment>',`
       float waist=abs(tailoring.y-.983);
       float chest=smoothstep(1.,1.04,tailoring.y);
       float seam=abs(tailoring.x);
       float fabric=sin(812.*tailoring.x)*sin(748.*tailoring.y);
       float contrast=1.-smoothstep(.0015,.006,length(fwidth(tailoring)));
       diffuseColor.rgb*=.92+.1*contrast*fabric;
       diffuseColor.rgb*=1.-.54*chest*(1.-smoothstep(.009,.013,seam));
       float thread=(1.-smoothstep(.0007,.0024,abs(seam-.016)))*step(.4,fract(tailoring.y*96.));
       diffuseColor.rgb+=vec3(.13,.106,.068)*thread*chest*contrast;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.025,.019),1.-smoothstep(.028,.031,waist));
       diffuseColor.rgb+=vec3(.11,.075,.043)*(1.-smoothstep(.0004,.002,abs(waist-.021)));
       #include <roughnessmap_fragment>`);
   };
   mat.needsUpdate=true;
 }
 actor.traverse(o=>{if(o.isMesh)o.castShadow=false;});
 scene.add(actor);
 const sole=new T.Vector3();
 return {actor,update(state,movement,stride,dt,{visible=false,vault=null}={}){
  actor.visible=visible;if(!visible)return;
  const grounded=movement.onGround!==false&&!movement.swimming,speed=grounded&&!vault?movement.speed||0:0;
  const moving=T.MathUtils.clamp(speed/.6,0,1),run=movement.sprinting?1:0;
  const weights={Idle_Relaxed:1-moving,Walk_Forward:moving*(1-run),Run_Forward:moving*run};
  for(const [name,action]of Object.entries(rig.actions)){
   action.setEffectiveWeight(T.MathUtils.damp(action.getEffectiveWeight(),weights[name]||0,16,dt));
   // Use distance-driven gait shared with footsteps/weapon sway. A wall cannot
   // make the feet keep running, and sprint cadence remains frame independent.
   if(name!=='Idle_Relaxed')action.time=(stride.phase/(Math.PI*4)%1)*action.getClip().duration;
  }
  rig.mixer.update(speed>.08?0:dt);
  const lateral=T.MathUtils.clamp((movement.strafeSpeed||0)/7,-1,1)*moving,forward=Math.abs(movement.forwardSpeed||0),stepYaw=lateral*.16*T.MathUtils.clamp(forward/2.5+.35,0,1);
  actor.rotation.set(0,-state.yaw+stepYaw,-lateral*.025);
  const lean=.12+.18*T.MathUtils.smoothstep(-(state.pitch ?? 0),.78,1.48);
  actor.position.set(state.x-Math.sin(state.yaw)*lean,state.y+base,state.z+Math.cos(state.yaw)*lean);
  actor.updateMatrixWorld(true);body.skeleton.update();
  let floor=Infinity;
  for(const index of rig.soleSamples){body.getVertexPosition(index,sole);sole.applyMatrix4(body.matrixWorld);floor=Math.min(floor,sole.y);}
  if(Number.isFinite(floor))actor.position.y+=state.y-floor;
  actor.updateMatrixWorld(true);
 }};
}
