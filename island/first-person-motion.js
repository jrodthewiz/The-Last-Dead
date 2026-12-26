import {MathUtils,Euler,Vector3} from '../vendor/three.module.js';
import {createLookSway} from './look-sway.js';
import {createShoulderCarry} from './shoulder-carry.js';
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
export function createFirstPersonMotion(){let sprint=0,wall=0,lastFeet=null,stepOffset=0,wasGrounded=false,freedom=1;const shoulder=createShoulderCarry();const stride={phase:0,weight:0,lateral:0,forward:0},sway=createLookSway(),pivot=new Vector3(),turnedPivot=new Vector3(),clearanceTurn=new Euler();return {stride,get obstructed(){return wall>.12;},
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
 const clearance=FIREARM_CLEARANCE[weapon];
 sprint=MathUtils.damp(sprint,sprinting&&aim<.1&&reload<=0?1:0,9,dt);wall=MathUtils.damp(wall,MathUtils.clamp(((clearance||.9)-wallDistance)/(clearance?Math.max(.25,clearance-.75):.65),0,1),14,dt);
 const active=motion&&clearance&&(rifle.visible||arsenal.visible);
 if(!active)shoulder.reset();
 freedom=MathUtils.damp(freedom,reload>0?0:1,19,dt);
 const free=active?(1-aim)*(1-wall)*freedom:0;
 const pose=active?shoulder.sample(stride,dt,sprint,landing,aim,free):null;
 arsenal.position.set(0,0,0);arsenal.rotation.set(0,0,0);
 const pitchOffset=wall*(clearance?-.65:.22)+(pose?pose.pitch:motion?sprint*.12:0);
 const yawOffset=(clearance?-wall*.95:0)+(pose?.yaw??0);
 const rollOffset=(clearance?-wall*.12:0)+(pose?pose.roll:motion?sprint*.035:0);
 // Only the arsenal puts its origin at the camera. Apply the entire
 // turn about the receiver so the sleeve ends never orbit into view.
 if(clearance&&arsenal.visible){
   const held=arsenal.children.find(g=>g.visible);
   if(held){
     pivot.copy(held.position);
     clearanceTurn.set(pitchOffset,yawOffset,rollOffset);
     turnedPivot.copy(pivot).applyEuler(clearanceTurn);
     arsenal.position.copy(pivot).sub(turnedPivot);
   }
 }
 for(const root of [rifle,arsenal]){
   root.position.y-=wall*(clearance?-.02:.13);
   root.position.z+=wall*(clearance?(root===rifle?.12:.50):.13);
   root.rotation.x+=pitchOffset;root.rotation.y+=yawOffset;root.rotation.z+=rollOffset;
   if(pose){
     root.position.x+=pose.x;root.position.y+=pose.y;root.position.z+=pose.z;
   }else if(motion&&!clearance){
     root.position.y-=sprint*.055+landing*.045;
     root.position.x-=stride.lateral*.018*stride.weight*(1-aim*.65);
     root.rotation.z-=stride.lateral*.025*stride.weight;
   }
 }
 // Ease the hands to the side of the jacket when inspecting the ground.
 const down=MathUtils.smoothstep(-pitch,.84,1.48)*(1-aim);
 rifle.position.x+=.104*down;
 arsenal.position.x+=.097*down;
 arsenal.position.x+=offset.x*(1-aim*.9);arsenal.position.y+=offset.y*(1-aim*.9);
 },reset(keepPhase=false){if(!keepPhase)stride.phase=0;sprint=wall=stepOffset=stride.weight=stride.lateral=stride.forward=0;lastFeet=null;wasGrounded=false;freedom=1;shoulder.reset();sway.reset();}};}
