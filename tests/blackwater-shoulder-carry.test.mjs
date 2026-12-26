import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from '../vendor/three.module.js';
import {shoulderSpring} from '../island/shoulder-carry.js';
import {createFirstPersonMotion} from '../island/first-person-motion.js';

test('shoulder damping uses elapsed seconds and freezes on a repeated draw',()=>{
  for(const hz of [30,60,90,120,144]){
    const spring=shoulderSpring(14);
    let state=0;
    for(let i=0;i<hz/3;i++)state=spring.sample(.9,1/hz);
    assert.ok(Math.abs(state-.9*(1-(1+14/3)*Math.exp(-14/3)))<1e-10);
    assert.equal(spring.sample(1,0),state);
    spring.reset();assert.equal(spring.sample(0,.02),0);
  }
});
test('the carried receiver pivots in place, respects ADS and clears on reset',()=>{
  for(const hz of [30,60,144])for(const weapon of ['carbine','carrion','ossuary','breach']){
    const m=createFirstPersonMotion(),rifle=new Group(),rig=new Group(),held=new Group();
    held.position.set(.18,-.26,-.57);
    rifle.visible=weapon==='carbine';rig.visible=!rifle.visible;rig.add(held);
    const dt=1/hz;
    const step=(aim,run,motion=true,landing=0)=>{
      rifle.position.set(0,0,0);rifle.rotation.set(0,0,0);
      m.update(rifle,rig,{dt,yaw:0,pitch:0,sprinting:run,landing,aim,reload:0,
        wallDistance:Infinity,motion,weapon});
      if(rig.visible){
        const displacement=held.getWorldPosition(new Vector3()).sub(held.position);
        assert.ok(displacement.distanceTo(rifle.position)<1e-6);
      }
    };
    for(let i=0;i<hz;i++){
      m.advance({distance:8*dt,speed:8,forwardSpeed:8,strafeSpeed:0,onGround:true,sprinting:true},dt);
      step(0,true);
      assert.ok(rifle.position.length()<.16);
    }
    assert.ok(rifle.rotation.y>.2&&rifle.rotation.z<-.14);
    step(1,false,true,.6);
    assert.ok(rifle.position.length()<1e-8);
    assert.equal(rifle.rotation.y,0);
    step(0,true,false,1);
    assert.equal(rifle.position.length(),0);
    m.reset();step(0,false);
    assert.equal(rifle.position.length(),0);
    assert.equal(rifle.rotation.x,0);
  }
});
