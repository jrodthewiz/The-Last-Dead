import {createChasePose} from './island/chase-pose.js';
import * as T from './vendor/three.module.js';

const TAU=2*Math.PI;
const rad=T.MathUtils.degToRad;
const front=new T.Vector3(0,0,1);

// Authored v07 chase, 0.8s per cycle. Measured sole clearance at the
// right/left loading phases is 12–40 mm. Leave the flight intervals intact.
function settle(phase){
  return .025+.012*Math.cos(TAU*(phase-.23))+.004*Math.cos(2*TAU*phase);
}
function softFootprints(scene,actor){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'#000');
  fade.addColorStop(.32,'rgba(0,0,0,.65)');
  fade.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=fade;
  ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);
  const plane=new T.PlaneGeometry(1,1);
  const feet=['Left','Right'].map(side=>{
    const toe=actor.getObjectByName(side+'ToeBase');
    const ankle=actor.getObjectByName(side+'Foot');
    const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({
      map,depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,
    }));
    shadow.rotation.order='YXZ';
    shadow.rotation.x=-Math.PI/2;
    shadow.rotation.y=actor.rotation.y;
    scene.add(shadow);
    return {toe,ankle,shadow};
  });
  const v=new T.Vector3();
  return enabled=>{
    for(const {toe,ankle,shadow} of feet){
      shadow.visible=enabled&&actor.visible;
      if(!shadow.visible) continue;
      toe.getWorldPosition(shadow.position);
      ankle.getWorldPosition(v);
      const height=Math.max(0,Math.min(shadow.position.y-.095,v.y-.17));
      shadow.position.lerp(v,.35);
      shadow.position.y=.053;
      shadow.rotation.y=actor.rotation.y;
      shadow.scale.set(.37+height,.63+height,1);
      shadow.material.opacity=.87*Math.exp(-height*8);
    }
  };
}

export function chaseMotion(actor,scene,clip,footprint=softFootprints(scene,actor)){
  const mixer=new T.AnimationMixer(actor);
  mixer.clipAction(clip).play();
  const end=actor.position.clone();
  const travel=front.clone().applyQuaternion(actor.quaternion);
  const {joints,shape}=createChasePose(actor);
  const [neck,spine]=joints;
  const base=joints.map(j=>j.quaternion.clone());
  const sole=new T.Vector3(),impact=new T.Vector3();
  const skin=actor.getObjectByName('Ash_Witness_Articulated_Exterior_And_Oral_Anatomy');
  // Extremal heel and toe vertices measured on Ash Witness v07.
  const probes=[3682,3182,3384,33993,33975,35638,34933,3180,2753,2747];
  function plant(sampled,remaining){
    const leftContact=sampled>=.35&&sampled<.84;
    const age=(sampled-(leftContact?.35:.84)+1)%1;
    const lateral=leftContact?.106:-.116;
    const toeAtStrike=leftContact?.221:.267;
    const toe=leftContact?'LeftToeBase':'RightToeBase';
    const lock=1-T.MathUtils.smoothstep(age,leftContact?.115:.09,.159);
    if(remaining>0&&lock>0){
      const pos=actor.worldToLocal(actor.getObjectByName(toe).getWorldPosition(sole));
      const correction=toeAtStrike-pos.z-3.82*age/actor.scale.z;
      actor.position.addScaledVector(travel,correction*actor.scale.z*lock);
    }
    actor.updateMatrixWorld(true);
    let clearance=Infinity;
    for(const index of probes){
      skin.getVertexPosition(index,sole).applyMatrix4(skin.matrixWorld);
      clearance=Math.min(clearance,sole.y-.05);
    }
    // Ease into the road only within the contact band. Keep flight intact.
    const fit=1-T.MathUtils.smoothstep(clearance,.012,.045);
    actor.position.y+=(.001-clearance)*fit;
    const offset=remaining>0?3.82*age:0;
    impact.set(lateral*actor.scale.x,0,toeAtStrike*actor.scale.z-offset)
      .applyQuaternion(actor.quaternion).add(actor.position);
    return impact.set(impact.x,impact.z,age/.42);
  }
  return function pose(p,phase,cyclesRemaining){
    const t=phase*TAU;
    const wave=Math.sin(t);
    const sampled=phase+p.lurch*wave/TAU;
    // PropertyMixer can skip identical keys when paused. Restore the exact
    // sampled pose first so additive offsets never accumulate while scrubbing.
    joints.forEach((j,i)=>j.quaternion.copy(base[i]));
    mixer.setTime(sampled*clip.duration);
    joints.forEach((j,i)=>base[i].copy(j.quaternion));
    actor.position.copy(end);
    if(cyclesRemaining>0)actor.position.addScaledVector(travel,-3.82*(cyclesRemaining+phase-sampled));
    if(!p.swing){
      neck.rotateZ(rad(p.tilt*(.8+.2*wave)));
      spine.rotateX(rad(p.pitch*(.8-.2*wave)));
      footprint(false);
      return;
    }
    actor.position.y-=settle(sampled);
    shape(p,sampled);
    const contact=p.finalist?plant(sampled,cyclesRemaining):null;
    footprint(true);
    return contact;
  };
}
