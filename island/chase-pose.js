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
    const heavy=p.style==='dockworker',fast=p.style==='runner';
    if(p.event){
      const seconds=sampled*p.duration;
      const peak=(start,top,end)=>T.MathUtils.smoothstep(seconds,start,top)*
        (1-T.MathUtils.smoothstep(seconds,top,end));
      const side=heavy?-1:1;
      if(p.event==='hit'){
        // The shoulder takes the impulse, the head follows and the wrists
        // continue moving as the torso recovers. Leave the planted feet alone.
        const jolt=peak(0,heavy?.086:.053,.20);
        const whip=peak(.021,fast?.078:.107,.247);
        const trail=peak(.05,.15,.32);
        const recoil=peak(.12,.23,.398);
        rotate(spine,right,(heavy?-7:-12)*jolt+6*recoil);
        rotate(spine,up,side*((fast?15:10)*jolt-6*recoil));
        rotate(neck,front,side*(10*whip-5*recoil));
        rotate(head,right,-14*whip+9*recoil);
        rotate(head,up,side*(-9*whip+6*trail));
        rotate(left,front,side*(11*trail-4*whip));
        rotate(rightArm,right,heavy?12*trail:-15*trail);
        rotate(leftElbow,right,-19*whip+10*trail);
        rotate(leftHand,front,17*trail);
        rotate(rightHand,right,14*trail-12*recoil);
        // Pull the loose elbow down before the torso rebounds. The source
        // clip throws an open palm over the head on the first impact.
        const brace=peak(.015,.108,.359);
        guide(rightArm,rightElbow,-.65,-.72,heavy?-.38:.04,.74*brace);
        guide(rightElbow,rightHand,.13,fast?.40:.18,.94,.67*brace);
        guide(leftElbow,leftHand,-.25,-.41,.81,.45*trail);
      }else{
        // Preload and release on either side of the authored contact key.
        // No offsets at contact, even if the simulation steps over the peak.
        const brace=peak(0,p.contact*(fast?.33:.42),p.contact);
        const catchUp=peak(p.contact,p.contact+.092,p.contact+.32);
        const tail=peak(p.contact+.025,p.contact+.165,p.contact+.44);
        rotate(spine,right,(heavy?9:6)*brace+(heavy?7:4)*catchUp);
        rotate(spine,up,side*(12*brace-8*catchUp));
        rotate(spine,front,side*(-6*brace+4*catchUp));
        rotate(neck,right,-7*brace-3*catchUp);
        rotate(head,up,-side*(10*brace-6*tail));
        rotate(head,front,side*(7*brace-6*tail));
        rotate(left,front,(fast?16:9)*brace-7*catchUp);
        rotate(rightArm,front,-(heavy?17:9)*brace+4*catchUp);
        rotate(leftElbow,right,-18*brace+9*catchUp);
        rotate(rightElbow,right,-9*brace-12*tail);
        rotate(leftHand,right,-14*brace+15*tail);
        rotate(rightHand,front,side*(17*brace-13*tail));
      }
      return;
    }
    if(p.shuffle){
      // Contact samples on the source stride put the left toe forward at
      // phase zero and the right at one half. The imported arm channels
      // moved *with* the adjacent leg. Keep their twist but oppose that leg.
      const drive=Math.cos(step-.31);
      const delayed=Math.cos(step-(heavy?.93:fast?.44:.68));
      const drop=Math.pow(.5+.5*Math.cos(step-.65),5);
      const brace=Math.pow(.5+.5*Math.cos(step-3.78),4);
      const tilt=heavy?-1:1;
      const stoop=(heavy?16:fast?21:13)+(heavy?6:4)*drop-2.8*brace;
      rotate(spine,right,stoop);
      rotate(spine,up,(heavy?10:7)*drive);
      rotate(spine,front,tilt*(heavy?6:4)+4.5*Math.sin(step-.44));
      rotate(neck,right,-stoop*.62-2*delayed);
      rotate(neck,front,-tilt*6-2.7*Math.sin(step-1.02));
      rotate(head,up,-6*delayed+tilt*4.8*(brace-drop));
      rotate(head,right,2+4.1*Math.cos(2*step-1.68));
      // Let one arm hang low while the leading hand half reaches. The
      // dockworker carries the loaded shoulder lower than the runner.
      const span=heavy?.48:fast?.70:.60;
      guide(left,leftElbow,.28,-.94,.20-drive*span,.86);
      guide(rightArm,rightElbow,-.30,-.96,.08+drive*span,.86);
      guide(leftElbow,leftHand,.08,fast?-.33:-.61,.64-delayed*.62,.78);
      guide(rightElbow,rightHand,-.06,heavy?-.87:-.69,.35+delayed*.74,.82);
      rotate(leftHand,right,13+18*Math.sin(step-1.28)+7*brace);
      rotate(leftHand,front,tilt*(14*drop-8*brace));
      rotate(rightHand,right,8-21*Math.sin(step-1.43));
      rotate(rightHand,up,tilt*(11*brace-6*drop));
      return;
    }
    if(p.watch){
      // A glance leads the chest. Hands trail the shoulders on the exhale.
      const breath=Math.sin(step),turn=Math.pow(.5+.5*Math.cos(step-2.1),4);
      const settle=Math.pow(.5+.5*Math.cos(step-2.78),3),side=heavy?-1:1;
      rotate(spine,right,(heavy?9:fast?12:5)-4.2*breath+3*settle);
      rotate(spine,up,side*(6*settle-3));
      rotate(spine,front,side*(3+3.8*Math.sin(step-.65)));
      rotate(neck,right,(fast?-9:-4)+2*Math.sin(step-.46));
      rotate(head,up,side*((fast?19:13)*turn-5-4*settle));
      rotate(head,front,side*(3*Math.sin(step-.8)-4*turn));
      rotate(left,right,(fast?-19:-6)+4*Math.sin(step-.54));
      rotate(rightArm,right,(heavy?-16:-7)-4*Math.sin(step-.42));
      rotate(leftElbow,right,(fast?-23:-12)+5*Math.sin(step-.92));
      rotate(rightElbow,right,(heavy?-20:-8)-4*Math.sin(step-.53));
      if(heavy){
        // Let the wet coat hang clear of the hips throughout the glance.
        // The imported left arm otherwise swings into the trouser pocket.
        rotate(left,front,17);
        rotate(leftElbow,right,-14);
        rotate(rightArm,front,-5);
      }
      rotate(leftHand,front,6*Math.sin(step-1.3));
      rotate(rightHand,right,5*Math.sin(step-.94));
      return;
    }
    const lag=Math.sin(step-(heavy?1.03:fast?.48:.74));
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
      const lead=fast?4.22:heavy?4.68:4.55;
      const reach=Math.pow(.5+.5*Math.cos(step-lead),3);
      // Weight travels from the loaded shoulder into the spine. Counter-rotate
      // the neck so the gaze settles before the hands finish swinging.
      const settle=Math.sin(2*step-1.32);
      const bank=(heavy?5.2:fast?2.6:3.6)*lag;
      rotate(spine,front,bank);
      rotate(spine,right,settle*(heavy?3.6:2.25));
      rotate(neck,front,-bank*.69);
      rotate(head,right,-1.65*settle);
      rotate(rightElbow,right,(heavy?12:fast?-22:-7)*(.5+.5*sway));
      rotate(rightHand,front,(fast?9:16)*Math.sin(step-1.48));
      rotate(left,front,fast?-6:heavy?7:3);
      // Shoulder loads first, then the wrist and head catch up.
      const follow=Math.pow(.5+.5*Math.cos(step-lead-(heavy?.61:fast?.26:.39)),3);
      rotate(spine,up,-3.4*reach+2.6*follow);
      rotate(leftElbow,right,6*(reach-follow));
      rotate(leftHand,right,8*follow-3*reach);
      rotate(head,up,7*lag-6*flinch+3*follow);
      rotate(head,right,-4*reach);
      rotate(leftHand,front,13*lag);
      rotate(rightHand,right,-10+9*sway);
      rotate(left,right,-17*reach);
      // Let the trailing elbow clear the rib cage as the other hand reaches.
      const recovery=.5+.5*Math.cos(step-2.54);
      rotate(rightArm,front,-(heavy?6:10)*recovery);
      rotate(rightArm,right,7*reach-(fast?12:8)*recovery);
      rotate(leftElbow,right,9*recovery-6*reach);
      // Unequal impulses at contact, then a brief release through the wrist.
      // The runner gathers both elbows in, the worker drags one shoulder.
      const pulse=(offset,width)=>Math.pow(.5+.5*Math.cos(step-offset),width);
      const catchStep=pulse(2.94,7),release=pulse(3.68,5);
      const drop=heavy?1.35:fast?.65:1;
      rotate(spine,right,drop*(5*catchStep-3*release));
      rotate(spine,up,(fast?8:5)*(recovery-reach));
      rotate(neck,right,-drop*3.8*pulse(3.2,6));
      rotate(head,up,4*(reach-recovery)-3*release);
      rotate(rightArm,front,(fast?9:5)*reach-3*release);
      rotate(left,front,(fast?-9:3)*recovery-6*reach);
      rotate(rightElbow,right,(fast?-17:heavy?9:-11)*recovery);
      rotate(leftElbow,right,-12*follow+5*catchStep);
      rotate(leftHand,up,drop*14*pulse(5.27,4));
      rotate(rightHand,right,drop*15*(release-catchStep));
    }
  }
  return {shape,joints};
}

