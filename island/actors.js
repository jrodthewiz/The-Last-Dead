import { bindGameCues } from './gameCues.js';
import {renderReturn,renderStroke,startTidalAir} from './tidal-air.js';
import {freezeLocalTransforms,sleepHiddenBranch} from './render-lifecycle.js';
import {supportCorpse,clearCorpseSupport} from './corpse-support.js';
import {stepEnemyImpulse} from './shove.js';
import {ENEMY_ROLES,hearNoise,canSeePlayer,neighbourField,attackConnects} from './enemy-behavior.js';
import * as T from '../vendor/three.module.js';
import {clone} from '../vendor/utils/SkeletonUtils.js';
import {bakeBrokenRush,bakeWatchIdle,bakeEnemyReactions,bakeShuffle} from './chase-pose.js';
import {loadGlb} from '../assets/load-glb.js';
import {terrainHeight,groundHeight,effectFloorHeight,clamp} from './data.js';
import {walkableLine,createPathQueue} from './navigation.js';
import {clearShot} from './simulation.js';
import {stylizeModel} from './retro-materials.js';
import {softenSkinSeams} from './skin-seams.js';
import {boundSkin,orderSkinFaces} from './skin-cache.js';
import {coastalVehicle} from './coastal-vehicle.js';
import {createParkedVehicleBatches} from './parked-vehicle-batches.js';
import {mountVehicleContact} from './contact-shadow.js';

const _footA=new T.Vector3(),_footB=new T.Vector3(),_footV=new T.Vector3();

function findFootNodes(model){
  const lFoot=model.getObjectByName('LeftFoot')||model.getObjectByName('mixamorigLeftFoot');
  const lToe=model.getObjectByName('LeftToeBase')||model.getObjectByName('mixamorigLeftToeBase');
  const rFoot=model.getObjectByName('RightFoot')||model.getObjectByName('mixamorigRightFoot');
  const rToe=model.getObjectByName('RightToeBase')||model.getObjectByName('mixamorigRightToeBase');
  return lFoot&&rFoot?{lFoot,lToe:lToe||lFoot,rFoot,rToe:rToe||rFoot}:null;
}

// Measure each variant's actual skinned lowest boot vertices per locomotion
// clip (Idle, Shuffle, Chase, Run) once at template load time. Per-clip
// planted-phase calibration ensures Shuffle/Idle remove hover gaps cleanly to
// ~0mm while Run/Chase never over-drive rotating ankles into the road.
export function calibrateFootOffsets(asset,bounds,scale){
  const probe=clone(asset.scene);
  probe.scale.setScalar(scale);
  probe.position.set(-(bounds.min.x+bounds.max.x)*scale/2,-bounds.min.y*scale,-(bounds.min.z+bounds.max.z)*scale/2);
  const nodes=findFootNodes(probe);
  const fallback={footOff:.13*scale,toeOff:.05*scale};
  if(!nodes)return {byClip:{},fallback};
  const skinned=[];
  probe.traverse(o=>{if(o.isSkinnedMesh)skinned.push(o);});
  const rFootP=new T.Vector3(),rToeP=new T.Vector3();
  const samplePose=(footList,toeList)=>{
    probe.updateMatrixWorld(true);
    nodes.lFoot.getWorldPosition(_footA);
    nodes.lToe.getWorldPosition(_footB);
    nodes.rFoot.getWorldPosition(rFootP);
    nodes.rToe.getWorldPosition(rToeP);
    let minL=Infinity,minR=Infinity;
    for(const sm of skinned){
      sm.skeleton.update();
      const count=sm.geometry.attributes.position.count;
      for(let i=0;i<count;i++){
        sm.getVertexPosition(i,_footV).applyMatrix4(sm.matrixWorld);
        if(_footV.y>.48)continue;
        const dL=(_footV.x-_footA.x)**2+(_footV.z-_footA.z)**2;
        const dR=(_footV.x-rFootP.x)**2+(_footV.z-rFootP.z)**2;
        if(dL<=dR){if(dL<.12&&_footV.y<minL)minL=_footV.y;}
        else if(dR<.12&&_footV.y<minR)minR=_footV.y;
      }
    }
    // Use the lower (stance) boot on each frame so mid-air ankle tilt does not bias calibration.
    const stanceL=Number.isFinite(minL)&&minL<=minR+.012;
    const stanceR=Number.isFinite(minR)&&minR<=minL+.012;
    if(stanceL&&minL<.08){footList.push(_footA.y-minL);toeList.push(_footB.y-minL);}
    if(stanceR&&minR<.08){footList.push(rFootP.y-minR);toeList.push(rToeP.y-minR);}
    if(Number.isFinite(minL)&&Number.isFinite(minR))return [minL,minR];
  };
  const pickOff=(arr,lo,hi,def)=>{
    if(!arr.length)return def;
    arr.sort((a,b)=>a-b);
    // 70th percentile of stance-boot offsets tracks flat & toe-off cleanly without sinking.
    const v=arr[Math.min(arr.length-1,Math.floor(arr.length*.7))];
    return clamp(v,lo,hi);
  };
  const restF=[],restT=[];
  samplePose(restF,restT);
  const baseCal={
    footOff:pickOff(restF,.09*scale,.26*scale,fallback.footOff),
    toeOff:pickOff(restT,.032*scale,.18*scale,fallback.toeOff),
  };
  const byClip={};
  const mixer=new T.AnimationMixer(probe);
  for(const clip of asset.animations.filter(c=>/Idle|Shuffle|Chase|Run/i.test(c.name))){
    const act=mixer.clipAction(clip);
    act.reset().setEffectiveWeight(1).play();
    const fArr=[],tArr=[];
    // Watch poses have a fixed stance. One exact skinned sample replaces
    // the ten generic locomotion samples for this clip.
    const steps=clip.userData?.watch?1:10;
    let support=null;
    for(let s=0;s<steps;s++){
      act.time=(s/steps)*clip.duration;
      mixer.update(0);
      const soles=samplePose(fArr,tArr);
      if(steps===1)support=soles;
    }
    // Measure the chase on the scaled template. Match the toe to the game's
    // travel per cycle, centering each correction on mid-stance.
    let plant=null;
    if(clip.name==='AshWitness_Chase'&&clip.userData?.strideMeters>0){
      const stride=clip.userData.strideMeters;
      const sample=(phase,toe)=>{
        act.time=phase*clip.duration;
        mixer.update(0);
        return toe.getWorldPosition(_footB).z+phase*stride;
      };
      const left=sample(.4075,nodes.lToe),right=sample(.885,nodes.rToe);
      plant=new Float32Array(101);
      for(let i=0;i<=100;i++){
        // The right foot releases across the loop seam.
        const phase=i<20?1+i/100:i/100,isLeft=phase<.7;
        const age=phase-(isLeft?.35:.84);
        const duration=isLeft?.115:.09;
        const blend=T.MathUtils.smoothstep(age,-.11,0)*(1-T.MathUtils.smoothstep(age,duration,duration+.16));
        if(blend>0){
          const contact=phase-age+clamp(age,0,duration);
          const delta=(isLeft?left:right)-sample(contact,isLeft?nodes.lToe:nodes.rToe);
          plant[i]=blend*clamp(delta,-.20,.20);
        }
      }
    }
    act.stop();
    byClip[clip.name]={
      plant,support,
      footOff:pickOff(fArr,.09*scale,.26*scale,baseCal.footOff),
      toeOff:pickOff(tArr,.032*scale,.18*scale,baseCal.toeOff),
    };
  }
  return {byClip,fallback:baseCal};
}

