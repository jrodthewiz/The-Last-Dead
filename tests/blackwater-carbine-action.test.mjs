import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from '../vendor/three.module.js';
import {rescueGlove} from '../island/rescue-glove.js';
import {createCarbineAction,createSleevePose,createForearmResponse} from '../island/carbine-action.js';

const rig=()=>{
  const parts={support:new Group(),trigger:new Group(),magazine:new Group(),bolt:new Group()};
  const pose=createCarbineAction(parts);
  pose(-1);
  const arms=[parts.support,parts.trigger].map((hand,i)=>{
    const arm={g:new Group(),sleeve:new Group(),cuff:new Group(),wrist:new Group()};
    const set=createSleevePose(arm,hand,i?1:-1);
    return {hand,arm,set,length:arm.sleeve.scale.y+.025};
  });
  return {parts,pose,arms};
};
test('carbine hand contacts follow the tilted magazine and moving charging knob',()=>{
  const {parts:{support,trigger,magazine,bolt},pose}=rig();
  for(let i=0;i<=1000;i++){
    const p=i/1000;
    pose(p);
    if(p>=.17&&p<=.678){
      const anchor=new Vector3(-.041,-.092,-.072).applyQuaternion(magazine.quaternion).add(magazine.position);
      assert.ok(anchor.distanceTo(support.position)<1e-8,'magazine '+i);
    }
    if(p>=.797&&p<=.891){
      const knob=new Vector3(.115,.052,-.04).add(bolt.position);
      assert.ok(knob.distanceTo(trigger.position)<1e-8,'bolt '+i);
    }
    assert.ok(support.position.x<0&&trigger.position.x>0,'hands cross action '+i);
  }
});
test('carbine sleeve length and wrist seating survive rewind, repeat and interruption',()=>{
  const {arms,pose}=rig();
  for(const hz of [30,60,144]){
    const phases=Array.from({length:2*hz+1},(_,i)=>i/(2*hz));
    for(const p of [...phases,...phases.reverse(),.4,.4,.827,-1]){
      pose(p);
      for(const {arm,hand,set,length} of arms){
        set(.03*Math.sin(Math.PI*p)**2);
        const wrist=new Vector3(0,-.014,.058).applyMatrix4(hand.matrix);
        const top=new Vector3(0,length/2,0).applyQuaternion(arm.g.quaternion).add(arm.g.position);
        assert.ok(Math.abs(arm.sleeve.scale.y+.025-length)<1e-9);
        assert.ok(wrist.distanceTo(top)<1e-6,'wrist seat '+p);
      }
    }
    assert.ok(arms[0].hand.position.distanceTo(new Vector3(-.037,-.012,-.29))<1e-8);
    assert.ok(arms[1].hand.position.distanceTo(new Vector3(.028,-.06,.10))<1e-8);
  }
});

test('gloves release below the grip and return exactly on magazine and bolt contacts',()=>{
  const gun=new Group(),foreGlove=rescueGlove(gun,-1),firingGlove=rescueGlove(gun,1);
  const support=foreGlove.hand,trigger=firingGlove.hand;
  const pose=createCarbineAction({foreGlove,firingGlove,support,trigger,magazine:new Group(),bolt:new Group()});
  for(const [glove,p,contact,side] of [[foreGlove,.093,.32,1],[firingGlove,.756,.83,-1]]){
    pose(-1);
    const closed=glove.fingers.quaternion.clone();
    pose(p);
    const released=closed.invert().multiply(glove.fingers.quaternion);
    assert.ok(new Vector3(side,0,0).applyQuaternion(released).y<-.58);
    pose(contact);
    const hold=glove.fingers.quaternion.clone();
    pose(p);pose(contact);
    assert.ok(glove.fingers.quaternion.equals(hold));
    pose(-1);
    assert.ok(glove.fingers.quaternion.equals(hold));
  }
});

test('thumb and index articulate from fixed knuckles and recover on interruption',()=>{
 for(const side of [-1,1]){
  const glove=rescueGlove(new Group(),side);
  const {index,opposition,fingers}=glove;
  const bind=index.quaternion.clone(),anchor=index.position.clone(),web=opposition.position.clone();
  glove.open(.8,.2);
  const early=index.quaternion.angleTo(bind);
  assert.ok(early>.29&&opposition.quaternion.angleTo(bind)>.25);
  assert.ok(opposition.quaternion.angleTo(fingers.quaternion)>.44);
  glove.open(.8,.8);
  assert.ok(index.quaternion.angleTo(bind)<early);
  assert.ok(anchor.equals(index.position)&&web.equals(opposition.position));
  glove.open(0,1);
  assert.ok(index.quaternion.equals(bind)&&opposition.quaternion.equals(bind));
  glove.open(0,0,1);
  assert.equal(index.quaternion.equals(bind),side<0);
 }
});

test('forearm rotation follows the grip transfer without moving wrist seats or aim',()=>{
 const sample=createForearmResponse();
 const {pose,arms}=rig();
 for(let i=0;i<=480;i++){
  const p=i/480;
  const r=sample(p,Math.sin(p*Math.PI),i*.08,.83,0,5,true);
  pose(p);
  for(const [j,{arm,hand,set,length}] of arms.entries()){
   set(j?r.right:r.left,j?r.turnRight:r.turnLeft);
   const wrist=new Vector3(0,-.014,.058).applyMatrix4(hand.matrix);
   const top=new Vector3(0,length/2,0).applyQuaternion(arm.g.quaternion).add(arm.g.position);
   assert.ok(wrist.distanceTo(top)<1e-6);
   assert.ok(Math.abs(j?r.turnRight:r.turnLeft)<.95);
  }
 }
 assert.ok(sample(.38,1,0,1,0,5,true).turnLeft<-.50);
 assert.ok(sample(.83,1,0,1,0,5,true).turnRight>.4);
 assert.ok(sample(-1,0,0,1,1,.075,true).turnLeft<-.10);
 for(const x of [sample(-1,0,.6,1,1,5,true),sample(-1,0,1,1,0,.07,false)]){
  assert.ok(Object.values(x).every(v=>v===0));
 }
});