// Sample the approved upper body once per template. Existing mixers own
// crossfades, travel-based phase, root transforms and all lower-body tracks.
export function bakeBrokenRush(asset,clipName,weight=1,style='witness'){
  const pose=style==='runner'?{...brokenRush,style,pitch:29,tilt:3,swing:20}:
    style==='dockworker'?{...brokenRush,style,pitch:27,tilt:-10,swing:13}:brokenRush;
  return bakeUpperBody(asset,clipName,weight,pose);
}

export function bakeShuffle(asset,style){
  return bakeUpperBody(asset,'AshWitness_Shuffle',1,{style,shuffle:true});
}

export function bakeWatchIdle(asset,style){
  const idle=T.AnimationClip.findByName(asset.animations,'AshWitness_Idle');
  if(!idle)return asset;
  // The imported "idle" contains a full walking stride. Start from a
  // double-support pose for this rig and keep the mixer off the moving legs.
  const stance={witness:.29,dockworker:.34,runner:.40}[style]??.29;
  const tracks=idle.tracks.map(track=>{
    const value=track.createInterpolant().evaluate(stance);
    return new track.constructor(track.name,[0],value);
  });
  const still=new T.AnimationClip(idle.name,idle.duration,tracks,idle.blendMode);
  still.userData=idle.userData;
  return bakeUpperBody({...asset,animations:asset.animations.map(c=>c===idle?still:c)},idle.name,1,{style,watch:true});
}