// Seat the lowest stance boot flush onto floorY during grounded locomotion
// (idle/walk/run) and cache exact world sole centers, forward axes and lift
// heights for the ground shader's per-foot contact occlusion and lifted shadows.
export function groundEnemyFeet(e,floorY){
  const rig=e?.footRig;
  if(!rig||!e.root)return;
  e.model.position.y=rig.baseModelY;
  e.model.position.z=rig.baseModelZ;
  if(!e.alive){e.footState=null;return;}
  const grounded=e.state==='idle'||e.state==='walk'||e.state==='run'||!e.state;
  const clipName=e.action?.getClip?.()?.name;
  const cal=(clipName&&rig.byClip?.[clipName])||rig.fallback;
  if(cal.plant&&e.state==='run'){
    const t=100*(e.action.time/e.action.getClip().duration%1),i=Math.floor(t);
    e.model.position.z+=T.MathUtils.lerp(cal.plant[i],cal.plant[i+1],t-i)*e.action.getEffectiveWeight();
  }
  // Resolve just the foot chains before seating. The render traversal
  // updates the complete pose once, after this correction.
  rig.lToe.updateWorldMatrix(true,false);
  rig.rToe.updateWorldMatrix(true,false);
  _footA.setFromMatrixPosition(rig.lFoot.matrixWorld);_footB.setFromMatrixPosition(rig.lToe.matrixWorld);
  let lSoleRaw=Math.min(_footB.y-cal.toeOff,_footA.y-cal.footOff);
  const lx=_footA.x*.38+_footB.x*.62,lz=_footA.z*.38+_footB.z*.62;
  let ldx=_footB.x-_footA.x,ldz=_footB.z-_footA.z;
  const lLen=Math.hypot(ldx,ldz);
  if(lLen>1e-4){ldx/=lLen;ldz/=lLen;}else{ldx=Math.sin(e.root.rotation.y);ldz=Math.cos(e.root.rotation.y);}
  _footA.setFromMatrixPosition(rig.rFoot.matrixWorld);_footB.setFromMatrixPosition(rig.rToe.matrixWorld);
  let rSoleRaw=Math.min(_footB.y-cal.toeOff,_footA.y-cal.footOff);
  const rx=_footA.x*.38+_footB.x*.62,rz=_footA.z*.38+_footB.z*.62;
  let rdx=_footB.x-_footA.x,rdz=_footB.z-_footA.z;
  const rLen=Math.hypot(rdx,rdz);
  if(rLen>1e-4){rdx/=rLen;rdz/=rLen;}else{rdx=Math.sin(e.root.rotation.y);rdz=Math.cos(e.root.rotation.y);}
  const blend=cal.support?e.action.getEffectiveWeight():0;
  if(blend){
    lSoleRaw=T.MathUtils.lerp(lSoleRaw,floorY+cal.support[0],blend);
    rSoleRaw=T.MathUtils.lerp(rSoleRaw,floorY+cal.support[1],blend);
  }
  const stanceErr=Math.min(lSoleRaw,rSoleRaw)-floorY;
  // Pull hover gaps down cleanly to floorY while preventing upward drift or penetration.
  const seat=grounded?clamp(stanceErr,-.006-.035*blend,.042+.075*blend):0;
  if(seat!==0){
    e.model.position.y=rig.baseModelY-seat;
  }
  const leftLift=Math.max(0,lSoleRaw-seat-floorY);
  const rightLift=Math.max(0,rSoleRaw-seat-floorY);
  if(!e.footState)e.footState={left:{x:0,z:0,y:0,lift:0,dx:0,dz:1},right:{x:0,z:0,y:0,lift:0,dx:0,dz:1}};
  e.footState.left.x=lx;e.footState.left.z=lz;e.footState.left.y=floorY;e.footState.left.lift=leftLift;e.footState.left.dx=ldx;e.footState.left.dz=ldz;
  e.footState.right.x=rx;e.footState.right.z=rz;e.footState.right.y=floorY;e.footState.right.lift=rightLift;e.footState.right.dx=rdx;e.footState.right.dz=rdz;
}

