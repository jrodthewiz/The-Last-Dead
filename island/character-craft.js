import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import * as T from '../vendor/three.module.js';

// The radio operator and working survivors stay at their stations. Their
// skinned parts have fixed origins, but the palms, torso and head animate.
// Give each camera (including the sun) the same generous whole-body envelope
// in mesh coordinates. Never freeze a skinned bound at a particular gesture.
export function stationEnvelope(actor,bounds){
 const envelope=new T.Sphere(bounds.getCenter(new T.Vector3()),1.2*(bounds.max.y-bounds.min.y));
 const {body,arms,head}=actor.userData;
 for(const mesh of [body,arms,head]){
  mesh.boundingSphere=envelope.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
  mesh.frustumCulled=true;
 }
}

// Retain the authored rig/UVs, but compress busy cloth detail into readable
// shirt, vest, trouser and boot value groups. Skin keeps its original map.
export function dressSurvivor(actor,{operator=false,stationary=false,palette:rolePalette}={}){
 actor.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(actor),height=bounds.max.y-bounds.min.y,point=new T.Vector3(),center=bounds.getCenter(new T.Vector3());
 if(stationary)stationEnvelope(actor,bounds);
 const palette=rolePalette||(operator?[0x819da6,0xb6a17b,0x7b8c79,0x4d5652]:[0x91aeb4,0xbeb087,0x839889,0x4d5652]),crafted=new Set();let fittedBody;
 for(const [name,part]of Object.entries({body:actor.userData.body,arms:actor.userData.arms})){
  part.skeleton.update();
  const geometry=part.geometry.clone(),p=geometry.attributes.position,indices=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight,colours=[],amount=[],posed=new Float32Array(p.count*3);if(name==='body')fittedBody=posed;
  for(let i=0;i<p.count;i++){
   // The imported bind matrix includes a unit conversion. Raw POSITION values
   // are not posed body coordinates and previously classified every vertex as a boot.
   part.getVertexPosition(i,point).applyMatrix4(part.matrixWorld);point.toArray(posed,i*3);const h=(point.y-bounds.min.y)/height;let bone='';if(indices&&weights){let max=-1;for(let k=0;k<4;k++){const w=weights.getComponent(i,k);if(w>max){max=w;bone=part.skeleton.bones[indices.getComponent(i,k)]?.name||'';}}}
   const skin=/Hand/.test(bone),role=name==='arms'?0:/Foot|Toe/.test(bone)?3:/Leg/.test(bone)||(/Hips/.test(bone)&&h<.55)?2:1,color=new T.Color(palette[role]);colours.push(color.r,color.g,color.b);amount.push(skin?0:1);
  }
  geometry.setAttribute('clothTone',new T.Float32BufferAttribute(colours,3));geometry.setAttribute('clothMix',new T.Float32BufferAttribute(amount,1));part.geometry=geometry;
  for(const material of Array.isArray(part.material)?part.material:[part.material]){if(crafted.has(material))continue;crafted.add(material);const previous=material.onBeforeCompile;material.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);shader.vertexShader='attribute vec3 clothTone;attribute float clothMix;varying vec3 vClothTone;varying float vClothMix;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvClothTone=clothTone;vClothMix=clothMix;');shader.fragmentShader='varying vec3 vClothTone;varying float vClothMix;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float fabricValue=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   vec3 dyed=vClothTone*(.052+1.95*sqrt(max(0.,fabricValue)));
   vec3 painted=mix(diffuseColor.rgb,dyed,.38);
   diffuseColor.rgb=mix(diffuseColor.rgb,painted,vClothMix);`);};const key=material.customProgramCacheKey.bind(material);material.customProgramCacheKey=()=>key()+'-expedition-cloth-v3';material.needsUpdate=true;}
 }
 // Fit additions in the asset's rest frame, then attach to the spine so the
 // straps and pack follow the imported walk/run animation without a second rig.
 const unit=height/1.83,kit=new T.Group();kit.name=operator?'Coast radio harness':'Expedition field kit';actor.add(kit);
 const body=actor.userData.body,position=body.geometry.attributes.position;
 let depth=0;
 for(let i=0;i<position.count;i++){
  const x=(fittedBody[3*i]-center.x)/unit,y=(fittedBody[3*i+1]-bounds.min.y)/unit;
  if(Math.abs(x)<.09&&Math.abs(y-1.30)<.12)depth=Math.max(depth,(fittedBody[3*i+2]-center.z)/unit);
 }
 const cloth=new T.MeshStandardMaterial({color:operator?0x716348:0x555440,roughness:.88,vertexColors:true});
 const leather=new T.MeshStandardMaterial({color:0x45372a,roughness:.67,vertexColors:true});
 const stitch=new T.MeshStandardMaterial({color:0x988365,roughness:.76,vertexColors:true});
 const canvas=new T.MeshStandardMaterial({color:0x766d56,roughness:.93,vertexColors:true});
 const hardware=new T.MeshStandardMaterial({color:0x8d8a73,roughness:.47,metalness:.3,vertexColors:true});
 const z=depth+.043;
 const fibers=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const edge=Math.min(x,127-x,y,127-y);
  const stitch=edge===6&&(x+y)%5<3;
  const value=stitch?255:edge<6?143:178+((x*93^y*19)%44)+((x+y)%2)*16;
  fibers.set([value,value,value,255],(y*128+x)*4);
 }
 const weave=new T.DataTexture(fibers,128,128);
 weave.magFilter=T.LinearFilter;weave.minFilter=T.LinearMipmapLinearFilter;
 weave.generateMipmaps=true;weave.needsUpdate=true;
 cloth.map=weave;leather.map=weave;canvas.map=weave;
 function bundle(halfWidth,halfHeight,halfDepth,cy,cz,material,ox=0){
  const geometry=new T.BoxGeometry(2,2,2,4,4,3);
  const vertex=geometry.attributes.position,tints=[];
  const arc=Math.min(halfWidth,halfHeight,halfDepth)*.62;
  for(let i=0;i<vertex.count;i++){
   const u=vertex.getX(i),v=vertex.getY(i),w=vertex.getZ(i);
   const nx=u*halfWidth,ny=v*halfHeight,nz=w*halfDepth;
   const x=T.MathUtils.clamp(nx,-halfWidth+arc,halfWidth-arc);
   const y=T.MathUtils.clamp(ny,-halfHeight+arc,halfHeight-arc);
   const d=T.MathUtils.clamp(nz,-halfDepth+arc,halfDepth-arc);
   point.set(nx-x,ny-y,nz-d).normalize().multiplyScalar(arc);
   const fold=Math.sin(u*7+v*9)*Math.cos(v*12-u*2);
   const soft=material===cloth?1:0;
   vertex.setXYZ(i,(x+point.x)*(1-.045*v*soft),y+point.y,d+point.z+.004*soft*fold);
   const tone=.85+.13*v+.09*soft*fold;
   tints.push(tone,tone*.98,tone*.94);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(center.x+ox*unit,bounds.min.y+cy*unit,center.z+cz*unit);
  mesh.scale.setScalar(unit);kit.add(mesh);
 }
 function roll(radius,length,cy,cz,material,ox=0,vertical=false){
  const geometry=new T.CylinderGeometry(radius,radius,length,10,1,false);if(!vertical)geometry.rotateZ(Math.PI/2);
  const vertex=geometry.attributes.position,tints=[];
  for(let i=0;i<vertex.count;i++){
   const radial=vertical?Math.hypot(vertex.getX(i),vertex.getZ(i))/radius:vertex.getY(i)/radius;
   const stripe=Math.sin((vertical?vertex.getY(i):vertex.getX(i))*55+vertex.getZ(i)*17);
   const tone=.82+.16*T.MathUtils.clamp(radial*.5+.5,0,1)+.04*stripe;
   tints.push(tone,tone*.98,tone*.93);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(center.x+ox*unit,bounds.min.y+cy*unit,center.z+cz*unit);mesh.scale.setScalar(unit);kit.add(mesh);
 }
 bundle(.153,.174,.079,1.278,z,cloth);
 bundle(.143,.070,.037,1.206,z+.076,cloth);
 bundle(.156,.054,.088,1.405,z,leather);
 bundle(.138,.008,.012,1.353,z+.081,stitch);
 for(const x of [-.092,.092]){
  bundle(.013,.116,.012,1.331,z+.084,leather,x);
  bundle(.018,.015,.012,1.324,z+.096,stitch,x);
 }
 bundle(.151,.013,.086,1.118,z,leather);
 roll(.043,.31,1.493,z+.055,canvas);
 for(const x of [-.085,.085]){
  roll(.046,.021,1.498,z+.055,leather,x);
  bundle(.021,.011,.007,1.478,z+.091,hardware,x);
 }
 for(const s of [-1,1]){
  bundle(.035,.072,.051,1.184,z+.018,cloth,s*.171);
  bundle(.040,.017,.057,1.247,z+.018,leather,s*.174);
  bundle(.007,.050,.027,1.186,z+.018,leather,s*.208);
  bundle(.005,.013,.015,1.208,z+.018,hardware,s*.214);
  bundle(.008,.074,.017,1.318,z+.022,leather,s*.156);
  bundle(.006,.014,.013,1.318,z+.036,hardware,s*.166);
 }
 bundle(.142,.023,.014,1.261,z+.114,leather);
 bundle(.017,.046,.011,1.267,z+.125,leather);
 bundle(.027,.020,.009,1.274,z+.139,hardware);
 bundle(.007,.021,.012,1.274,z+.148,stitch);

 bundle(.126,.005,.006,1.173,z+.11,stitch);
 if(operator){
  bundle(.024,.036,.024,1.297,z+.024,leather,.182);
  roll(.005,.115,1.389,z+.024,hardware,.188,true);
  roll(.007,.014,1.454,z+.024,hardware,.188,true);
 }
 actor.updateMatrixWorld(true);
 const batches=new Map();
 for(const part of kit.children){
  part.geometry.applyMatrix4(part.matrix);
  if(!batches.has(part.material))batches.set(part.material,[]);
  batches.get(part.material).push(part.geometry);
 }
 kit.clear();
 for(const [material,parts] of batches){
  kit.add(new T.Mesh(mergeGeometries(parts),material));
  for(const part of parts)part.dispose();
 }
 actor.userData.bones.Spine02.attach(kit);
 return {kit,unit};
}

// A bounded, bone-attached listening action. The radio is carried in the hand,
// so palm contact survives the reach without moving the world-space actor.
export function radioPerformance(actor,unit){
 const s=actor.userData,b=s.bones,radio=new T.Group();radio.name='Elias handheld receiver';const caseMat=new T.MeshLambertMaterial({color:0x74857b,flatShading:true}),trim=new T.MeshLambertMaterial({color:0xc6c4a6,flatShading:true});
 const body=new T.Mesh(new T.BoxGeometry(.07*unit,.14*unit,.045*unit),caseMat);radio.add(body);for(let j=0;j<3;j++){const slot=new T.Mesh(new T.BoxGeometry(.047*unit,.008*unit,.003*unit),trim);slot.position.set(0,(-.01+j*.019)*unit,-.024*unit);radio.add(slot);}const antenna=new T.Mesh(new T.CylinderGeometry(.004*unit,.004*unit,.16*unit,5),caseMat);antenna.position.set(.024*unit,.14*unit,0);radio.add(antenna);
 actor.updateMatrixWorld(true);const arm=s.arms,verts=arm.geometry.attributes.position,skin=arm.geometry.attributes.skinIndex,weights=arm.geometry.attributes.skinWeight,palm=new T.Vector3(),sample=new T.Vector3();let total=0;
 for(let i=0;i<verts.count;i++){let influence=0;for(let k=0;k<4;k++)if(arm.skeleton.bones[skin.getComponent(i,k)]?.name==='LeftHand')influence+=weights.getComponent(i,k);if(influence<.7)continue;arm.getVertexPosition(i,sample);sample.applyMatrix4(arm.matrixWorld);palm.addScaledVector(sample,influence);total+=influence;}
 const wrist=b.LeftHand.getWorldPosition(new T.Vector3());if(total)palm.multiplyScalar(1/total);else palm.copy(wrist);const fingers=palm.clone().sub(wrist).normalize();actor.add(radio);radio.position.copy(actor.worldToLocal(palm));radio.position.z-=.018*unit;radio.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),fingers);actor.updateMatrixWorld(true);b.LeftHand.attach(radio);
 const scratch={a:new T.Vector3(),c:new T.Vector3(),h:new T.Vector3(),target:new T.Vector3(),pole:new T.Vector3(),axis:new T.Vector3(),elbow:new T.Vector3(),from:new T.Vector3(),to:new T.Vector3(),q:new T.Quaternion(),parent:new T.Quaternion()};
 const saved=[b.LeftArm,b.LeftForeArm,b.LeftHand,b.Head].map(bone=>({bone,q:bone.quaternion.clone()}));let time=0;
 function turn(bone,from,to){scratch.q.setFromUnitVectors(from.normalize(),to.normalize());bone.parent.getWorldQuaternion(scratch.parent);scratch.q.premultiply(scratch.parent.clone().invert()).multiply(scratch.parent).multiply(bone.quaternion);bone.quaternion.copy(scratch.q);bone.updateWorldMatrix(true,true);}
 return {radio,get time(){return time;},restore(){for(const p of saved)p.bone.quaternion.copy(p.q);},update(dt,near){time+=dt;for(const p of saved)p.q.copy(p.bone.quaternion);actor.updateMatrixWorld(true);const q=scratch;const listen=near?1:.5+.5*Math.sin(time*.6);b.Head.getWorldPosition(q.target);actor.getWorldQuaternion(q.parent);q.target.add(q.to.set(-.18*unit,-.06*unit,-.025*unit).applyQuaternion(q.parent));b.LeftHand.getWorldPosition(q.h);q.target.lerp(q.h,(1-listen)*.5);
   b.LeftArm.getWorldPosition(q.a);b.LeftForeArm.getWorldPosition(q.c);b.LeftHand.getWorldPosition(q.h);const l1=q.a.distanceTo(q.c),l2=q.c.distanceTo(q.h),distance=T.MathUtils.clamp(q.a.distanceTo(q.target),Math.abs(l1-l2)+.001,l1+l2-.001);q.axis.copy(q.target).sub(q.a).normalize();q.pole.set(.35,-.5,-.4).applyQuaternion(q.parent);q.pole.addScaledVector(q.axis,-q.pole.dot(q.axis)).normalize();const along=(l1*l1-l2*l2+distance*distance)/(2*distance);q.elbow.copy(q.a).addScaledVector(q.axis,along).addScaledVector(q.pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   turn(b.LeftArm,q.from.copy(q.c).sub(q.a),q.to.copy(q.elbow).sub(q.a));b.LeftForeArm.getWorldPosition(q.c);b.LeftHand.getWorldPosition(q.h);turn(b.LeftForeArm,q.from.copy(q.h).sub(q.c),q.to.copy(q.target).sub(q.c));b.Head.rotation.z+=Math.sin(time*.8)*.025*(near?1:.4);
 }};
}