export function bakeEnemyReactions(asset,style){
  for(const [event,name] of [['hit','AshWitness_HitRecoil'],['attack','AshWitness_AttackLunge']]){
    const source=T.AnimationClip.findByName(asset.animations,name);
    if(!source)continue;
    const contact=source.userData?.contactSeconds;
    if(event==='attack'&&!(contact>0&&contact<source.duration))continue;
    asset=bakeUpperBody(asset,name,1,{style,event,contact,duration:source.duration});
  }
  return asset;
}

function bakeUpperBody(asset,clipName,weight,pose){
  const source=T.AnimationClip.findByName(asset.animations,clipName);
  if(!source)return asset;
  const probe=clone(asset.scene);
  const {shape,joints}=createChasePose(probe);
  if(joints.some(j=>!j))return asset;
  const mixer=new T.AnimationMixer(probe);
  const action=mixer.clipAction(source);
  if(pose.event){action.clampWhenFinished=true;action.setLoop(T.LoopOnce,1);}
  action.play();
  const base=joints.map(j=>j.quaternion.clone());
  const count=48,times=new Float32Array(count+1);
  const samples=joints.map(()=>new Float32Array((count+1)*4));
  const contactIndex=pose.contact?Math.round(count*pose.contact/source.duration):-1;
  for(let i=0;i<(pose.event?count+1:count);i++){
    times[i]=i===contactIndex?pose.contact:i/count*source.duration;
    const phase=times[i]/source.duration;
    joints.forEach((j,k)=>j.quaternion.copy(base[k]));
    mixer.setTime(times[i]);
    joints.forEach((j,k)=>base[k].copy(j.quaternion));
    shape(pose,phase);
    joints.forEach((j,k)=>j.quaternion.slerp(base[k],1-weight).toArray(samples[k],i*4));
  }
  times[count]=source.duration;
  const tracks=joints.map((joint,k)=>{
    if(!pose.event)samples[k].copyWithin(count*4,0,4);
    return new T.QuaternionKeyframeTrack(joint.name+'.quaternion',times,samples[k]);
  });
  const changed=new Set(tracks.map(t=>t.name));
  const clip=new T.AnimationClip(source.name,source.duration,
    [...source.tracks.filter(t=>!changed.has(t.name)),...tracks],source.blendMode);
  clip.userData={...source.userData,...(pose.event?{reaction:pose.style}:pose.watch?{watch:pose.style}:pose.shuffle?{shuffle:pose.style}:{brokenRush:weight})};
  mixer.stopAllAction();
  mixer.uncacheRoot(probe);
  return {...asset,animations:asset.animations.map(c=>c===source?clip:c)};
}