// Bake once on each shared template. Height alone paints sleeves onto bare
// arms and hands, especially on the dockworker's bent-arm bind pose.
export function bakeExposedSkin(mesh,sleeveless){
  const {geometry,skeleton}=mesh;
  const {skinIndex,skinWeight}=geometry.attributes;
  if(geometry.index&&skinIndex.count<65535&&!geometry.groups.length&&geometry.drawRange.start===0&&geometry.drawRange.count===Infinity){
    const indices=geometry.index.array;
    const ordered=indices.length>30000?orderSkinFaces(indices,skinIndex.count):new Uint16Array(indices);
    geometry.setIndex(new T.BufferAttribute(ordered,1));
  }
  if(geometry.hasAttribute('exposedSkin'))return;
  const exposed=skeleton.bones.map(({name})=>
    /^(neck|head|head_end|headfront|jaw|tongue|(?:left|right)(?:hand|grip))$/i.test(name)||
    (sleeveless&&/^(left|right)(fore)?arm$/i.test(name)));
  const mask=new Uint8Array(skinIndex.count);
  for(let i=0;i<mask.length;i++){
    let weight=0;
    for(let j=0;j<4;j++){
      if(exposed[skinIndex.getComponent(i,j)])weight+=skinWeight.getComponent(i,j);
    }
    mask[i]=Math.round(255*Math.min(1,weight));
  }
  geometry.setAttribute('exposedSkin',new T.BufferAttribute(mask,1,true));
}


// The scan is continuous across the texture cuts. Auto-rigging also gave
// some fingertips more thigh than wrist weight. Identify the disconnected
// sleeves below the elbows before isolating the two sets of influences.
export function separateDockworkerHands(mesh){
  const g=mesh.geometry,{position:p,skinIndex,skinWeight}=g.attributes;
  const limb=mesh.skeleton.bones.map(b=>/(Arm|Hand|Grip)$/.test(b.name));
  const linked=new Int32Array(p.count).fill(-1),weld=new Map();
  const totals=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y<.62||y>1.18)continue;
    let total=0;
    for(let j=0;j<4;j++)if(limb[skinIndex.getComponent(i,j)])total+=skinWeight.getComponent(i,j);
    totals[i]=total;
    const key=p.getX(i)+','+y+','+p.getZ(i);
    if(!weld.has(key))weld.set(key,i);
    linked[i]=weld.get(key);
  }
  function root(i){
    while(linked[i]!==i){linked[i]=linked[linked[i]];i=linked[i];}
    return i;
  }
  const a=g.index.array;
  for(let i=0;i<a.length;i++){
    const u=a[i],v=a[i%3===2?i-2:i+1];
    if(linked[u]>=0&&linked[v]>=0)linked[root(u)]=root(v);
  }
  const sleeve=new Set();
  for(let i=0;i<p.count;i++)if(linked[i]>=0&&totals[i]>.9)sleeve.add(root(i));
  for(let i=0;i<p.count;i++){
    const total=totals[i];
    if(total<=0||total>=1)continue;
    const arm=sleeve.has(root(i));
    const weight=arm?total:1-total;
    const shoulder=T.MathUtils.smoothstep(p.getY(i),1.025,1.18);
    for(let j=0;j<4;j++){
      const keep=limb[skinIndex.getComponent(i,j)]===arm;
      const original=skinWeight.getComponent(i,j);
      skinWeight.setComponent(i,j,T.MathUtils.lerp(keep?original/weight:0,original,shoulder));
    }
  }
  smoothCoatShoulders(g,mesh.skeleton.bones.length);
  skinWeight.needsUpdate=true;
}

// Soften the abrupt armpit crease along the coat surface. Follow only
// connected faces, so a nearby sleeve never inherits weights from a hip.
function smoothCoatShoulders(g,joints){
  const {position:p,skinIndex:ids,skinWeight:w}=g.attributes;
  const lookup=new Map(),nodes=[],index=new Int32Array(p.count).fill(-1);
  for(const i of g.index.array){
    if(index[i]>=0||p.getY(i)<1.01||p.getY(i)>1.64)continue;
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
    if(!lookup.has(key)){
      lookup.set(key,nodes.length);
      const weights=new Float32Array(joints);
      for(let j=0;j<4;j++)weights[ids.getComponent(i,j)]+=w.getComponent(i,j);
      const y=p.getY(i),x=Math.abs(p.getX(i));
      const blend=T.MathUtils.smoothstep(y,1.025,1.125)*(1-T.MathUtils.smoothstep(y,1.48,1.62))*T.MathUtils.smoothstep(x,.055,.145);
      nodes.push({weights,next:new Float32Array(joints),near:new Set(),blend});
    }
    index[i]=lookup.get(key);
  }
  const a=g.index.array;
  for(let i=0;i<a.length;i++){
    const u=index[a[i]],v=index[a[i%3===2?i-2:i+1]];
    if(u>=0&&v>=0&&u!==v){nodes[u].near.add(v);nodes[v].near.add(u);}
  }
  for(let pass=0;pass<9;pass++){
    for(const n of nodes){
      n.next.set(n.weights);
      if(!n.blend||!n.near.size)continue;
      const t=.67*n.blend/n.near.size;
      for(const k of n.near){
        const adj=nodes[k].weights;
        for(let j=0;j<joints;j++)n.next[j]+=t*(adj[j]-n.weights[j]);
      }
    }
    for(const n of nodes){const temp=n.weights;n.weights=n.next;n.next=temp;}
  }
  for(let i=0;i<p.count;i++){
    const n=nodes[index[i]];
    if(!n?.blend)continue;
    if(!n.best){
      n.best=Array.from(n.weights.keys()).sort((a,b)=>n.weights[b]-n.weights[a]).slice(0,4);
      n.sum=n.best.reduce((s,j)=>s+n.weights[j],0);
    }
    for(let j=0;j<4;j++){
      ids.setComponent(i,j,n.best[j]);
      w.setComponent(i,j,n.weights[n.best[j]]/n.sum);
    }
  }
  ids.needsUpdate=true;
}

