import {MathUtils,Vector3} from '../vendor/three.module.js';

const ease=(t,a,b)=>MathUtils.smoothstep(t,a,b);
const up=new Vector3(0,1,0);
const magazineGrip=new Vector3(-.041,-.092,-.072);
const home=new Vector3(-.037,-.012,-.29);
const firingHand=new Vector3(.028,-.06,.10);
const boltGrip=new Vector3(.115,.052,-.040);

// The magazine, wrists and handle sample the same clock. Replaying any
// phase, including a cancellation, needs no time step or previous pose.
export function createCarbineAction({support,trigger,magazine,bolt,foreGlove,firingGlove}){
  const seat=new Vector3(),knob=new Vector3();
  return function pose(p,shotTravel=0){
    const take=ease(p,.018,.17),release=ease(p,.678,.858);
    const carrying=take-release;
    const lower=ease(p,.193,.385)-ease(p,.458,.651);
    const pocket=ease(p,.262,.407)-ease(p,.434,.586);
    const tap=ease(p,.63,.65)-ease(p,.65,.678);
    const out=ease(p,.715,.797),back=ease(p,.891,.993);
    const charging=out-back;
    const pull=ease(p,.804,.848)-ease(p,.859,.892);
    magazine.position.set(-.088*pocket,-.178*lower-.188*pocket+.004*tap,.099*pocket);
    magazine.rotation.set(.065*lower+.25*pocket,-.39*pocket,-.22*pocket);
    seat.copy(magazineGrip).applyQuaternion(magazine.quaternion).add(magazine.position);
    support.position.copy(home).lerp(seat,carrying);
    // Approach the housing from outside. A lower return arc clears the sling.
    const reachArc=4*take*(1-take),returnArc=4*release*(1-release);
    support.position.x-=.051*reachArc+.079*returnArc;
    support.position.y-=.038*reachArc+.059*returnArc;
    support.rotation.set(magazine.rotation.x+.13*returnArc,
      magazine.rotation.y-.29*reachArc-.19*returnArc,-1.10+.65*carrying+magazine.rotation.z);

    bolt.position.z=p<0?shotTravel:.065*pull;
    knob.copy(boltGrip);knob.z+=bolt.position.z;
    trigger.position.copy(firingHand).lerp(knob,charging);
    const open=4*out*(1-out)+4*back*(1-back);
    foreGlove?.open(reachArc+returnArc,release>0?release:take);
    firingGlove?.open(open,back>0?back:out,p<0?MathUtils.clamp(shotTravel/.04,0,1):0);
    trigger.position.x+=.055*open;
    trigger.rotation.set(-.45+.28*charging,-.39*charging,.27-.71*charging);
  };
}

// A little forearm rotation precedes a grip transfer. The returning
// sleeve settles after the hand has stopped. Translations displace only
// the elbow pole, never the wrist anchors or the sight line.
export function createForearmResponse(){
  const motion={left:0,right:0,turnLeft:0,turnRight:0};
  return function sample(p,tilt,phase,weight,aim,shotAge,enabled){
    const catchGrip=ease(p,.002,.155)-ease(p,.686,.911);
    const charge=ease(p,.676,.782)-ease(p,.878,.997);
    const lower=ease(p,.202,.381)-ease(p,.478,.652);
    const seat=ease(p,.573,.655)-ease(p,.655,.742);
    const open=ease(p,.048,.122)-ease(p,.122,.219);
    const swing=enabled?Math.sin(.5*phase-.79)*weight*(1-aim)*(1-tilt):0;
    const recoil=enabled&&p<0?ease(shotAge,.005,.076)-ease(shotAge,.076,.217):0;
    const recover=enabled&&p<0?ease(shotAge,.069,.132)-ease(shotAge,.132,.286):0;
    motion.left=.039*tilt+.044*open+.033*lower-.017*seat+.021*swing+.016*recoil;
    motion.right=.012*tilt+.061*charge-.016*swing-.018*recover;
    motion.turnLeft=-.38*catchGrip-.27*open-.21*lower+.13*seat+.078*swing-.125*recoil+.07*recover;
    motion.turnRight=.44*charge+.085*tilt-.079*swing+.105*recoil-.056*recover;
    return motion;
  };
}

// The elbow follows an arc around the wrist. Solve in gun space before
// presentation offsets so recoil, wall clearance and ADS move both contacts.
export function createSleevePose(arm,hand,side){
  const pole=side<0?new Vector3(-.27,-.27,.21):new Vector3(.25,-.32,.36);
  const wrist=new Vector3(),palm=new Vector3(),axis=new Vector3(),join=new Vector3();
  const bind=new Vector3();
  hand.updateMatrix();
  bind.set(0,-.014,.058).applyMatrix4(hand.matrix);
  const length=bind.distanceTo(pole);
  arm.sleeve.scale.y=length-.025;
  arm.cuff.position.y=length*.5-.017;
  return function pose(follow=0,twist=0){
    hand.updateMatrix();
    palm.set(0,-.012,.030).applyMatrix4(hand.matrix);
    wrist.set(0,-.014,.058).applyMatrix4(hand.matrix);
    axis.copy(wrist).sub(pole);
    axis.y-=(wrist.y-bind.y)*.58;
    axis.x-=(wrist.x-bind.x)*.48+side*follow;
    axis.z-=(wrist.z-bind.z)*.62;
    axis.normalize();
    arm.g.position.copy(wrist).addScaledVector(axis,-length*.5);
    arm.g.quaternion.setFromUnitVectors(up,axis);
    arm.g.rotateY(twist);
    join.copy(wrist).addScaledVector(axis,-.018);
    arm.wrist.position.copy(join).lerp(palm,.5);
    axis.copy(palm).sub(join);
    arm.wrist.scale.set(1,Math.max(.65,axis.length()/.066),.9);
    arm.wrist.quaternion.setFromUnitVectors(up,axis.normalize());
  };
}
