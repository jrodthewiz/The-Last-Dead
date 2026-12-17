import {MathUtils,Euler,Vector3} from '../vendor/three.module.js';
import {createLookSway} from './look-sway.js';
const FIREARM_CLEARANCE={carbine:1.55,carrion:1.55,mourning:1.8,breach:1.5,reliquary:1.55,arc:1.35,ossuary:1.1};
// One contact per turn. Compression leads a slower recovery while shoulders
// alternate with a small phase lag. Pure distance phase keeps pauses exact.
export function gaitLift(phase){
  return -.78*Math.cos(phase-.42)-.22*Math.cos(phase*2-.84);
}
export function shoulderSwing(phase){
  return .88*Math.sin(phase*.5-.24)+.12*Math.sin(phase*1.5-.72);
}
// Presentation only. Never writes aim, movement, collision or damage state.
export function createFirstPersonMotion(){let sprint=0,wall=0,lastFeet=null,stepOffset=0,wasGrounded=false;const stride={phase:0,weight:0,lateral:0,forward:0},sway=createLookSway(),pivot=new Vector3(),turnedPivot=new Vector3(),clearanceTurn=new Euler();return {stride,get obstructed(){return wall>.12;},
 advance({distance=0,speed=0,onGround=false,swimming=false,sprinting=false,forwardSpeed=0,strafeSpeed=0},dt){
  // One full gait has two contacts. Retain fractional travel across changes of pace.
  const turn=Math.PI*2, previous=stride.phase;
  if(onGround){
    const phase=previous+distance*turn/(sprinting?2.6:2.1);
    const boundary=Math.round(phase/turn)*turn;
    stride.phase=(Math.abs(phase-boundary)<1e-10?boundary:phase)%(turn*2);
  }
  const contact=(previous<turn)!==(stride.phase<turn);
  if(swimming)onGround=false;
  stride.weight=MathUtils.damp(stride.weight,onGround?MathUtils.clamp(speed/5.2,0,1):0,16,dt);
  stride.lateral=MathUtils.damp(stride.lateral,onGround?MathUtils.clamp(strafeSpeed/7,-1,1):0,13,dt);
  stride.forward=MathUtils.damp(stride.forward,onGround?MathUtils.clamp(forwardSpeed/7,-1,1):0,13,dt);
  return contact?(stride.phase<turn?1:-1):0;
 },
 eyeHeight(feet,grounded,dt,ceiling=Infinity){
  const rise=lastFeet===null?0:feet-lastFeet;
  if(grounded&&wasGrounded&&Math.abs(rise)<.45)stepOffset=MathUtils.clamp(stepOffset-rise,-.28,.45);
  if(!grounded||!wasGrounded||Math.abs(rise)>.45)stepOffset=0;
  stepOffset=MathUtils.damp(stepOffset,0,stepOffset>0?12:14,dt);lastFeet=feet;wasGrounded=grounded;
  const eye=Math.min(feet+1.7+stepOffset,ceiling);stepOffset=eye-feet-1.7;return eye;
 },update(rifle,arsenal,{dt,yaw,pitch,sprinting,landing,aim,reload,wallDistance,motion,weapon='carbine'}){
 const offset=sway.update(yaw,pitch,dt,motion,arsenal.visible);
 // Late shoulder follow-through. Fade to zero during precision poses
 // and hand-authored actions, and never move the camera or aim ray.
 const carry=motion && reload<=0 ? stride.weight*(1-aim)*(1-wall) : 0;
 const settle=carry*(.005+.006*sprint)*Math.sin(stride.phase-.86);
 const lean=carry*(.006+.011*sprint)*shoulderSwing(stride.phase-.58);
 const clearance=FIREARM_CLEARANCE[weapon];
 sprint=MathUtils.damp(sprint,sprinting&&aim<.1&&reload<=0?1:0,9,dt);wall=MathUtils.damp(wall,MathUtils.clamp(((clearance||.9)-wallDistance)/(clearance?Math.max(.25,clearance-.75):.65),0,1),14,dt);
 arsenal.position.set(0,0,0);arsenal.rotation.set(0,0,0);
 // Turn around the receiver, then draw it back into a low brace. Rotating
 // around the camera swings the whole rig offscreen and exposes sleeve ends.
 if(clearance){const held=arsenal.children.find(g=>g.visible);if(held){pivot.copy(held.position);clearanceTurn.set(-wall*.65,-wall*.95,-wall*.12);turnedPivot.copy(pivot).applyEuler(clearanceTurn);arsenal.position.copy(pivot).sub(turnedPivot);}}
 for(const root of [rifle,arsenal]){root.position.y-=wall*(clearance?-.02:.13)+(motion?sprint*.055+landing*.045:0);root.position.z+=wall*(clearance?(root===rifle?.12:.50):.13);root.rotation.x+=wall*(clearance?-.65:.22)+(motion?sprint*.12:0);root.rotation.y-=clearance?wall*.95:0;root.rotation.z+=(clearance?-wall*.12:0)+(motion?sprint*.035:0);if(motion){root.position.z+=settle;root.rotation.x+=settle*.54;root.rotation.y+=lean;root.rotation.z+=lean*.72;root.position.x-=stride.lateral*.018*stride.weight*(1-aim*.65);root.rotation.z-=stride.lateral*.025*stride.weight;}}
 // Ease the hands to the side of the jacket when inspecting the ground.
 const down=MathUtils.smoothstep(-pitch,.84,1.48)*(1-aim);
 rifle.position.x+=.104*down;
 arsenal.position.x+=.097*down;
 arsenal.position.x+=offset.x*(1-aim*.9);arsenal.position.y+=offset.y*(1-aim*.9);
 },reset(keepPhase=false){if(!keepPhase)stride.phase=0;sprint=wall=stepOffset=stride.weight=stride.lateral=stride.forward=0;lastFeet=null;wasGrounded=false;sway.reset();}};}