export async function loadActors(scene,data,onProgress){
  const [zombie,truck,sedan,runner,dockworker]=await Promise.all([
    loadGlb(new URL('../assets/models/afterlife-ash-witness-motion-v07.glb',import.meta.url).href),
    coastalVehicle(true),
    coastalVehicle(false),
    loadGlb(new URL('../assets/models/zombie-variants/fever-runner.glb',import.meta.url).href),
    loadGlb(new URL('../assets/models/zombie-variants/drowned-dockworker.glb',import.meta.url).href),
  ]);
  const enemies=[];
  const templates=[zombie,dockworker,runner].map((asset,ti)=>{
    if(asset===dockworker)asset.scene.traverse(o=>{
      if(o.isSkinnedMesh&&o.geometry.index?.count>30000)separateDockworkerHands(o);
    });
    asset.scene.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      softenSkinSeams(o.geometry);
      bakeExposedSkin(o,asset===runner);
    });
    const bounds=new T.Box3().setFromObject(asset.scene);
    // The pose bounds are already needed for scale. Reuse their enclosing
    // sphere on each clone instead of skinning every vertex of every infected
    // again on the first draw. These actors use distance culling, not spheres.
    asset.scene.traverse(o=>{if(o.isSkinnedMesh&&o.boundingBox)o.boundingSphere=o.boundingBox.getBoundingSphere(new T.Sphere());});
    const refScale=(ti===2?1.85:1.95)/(bounds.max.y-bounds.min.y);
    const style=['witness','dockworker','runner'][ti];
    const posed=bakeShuffle(bakeEnemyReactions(bakeWatchIdle(asset,style),style),style);
    const footCal=calibrateFootOffsets(posed,bounds,refScale);
    const chase=ti===2?ENEMY_ROLES.runner.runClip:ENEMY_ROLES.shambler.runClip;
    return {asset:bakeBrokenRush(posed,chase,[1,.74,.85][ti],style),bounds,footCal};
  });
  const coatTints=[[.44,.72,.91],[.87,.48,.30],[.58,.72,.42],[.46,.55,.65],[.93,.74,.45]];
  for(const [index,source] of data.enemies.entries()){
    const role=index%4===2?'runner':'shambler',variant=role==='runner'?2:index%3===1?1:0,{asset,bounds,footCal}=templates[variant],scale=(role==='runner'?1.85:1.95)/(bounds.max.y-bounds.min.y);
    const root=new T.Group(),model=clone(asset.scene);model.scale.setScalar(scale);const baseModelY=-bounds.min.y*scale;model.position.set(-(bounds.min.x+bounds.max.x)*scale/2,baseModelY,-(bounds.min.z+bounds.max.z)*scale/2);model.rotation.y=0;
    stylizeModel(model,{entity:'zombie'});
    const opaque=[];
    const tint=new T.Color(role==='runner'?0xa5aa9c:0xafb0a0);
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.frustumCulled=false;
      if(o.isSkinnedMesh&&!Array.isArray(o.material)&&!o.material.transparent&&o.material.depthWrite)opaque.push(o);
      for(const m of (Array.isArray(o.material)?o.material:[o.material])){
        m.color?.multiply(tint);
        m.userData.coatTint=coatTints[(index+variant)%coatTints.length];
      }
    });
    // R63 grounding: per-foot analytic sole contact and lifted-boot projected
    // shadows in the ground shader replace the static 1.55m pelvis blob disc so
    // planted soles seal cleanly while raised boots keep daylight underneath.
    boundSkin(model);root.add(model);sleepHiddenBranch(root);root.position.set(source.x,effectFloorHeight(source.x,source.z,groundHeight(source.x,source.z)),source.z);scene.add(root);
    const mixer=new T.AnimationMixer(model),actions={};for(const clip of asset.animations)actions[clip.name]=mixer.clipAction(clip);
    const footNodes=findFootNodes(model);
    const footRig=footNodes?{...footNodes,byClip:footCal.byClip,fallback:footCal.fallback,baseModelY,baseModelZ:model.position.z}:null;
    let mirrorBody=null;
    model.traverse(o=>{if(o.isSkinnedMesh&&(!mirrorBody||(o.geometry.index?.count??o.geometry.attributes.position.count)>(mirrorBody.geometry.index?.count??mirrorBody.geometry.attributes.position.count)))mirrorBody=o;});
    const enemy={...source,role,opaque,mirrorBody,variant:['ash witness','drowned dockworker','fever runner'][variant],lastKnown:null,sightTimer:0,seesPlayer:false,attackYaw:0,root,model,mixer,actions,footRig,footState:null,state:'',cooldown:0,notice:0,alive:true,home:{x:source.x,z:source.z},hit:0,path:[],navTimer:0,attackTimer:0};setEnemyAction(enemy,'idle');enemy.action.time=(source.phase%1)*enemy.action.getClip().duration;enemies.push(enemy);
  }
  const carFloor=(x,z)=>effectFloorHeight(x,z,groundHeight(x,z));
  function vehicle(template,x,z,angle,drive=false){
    const model=template.scene.clone(true),box=new T.Box3().setFromObject(model),s=4.8/Math.max(box.max.x-box.min.x,box.max.z-box.min.z);model.scale.setScalar(s);model.position.set(-(box.max.x+box.min.x)*s/2,-box.min.y*s,-(box.max.z+box.min.z)*s/2);
    stylizeModel(model,{entity:'vehicle'});const root=new T.Group();root.add(model);
    root.position.set(x,carFloor(x,z)+.01,z);root.rotation.set(0,drive?Math.PI-angle:Math.PI+angle,0,'YXZ');
    const updateContact=mountVehicleContact(root,carFloor);
    scene.add(root);if(!drive)freezeLocalTransforms(root);
    const wheelTurn=drive?{value:0}:null;
    if(drive)model.traverse(o=>{if(o.isMesh)o.material.userData.wheelTurn=wheelTurn;});
    return {root,x,z,angle,speed:0,drive,home:{x,z,angle},updateContact,wheelTurn,wheelRadius:.402*s};
  }
  const vehicles=[vehicle(truck,-690,260,1.76,true),vehicle(truck,752,76,Math.PI/2,true)];
  const parked=createParkedVehicleBatches(scene,sedan,[...data.wrecks.map(w=>({...w,wreck:true})),...data.parkedCars],carFloor);
  if(!parked){
    for(const w of data.wrecks){const v=vehicle(sedan,w.x,w.z,w.angle);v.root.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.multiplyScalar(.65);}});}
    for(const v of data.parkedCars)vehicle(sedan,v.x,v.z,v.angle);
  }
  onProgress?.();return {enemies,vehicles,parked,animationNames:zombie.animations.map(a=>a.name)};
}
const clips={idle:'AshWitness_Idle',walk:'AshWitness_Shuffle',run:'AshWitness_Run',attack:'AshWitness_AttackLunge',hit:'AshWitness_HitRecoil',dead:'AshWitness_Collapse'};
const actorFrustum=new T.Frustum(),actorProjection=new T.Matrix4(),actorBounds=new T.Sphere(new T.Vector3(),5.5);
// First cull entire rigs against a generous world-space
// envelope; AI and animation still advance outside the camera view.
export function cullActorViews(enemies,camera,range=150){
 camera.updateWorldMatrix(true,false);
 actorFrustum.setFromProjectionMatrix(actorProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
 for(const e of enemies){
   actorBounds.center.copy(e.root.position);actorBounds.center.y+=1;
   const distanceSq=e.root.position.distanceToSquared(camera.position);
   e.root.visible=distanceSq<range*range&&actorFrustum.intersectsSphere(actorBounds);
   // Close opaque figures can cover most of the street. Populate depth
   // nearest first so hidden scenery and overlapping rigs skip shading.
   if(e.root.visible&&e.opaque){
     const order=distanceSq<24*24?-4+distanceSq/576:0;
     for(const mesh of e.opaque)mesh.renderOrder=order;
   }
 }
}
export function setEnemyAction(e,state){
  if(e.state===state)return;if(state!=='dead')clearCorpseSupport(e);
  const previous=e.state;
  // Remember the planted leg and breathing pose independently. Crossing a
  // doorway or pausing at a corner should not restart every actor in sync.
  if(e.action){
    const phase=(e.action.time/e.action.getClip().duration)%1;
    if(e.state==='idle')e.idlePhase=phase;
    else if(e.state==='walk'||e.state==='run')e.gaitPhase=phase;
  }
  e.state=state;
  const action=e.actions[state==='run'?ENEMY_ROLES[e.role||'shambler'].runClip:clips[state]]||e.actions[clips.idle]||Object.values(e.actions)[0];if(!action)return;
  action.reset().setEffectiveWeight(1).play();
  if(e.action&&e.action!==action){
    // Keep the authored recoil visible after contact. Interruptions start
    // at the current contribution, so a half-blended lunge never pops to 1.
    const recover=previous==='attack'&&state==='idle';
    const fade=state==='hit'?.063:recover?(e.role==='runner'?.32:.41):state==='attack'?(e.role==='runner'?.16:.22):.18;
    e.action.setEffectiveWeight(e.action.getEffectiveWeight()).fadeOut(fade);
    action.fadeIn(fade);
  }
  if(state==='walk'||state==='run')action.time=(e.gaitPhase??((e.phase||0)%1<.5?0:.5))*action.getClip().duration;
  else if(state==='idle')action.time=(e.idlePhase??0)*action.getClip().duration;
  action.clampWhenFinished=['dead','attack','hit'].includes(state);action.setLoop(['dead','attack','hit'].includes(state)?T.LoopOnce:T.LoopRepeat,Infinity);e.action=action;
}
const pathQueues=new WeakMap();
export function navigationMetrics(grid){return pathQueues.get(grid)?.stats??null;}
export function resetNavigation(grid){pathQueues.get(grid)?.clear();}
export function updateEnemies(enemies,primary,grid,dt,time,onDamage,companions=[]){
 let paths=pathQueues.get(grid);if(!paths){paths=createPathQueue(grid);pathQueues.set(grid,paths);}
 const floor=(x,z)=>grid.floorAt?.(x,z)??groundHeight(x,z),visualFloor=grid.effectFloorAt||floor,separate=neighbourField(enemies);let attackers=enemies.filter(e=>e.alive&&e.attackTimer>0).length;let supportBudget=384;
 for(const e of enemies){
  let player=primary;for(const other of companions)if(other.health>0&&(player.health<=0||Math.hypot(e.x-other.x,e.z-other.z)<Math.hypot(e.x-player.x,e.z-player.z)))player=other;
  const distance=Math.hypot(e.x-player.x,e.z-player.z);e.root.visible=Math.hypot(e.x-primary.x,e.z-primary.z)<150;if(distance>=150){e.notice=Math.max(0,e.notice-dt);continue;}
  e.crimsonWindow=Math.max(0,(e.crimsonWindow||0)-dt);if(e.finisherHeld)continue;
  e.cooldown=Math.max(0,e.cooldown-dt);e.hit=Math.max(0,e.hit-dt);if(!e.alive){if(!e.corpseSupport?.settled||!e.action?.paused)e.mixer.update(dt);supportBudget-=supportCorpse(e,visualFloor,dt,supportBudget);continue;}
  if(e.hit>0&&e.attackTimer>0){e.attackTimer=0;attackers--;}
  stepEnemyImpulse(e,grid,dt);
  const role=ENEMY_ROLES[e.role||'shambler'];e.navTimer-=dt;e.sightTimer=(e.sightTimer||0)-dt;
  if(e.sightTimer<=0){e.sightTimer=.16;e.seesPlayer=canSeePlayer(e,player,grid);}
  if(e.seesPlayer){e.notice=7;e.lastKnown={x:player.x,z:player.z};e.heard=false;}else e.notice=Math.max(0,e.notice-dt);
  if(e.notice>0&&!e.lastKnown)e.lastKnown={x:player.x,z:player.z};
  let tx=e.home.x+Math.sin(time*.1+e.phase)*4,tz=e.home.z+Math.cos(time*.08+e.phase)*4,speed=.55,next='walk';
  if(e.notice>0&&e.lastKnown){tx=e.lastKnown.x;tz=e.lastKnown.z;speed=e.seesPlayer?role.speed:1.3;next=e.seesPlayer?'run':'walk';
   // Runners take a short lateral route while the slower dead hold the centre.
   if(e.role==='runner'&&e.seesPlayer&&distance>3&&distance<16){const side=e.phase>3?-1:1,dx=player.x-e.x,dz=player.z-e.z;const fx=tx+dz/distance*2.3*side,fz=tz-dx/distance*2.3*side;if(walkableLine(grid,e.x,e.z,fx,fz)){tx=fx;tz=fz;}}
   if(e.navTimer<=0&&Math.hypot(tx-e.x,tz-e.z)>1){e.navTimer=.7+e.phase*.04;const ax=e.x,az=e.z,goalX=tx,goalZ=tz;
    paths.request(e,ax,az,goalX,goalZ,()=>e.alive&&!e.finisherHeld&&e.notice>0&&Math.hypot(e.x-player.x,e.z-player.z)<150&&Math.hypot(e.x-ax,e.z-az)<3&&!!e.lastKnown&&Math.hypot(e.lastKnown.x-goalX,e.lastKnown.z-goalZ)<6,path=>{if(path.length&&!walkableLine(grid,e.x,e.z,path[0].x,path[0].z)){e.navTimer=0;return;}e.path=path;});
   }
   while(e.path.length&&Math.hypot(e.x-e.path[0].x,e.z-e.path[0].z)<.7)e.path.shift();if(e.path.length){tx=e.path[0].x;tz=e.path[0].z;}
  }
  // After reaching the last sound, stop and scan instead of walking in
  // place. Never read a hidden player's current position to steer the scan.
  const searching=!e.seesPlayer&&e.notice>0&&e.lastKnown&&Math.hypot(e.lastKnown.x-e.x,e.lastKnown.z-e.z)<1.1;
  if(searching){tx=e.x;tz=e.z;e.path.length=0;}
  const oldX=e.x,oldZ=e.z,dx=tx-e.x,dz=tz-e.z,dist=Math.hypot(dx,dz),sameLevel=Math.abs(player.y-e.root.position.y)<2.1;
  if(e.attackTimer>0){e.attackTimer=Math.max(0,e.attackTimer-dt);next='attack';if(e.attackTimer===0){if(attackConnects(e,player,grid))(player===primary?onDamage:player.onDamage)(role.damage);e.cooldown=role.recovery;attackers--;}}
  else if(distance<1.8&&sameLevel&&e.seesPlayer){next='idle';if(e.cooldown===0&&e.hit===0&&attackers<2){e.attackTimer=role.windup;e.attackYaw=Math.atan2(player.x-e.x,player.z-e.z);e.windupYaw=e.root.rotation.y;next='attack';attackers++;}}
  else if(dist>.65&&e.hit===0){const mx=dx/dist*speed*dt,mz=dz/dist*speed*dt,y=floor(e.x,e.z);if(!grid.blocked(e.x+mx,e.z,y,.35)&&floor(e.x+mx,e.z)>1)e.x+=mx;if(!grid.blocked(e.x,e.z+mz,y,.35)&&floor(e.x,e.z+mz)>1)e.z+=mz;}
  else next='idle';
  if(e.attackTimer===0){const push=separate(e),y=floor(e.x,e.z);if(!grid.blocked(e.x+push.x*dt,e.z,y,.35)&&floor(e.x+push.x*dt,e.z)>1)e.x+=push.x*dt;if(!grid.blocked(e.x,e.z+push.z*dt,y,.35)&&floor(e.x,e.z+push.z*dt)>1)e.z+=push.z*dt;}
  if(e.hit>0){next='hit';if(e.attackTimer>0)attackers--;e.attackTimer=0;}
  const moved=Math.hypot(e.x-oldX,e.z-oldZ);if(['walk','run'].includes(next)&&moved<dt*.04)next='idle';setEnemyAction(e,next);e.root.position.set(e.x,visualFloor(e.x,e.z),e.z);
  if(next==='attack'){
    const start=e.windupYaw??e.root.rotation.y,delta=e.attackYaw-start;
    const turn=T.MathUtils.smoothstep(1-e.attackTimer/role.windup,0,.68);
    e.root.rotation.y=start+turn*Math.atan2(Math.sin(delta),Math.cos(delta));
  }else if(e.attackTimer===0){const fx=moved>.001?e.x-oldX:dx,fz=moved>.001?e.z-oldZ:dz,targetYaw=searching?e.phase+1.85*Math.sin(e.notice*1.35+e.phase):Math.atan2(fx,fz),turn=Math.atan2(Math.sin(targetYaw-e.root.rotation.y),Math.cos(targetYaw-e.root.rotation.y));e.root.rotation.y+=turn*(1-Math.exp(-9*dt));}
  const action=e.action;
  const attackClip=next==='attack'?action?.getClip():null;
  const syncAttack=attackClip?.name===clips.attack;
  if(syncAttack){
    // Windup is simulation-owned. Sample the authored contact on the damage
    // frame without advancing the attack a render step as it first starts.
    action.time=clamp(1-e.attackTimer/role.windup,0,1)*(attackClip.userData?.contactSeconds??.48);
    action.timeScale=0;
  }else if(action){
    if(next==='walk'||next==='run'){
      const clip=action.getClip();
      const stride=clip.userData?.strideMeters;
      const speed=moved/Math.max(dt,.001);
      const fallback=next==='walk'?speed:speed/2;
      action.timeScale=Number.isFinite(stride)&&stride>0?speed*clip.duration/stride:clamp(fallback,.25,1.65);
    }else action.timeScale=1;
  }
  e.mixer.update(dt);
  if(syncAttack)action.timeScale=1; // An outgoing crossfade can play the authored follow-through.
  if(e.root.visible)groundEnemyFeet(e,e.root.position.y);
 }
 paths.advance();
}
export function damageEnemy(e,damage){e.health-=damage;e.hit=.28;e.crimsonWindow=1.25;e.notice=10;if(e.health<=0){e.alive=false;if(!e.finisherHeld)setEnemyAction(e,'dead');return true;}return false;}

export class Soundscape {
  constructor(){this.volume=.45;this.buffers=new Map();this.context=null;this.step=0;this.lastPlay=new Map();this.voices=new Set();}
  async start(){
    if(this.context){await this.context.resume();return;}
    this.context=new (window.AudioContext||window.webkitAudioContext)();this.gain=this.context.createGain();this.gain.gain.value=this.volume;bindGameCues(this.context,this.gain,()=>this.volume>0);this.nextCoast=this.context.currentTime+3;this.gain.connect(this.context.destination);
    for(const [name,samples] of [['roof',renderReturn(true)],['coast',renderReturn(false)],
      ['stroke-1',renderStroke(-1)],['stroke1',renderStroke(1)]]){
      const buffer=this.context.createBuffer(1,samples.length,16000);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(name,buffer);
    }
    const paths={windBed:'sourced/horror/ward-wind-loop.ogg',creak:'sourced/horror/wood-creak.ogg',voice2:'sourced/enemies/zombie-moan-07.ogg',voice3:'sourced/enemies/zombie-moan-11.ogg',stepB:'movement/footstep-01.ogg',stepC:'movement/footstep-03.ogg',cloth:'atmosphere/cloth-rustle-02.ogg',flesh:'free-gore-v1/blood-spit-02.wav',crimson:'sfx/processed/blood-burst.wav',voice:'sourced/enemies/zombie-moan-03.ogg',ossuary:'sourced/weapons/ossuary-02.ogg',breach:'sourced/weapons/breach-02.ogg',arc:'sfx/processed/arc-lance.wav',reliquary:'sourced/weapons/reliquary-02.ogg',carrion:'sourced/weapons/carrion-sks-02.ogg',mourning:'sourced/weapons/mourning-mosin-01.ogg',bat:'melee/bat-swing-01.ogg',chainsaw:'melee/chainsaw-idle.ogg',cut:'melee/chainsaw-hit.ogg',explosion:'sfx/cc0-dull-explosion.wav',step:'movement/footstep-02.ogg',soaked:'movement/footstep-04.ogg',shot:'sourced/weapons/carrion-sks-01.ogg',hit:'enemy/enemy-death-01.wav',reload:'afterlife/weapon-latch-metal.ogg',collect:'ui/coin-01.mp3'};
    Object.assign(paths,{'melee-flesh':'sfx/cc0-splat-hit.wav','bat-contact':'baseline/impact-impactSoft_heavy_000.ogg','blade-contact':'sfx/processed/impact-metal-flesh.wav','hammer-contact':'baseline/impact-impactPunch_heavy_000.ogg','pipe-contact':'baseline/impact-impactMetal_medium_002.ogg'});
    // Decode known local samples without turning a missing optional cue into a
    // gameplay failure. The rifle report below has a synthesized fallback.
    // Bound concurrent decoding during scene startup. Prioritize combat cues.
    Object.assign(paths,{reportBody:'field/shot.wav',boot1:'field/boot1.wav',boot2:'field/boot2.wav',boot3:'field/boot3.wav',blunt:'field/body.wav'});
    const cues=Object.entries(paths).sort(([a],[b])=>Number(/^(voice|shot|reload|hit|step)$/.test(b))-Number(/^(voice|shot|reload|hit|step)$/.test(a)));
    await Promise.all(Array.from({length:5},async()=>{
      while(cues.length){
        const [name,path]=cues.shift();
        try{
          const response=await fetch(new URL('../assets/audio/'+path,import.meta.url));
          if(response.ok)this.buffers.set(name,await this.context.decodeAudioData(await response.arrayBuffer()));
        }catch{/* Optional samples may be unavailable. */}
      }
    }));
    const bed=this.buffers.get('windBed');
    if(bed){
      const source=this.context.createBufferSource();
      source.buffer=bed;source.loop=true;source.playbackRate.value=.91;
      this.breeze=this.context.createGain();this.breeze.gain.value=0;
      source.connect(this.breeze).connect(this.gain);source.start();
      this.menu(this.inMenu);
    }
    this.air=await startTidalAir(this.context,this.gain);
    this.wind=this.air.wind;
  }
  menu(active){
    if(active&&!this.inMenu)for(const source of this.voices)source.stop();
    this.inMenu=!!active;
    if(!this.context)return;
    if(active){
      this.nextCoast=this.context.currentTime+3;
      if(this.motor)this.motor.gain.gain.setTargetAtTime(0,this.context.currentTime,.04);
    }
    this.breeze?.gain.setTargetAtTime(active?.25:0,this.context.currentTime,.55);
  }
  coastTick(){
    if(!this.inMenu||this.context?.state!=='running')return;
    this.air?.update(4,Infinity,false,false);
    const now=this.context.currentTime;
    if(now<this.nextCoast||!this.buffers.has('voice'))return;
    const i=this.coastIndex=(this.coastIndex??-1)+1;
    this.nextCoast=now+[8,13,9,17][i%4];
    if(i%2===0&&this.buffers.has('creak'))this.play('creak',.09,.8,-.56);
    else this.callOut(.09,.74,.64*Math.sin(i*1.73));
  }
  callOut(volume,rate,pan){
    const i=this.callIndex=(this.callIndex??-1)+1;
    const cue=['voice','voice2','voice3'][i%3];
    if(this.buffers.has(cue))this.play(cue,volume,rate,pan);
  }
  report(id,covered){
    const cue=id==='carbine'?'shot':id;
    const count=this.voices.size;
    // Cycle a small pitch offset on the source only, so repeated cues
    // keep the same room response without sounding like a stuck sample.
    this.reportIndex=((this.reportIndex??-1)+1)%5;
    this.play(cue,.41,1+.014*Math.sin(this.reportIndex*2.513274));
    if(this.voices.size===count||this.voices.size>=24||!this.buffers.has(cue))return;
    const now=this.context.currentTime;
    if(now-(this.lastReturn??-1)<.18)return;
    this.lastReturn=now;
    if(id==='carbine'&&this.buffers.has('reportBody'))this.play('reportBody',.105,covered?.93:1);
    const rate=({carbine:1,breach:.78,arc:1.32,ossuary:1.14,carrion:1.08,mourning:.89,reliquary:.74})[id]??1;
    this.play(covered?'roof':'coast',covered?.102:.084,rate,++this.step%2?.24:-.24);
  }
  infectedSteps(enemies,listener){
    if(!this.buffers.has('soaked')||this.context.state!=='running')return;
    let volume=0,pan=0,rate=1;
    for(const e of enemies){
      const feet=e.footState;
      if(!e.alive||!feet||e.state!=='run'||!e.root.visible){e.lastPlant=null;continue;}
      const mask=(feet.left.lift<.035?1:0)|(feet.right.lift<.035?2:0);
      const strike=e.lastPlant!=null&&(mask&~e.lastPlant);
      e.lastPlant=mask;
      if(!strike)continue;
      const dx=e.x-listener.x,dz=e.z-listener.z;
      const distance=Math.hypot(dx,dz,e.root.position.y-listener.y);
      const level=.19*Math.max(0,1-distance/15)**2;
      if(level<=volume)continue;
      volume=level;
      rate=(e.role==='runner'?1.04:.86)+(strike===1?.04:-.04);
      pan=(dx*Math.cos(listener.yaw)+dz*Math.sin(listener.yaw))/Math.max(1,distance);
    }
    if(volume>.003&&this.context.currentTime-(this.lastPlantTime??-1)>.075){
      this.lastPlantTime=this.context.currentTime;
      this.play('soaked',volume,rate,pan);
    }
  }
  travel({swimming,sprinting,speed},side,grass=false){
    const effort=clamp(speed/(swimming?2.5:sprinting?9.3:5.2),0,1);
    this.strideIndex=((this.strideIndex??-1)+1)%4;
    const variant=['step','stepB','stepC','stepB'][this.strideIndex];
    const cue=swimming?'stroke'+side:this.buffers.has(variant)?variant:'step';
    if(grass&&!swimming&&this.buffers.has('cloth'))this.play('cloth',.048+.038*effort,.84+side*.09+.18*effort,.29*side);
    if(!this.buffers.has(cue))return;
    if(!swimming&&!grass){const boot='boot'+[1,2,3,2][this.strideIndex];if(this.buffers.has(boot))this.play(boot,.046*effort,1+.03*side,.12*side);}
    const level=swimming?.145:sprinting?.15:.13;
    this.play(cue,level*(.58+.42*effort),1+.035*side+.045*effort,.12*side);
  }
  engine(speed,on){if(!this.context)return;if(!this.motor){const osc=this.context.createOscillator(),filter=this.context.createBiquadFilter(),gain=this.context.createGain();osc.type='sawtooth';filter.type='lowpass';filter.frequency.value=260;osc.connect(filter);filter.connect(gain);gain.connect(this.gain);gain.gain.value=0;osc.start();this.motor={osc,gain};}this.motor.osc.frequency.setTargetAtTime(32+speed*2.4,this.context.currentTime,.1);this.motor.gain.gain.setTargetAtTime(on?.07:0,this.context.currentTime,.12);}
  setVolume(v){this.volume=v;if(this.gain)this.gain.gain.setTargetAtTime(v,this.context.currentTime,.1);}
  pause(p){if(this.context)(p?this.context.suspend():this.context.resume()).catch(()=>{});}
  play(name,volume=.35,rate=1,pan=0){if(!this.context||this.context.state!=='running')return;const now=this.context.currentTime;if(['chainsaw','cut','flesh'].includes(name)&&now-(this.lastPlay.get(name)??-1)<(name==='chainsaw'?.24:.14))return;if(this.voices.size>=32)return;this.lastPlay.set(name,now);if(name==='bat-contact'&&this.buffers.has('blunt')&&this.voices.size<30)this.play('blunt',volume*.32,rate,pan);const buffer=this.buffers.get(name);if(buffer){const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;source.playbackRate.value=rate;gain.gain.value=volume;const stereo=this.context.createStereoPanner();stereo.pan.value=clamp(pan,-1,1);source.connect(gain);gain.connect(stereo);stereo.connect(this.gain);this.voices.add(source);source.onended=()=>{this.voices.delete(source);source.disconnect();gain.disconnect();stereo.disconnect();};source.start();return;}
    const ctx=this.context,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=name==='shot'?'sawtooth':'sine';osc.frequency.setValueAtTime(name==='shot'?150:440,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(name==='shot'?32:660,ctx.currentTime+.12);gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.16);osc.connect(gain);gain.connect(this.gain);this.voices.add(osc);osc.onended=()=>{this.voices.delete(osc);osc.disconnect();gain.disconnect();};osc.start();osc.stop(ctx.currentTime+.18);
  }
}
