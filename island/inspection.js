import * as T from '../vendor/three.module.js';
import {loadGlb} from '../assets/load-glb.js';
import {createMeshySurvivor} from '../assets/survivor/meshy-survivor.js';
import {stylizeModel} from './retro-materials.js';
import {dressSurvivor} from './character-craft.js';

export async function createInspection(source=loadGlb(new URL('../assets/survivor/tld-survivor-v02.glb',import.meta.url).href)){
 const gltf=await source,actor=createMeshySurvivor(gltf.scene,gltf.animations),scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.05,30);
 stylizeModel(actor);dressSurvivor(actor);const bounds=new T.Box3().setFromObject(actor),size=bounds.getSize(new T.Vector3());actor.scale.setScalar(1.83/size.y);actor.position.y=-bounds.min.y*actor.scale.x;const restY=actor.position.y;actor.rotation.y=Math.PI;scene.add(actor);
 scene.background=new T.Color(0x152333);scene.fog=new T.Fog(0x152333,8,17);scene.add(new T.HemisphereLight(0xd7e6d1,0x516b65,1.6));const key=new T.DirectionalLight(0xffe0ad,2.2);key.position.set(-3,5,4);scene.add(key);const rim=new T.DirectionalLight(0x8cccff,2.4);rim.position.set(3,2,-2);scene.add(rim);
 const ground=new T.Mesh(new T.CylinderGeometry(1.5,1.6,.12,16),new T.MeshLambertMaterial({color:0x26384a,flatShading:true}));ground.position.y=-.06;scene.add(ground);
 const ring=new T.Mesh(new T.TorusGeometry(1.38,.01,3,32),new T.MeshBasicMaterial({color:0xe28c56}));ring.rotation.x=Math.PI/2;ring.position.y=.004;scene.add(ring);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const c=shadowCanvas.getContext('2d'),gradient=c.createRadialGradient(32,32,3,32,32,31);gradient.addColorStop(0,'rgba(7,18,13,.58)');gradient.addColorStop(.4,'rgba(7,18,13,.35)');gradient.addColorStop(1,'rgba(7,18,13,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.4,1.1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.002,.03);scene.add(shadow);
 const rig=actor.userData;
 const feet=[rig.bones.LeftFoot,rig.bones.RightFoot];
 const soles=[new T.Vector3(),new T.Vector3()];
 const heels=feet.map(()=>new T.Vector3());
 const toes=[rig.bones.LeftToeBase,rig.bones.RightToeBase];
 shadow.material.onBeforeCompile=shader=>{
  shader.uniforms.leftBoot={value:soles[0]};shader.uniforms.rightBoot={value:soles[1]};
  shader.fragmentShader='uniform vec3 leftBoot,rightBoot;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 p=(vMapUv-.5)*vec2(1.4,-1.1)+vec2(0.,.03);
   vec2 d=(p-leftBoot.xz)*vec2(10.,5.);
   vec2 f=(p-rightBoot.xz)*vec2(10.,5.);
   float contact=exp(-dot(d,d)-leftBoot.y*8.)+exp(-dot(f,f)-rightBoot.y*8.);
   diffuseColor.rgb=vec3(.002,.005,.009);
   diffuseColor.a=min(.95,diffuseColor.a+.78*contact);`);
 };
 const arms=['Left','Right'].map((side,i)=>({
  upper:rig.bones[side+'Arm'],lower:rig.bones[side+'ForeArm'],hand:rig.bones[side+'Hand'],sign:i?1:-1,
  a:new T.Quaternion(),b:new T.Quaternion(),h:new T.Quaternion()
 }));
 const axis=new T.Vector3(),spin=new T.Quaternion(),parent=new T.Quaternion();
 function roll(bone,radians){
  bone.parent.getWorldQuaternion(parent).invert();
  axis.set(0,0,1).applyQuaternion(parent);
  bone.quaternion.premultiply(spin.setFromAxisAngle(axis,radians));
 }
 let posed=false;
 function advance(dt){
  if(posed)for(const arm of arms){
   arm.upper.quaternion.copy(arm.a);arm.lower.quaternion.copy(arm.b);arm.hand.quaternion.copy(arm.h);
  }
  rig.mixer.update(dt);
  const idle=rig.actions.Idle_Relaxed.getEffectiveWeight();
  const run=rig.actions.Run_Forward.getEffectiveWeight();
  for(const arm of arms){
   arm.a.copy(arm.upper.quaternion);arm.b.copy(arm.lower.quaternion);arm.h.copy(arm.hand.quaternion);
   roll(arm.upper,arm.sign*(idle*.255+run*.17));
   roll(arm.lower,-arm.sign*(idle*.505+run*.21));
   roll(arm.hand,arm.sign*(idle*.32+run*.06));
  }
  posed=true;
 }
 function plant(){
  for(let i=0;i<2;i++){
   feet[i].getWorldPosition(heels[i]);toes[i].getWorldPosition(soles[i]);
   soles[i].lerp(heels[i],.5);
   soles[i].y=Math.max(0,soles[i].y-.105);
  }
 }
 let yaw=.28,pitch=.12,distance=4.2,animation='Idle_Relaxed',layout={width:0,height:0,center:0,scale:1};
 return {scene,camera,actor,get animation(){return animation;},orbit(dx,dy){yaw-=dx*.008;pitch=T.MathUtils.clamp(pitch+dy*.005,-.2,.65);},zoom(delta){distance=T.MathUtils.clamp(distance+delta*.004,2.6,6);},setAnimation(name){if(!actor.userData.actions[name])return;animation=name;},update(dt,width,height){for(const [key,a]of Object.entries(actor.userData.actions))a.setEffectiveWeight(T.MathUtils.damp(a.getEffectiveWeight(),key===animation?1:0,14,dt));advance(dt);actor.position.y=restY;actor.updateMatrixWorld(true);const s=actor.userData;s.body.skeleton.update();let floor=Infinity;for(const index of s.soleSamples){s.body.getVertexPosition(index,s.point);s.point.applyMatrix4(s.body.matrixWorld);floor=Math.min(floor,s.point.y);}if(Number.isFinite(floor)&&floor<0)actor.position.y-=floor;plant();camera.aspect=width/height;const stacked=width<=800&&(width<=600||height>550),framed=stacked||height<=720;if(framed&&(layout.width!==width||layout.height!==height)){const header=document.querySelector('#inspection header').getBoundingClientRect(),lower=document.querySelector(stacked?'#inspection aside':'#inspection footer').getBoundingClientRect(),top=header.bottom+(stacked?18:6),bottom=lower.top-16;layout={width,height,center:(top+bottom)/2,scale:Math.max(stacked?1.35:1,height/Math.max(120,bottom-top)*.82)};}camera.setViewOffset(width,height,stacked?0:-width*(width>800?.14:.19),framed?height/2-layout.center:0,width,height);const d=distance*(framed?layout.scale:1);camera.position.set(Math.sin(yaw)*d,1+Math.sin(pitch)*d,Math.cos(yaw)*d);camera.lookAt(0,.95,0);camera.updateProjectionMatrix();}};
}
