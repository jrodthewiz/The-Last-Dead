import * as T from '../vendor/three.module.js';
import {clone} from '../vendor/utils/SkeletonUtils.js';

const TAU=2*Math.PI;
const rad=T.MathUtils.degToRad;
const right=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),front=new T.Vector3(0,0,1);


export const brokenRush={name:'Broken Rush',motionName:'Broken Rush',tilt:7,swing:17,lurch:.155,pitch:23,finalist:true};
export function createChasePose(actor){
  const joints=['neck','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'].map(name=>actor.getObjectByName(name));
  const [neck,spine,head,left,rightArm,leftElbow,rightElbow,leftHand,rightHand]=joints;
  const axis=new T.Vector3(),q=new T.Quaternion();
  // Convert a body-space direction to each bone parent's frame. The rest
  // axes of the two shoulders are mirrored in the imported skeleton.
  function rotate(joint,direction,degrees){
    joint.parent.getWorldQuaternion(q).invert();
    axis.copy(direction).applyQuaternion(actor.quaternion).applyQuaternion(q);
    joint.quaternion.premultiply(q.setFromAxisAngle(axis,rad(degrees)));
  }
  // Constrain the upper and lower segments independently, preserving the
  // captured twist and a portion of the original swing. No changes to length.
  const direction=new T.Vector3(),target=new T.Vector3(),turn=new T.Quaternion();
  const identity=new T.Quaternion();

  function guide(joint,child,x,y,z,weight){
    joint.parent.getWorldQuaternion(q).invert();
    direction.copy(child.position).normalize().applyQuaternion(joint.quaternion);
    target.set(x,y,z).normalize().applyQuaternion(actor.quaternion).applyQuaternion(q);
    turn.setFromUnitVectors(direction,target).slerp(identity,1-weight);
    joint.quaternion.premultiply(turn);
  }
  function shape(p,sampled){
    const step=sampled*TAU;
    const lag=Math.sin(step-.74);
    const sway=Math.cos(step+.36);
    const limp=p.motionName==='Dragging Limp';
    const twitch=p.motionName==='Feral Twitch'||p.finalist;
    const load=Math.pow(.5+.5*Math.cos(step-2.62),4);
    const flinch=twitch?Math.pow(.5+.5*Math.cos(step-.94),13):0;
    if(limp)actor.position.y-=.004*load;
    rotate(spine,right,p.pitch*.62+2.1*Math.sin(2*step-.9)+(limp?5*load:0));
    rotate(spine,up,5*sway+flinch*5);
    rotate(spine,front,limp?5*load-2:3*lag);
    rotate(neck,right,-p.pitch*.42+3*Math.sin(2*step-1.6)-flinch*8);
    rotate(neck,front,p.tilt+lag*(twitch?2:5));
    rotate(head,up,-6*sway+flinch*15);
    rotate(head,front,-2*sway+flinch*7);
    // The left arm reaches as the right leg drives forward. A bent wrist
    // trails the elbow. The right arm hangs heavily in the limp variant.
    const drive=-Math.sin(step-.25)*p.swing/16;
    const drag=Math.sin(step-1.02);
    guide(left,leftElbow,.42,-.78,twitch?.45+drive:.08+drive,.72);
    guide(rightArm,rightElbow,-.39,-.88,limp?-.14-drive*.42:.16-drive,.73);
    guide(leftElbow,leftHand,-.09,-.42+.28*drive,twitch?1.1:.72-.22*drag,.8);
    guide(rightElbow,rightHand,.04,limp?-.95:-.54-.32*drive,limp?.18+.18*drag:.77+.21*drag,.79);
    if(p.finalist){
      const reach=Math.pow(.5+.5*Math.cos(step-4.55),3);
      rotate(head,up,7*lag-6*flinch);
      rotate(head,right,-4*reach);
      rotate(leftHand,front,13*lag);
      rotate(rightHand,right,-10+9*sway);
      rotate(left,right,-17*reach);
      rotate(rightArm,right,7*reach);
    }
  }
  return {shape,joints};
}

// Sample the approved upper body once per template. Existing mixers own
// crossfades, travel-based phase, root transforms and all lower-body tracks.
export function bakeBrokenRush(asset,clipName,weight=1){
  const source=T.AnimationClip.findByName(asset.animations,clipName);
  if(!source)return asset;
  const probe=clone(asset.scene);
  const {shape,joints}=createChasePose(probe);
  if(joints.some(j=>!j))return asset;
  const mixer=new T.AnimationMixer(probe);
  mixer.clipAction(source).play();
  const base=joints.map(j=>j.quaternion.clone());
  const count=48,times=new Float32Array(count+1);
  const samples=joints.map(()=>new Float32Array((count+1)*4));
  for(let i=0;i<count;i++){
    const phase=i/count;
    times[i]=phase*source.duration;
    joints.forEach((j,k)=>j.quaternion.copy(base[k]));
    mixer.setTime(times[i]);
    joints.forEach((j,k)=>base[k].copy(j.quaternion));
    shape(brokenRush,phase);
    joints.forEach((j,k)=>j.quaternion.slerp(base[k],1-weight).toArray(samples[k],i*4));
  }
  times[count]=source.duration;
  const tracks=joints.map((joint,k)=>{
    samples[k].copyWithin(count*4,0,4);
    return new T.QuaternionKeyframeTrack(joint.name+'.quaternion',times,samples[k]);
  });
  const changed=new Set(tracks.map(t=>t.name));
  const clip=new T.AnimationClip(source.name,source.duration,
    [...source.tracks.filter(t=>!changed.has(t.name)),...tracks],source.blendMode);
  clip.userData={...source.userData,brokenRush:weight};
  mixer.stopAllAction();
  mixer.uncacheRoot(probe);
  return {...asset,animations:asset.animations.map(c=>c===source?clip:c)};
}
