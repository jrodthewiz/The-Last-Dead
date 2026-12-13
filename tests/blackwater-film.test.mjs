import test from 'node:test';
import assert from 'node:assert/strict';
import {createFirstPersonMotion,gaitLift,shoulderSwing} from '../island/first-person-motion.js';
import {createPresentation} from '../island/presentation.js';

test('foot compression repeats each step, with opposite shoulder weight and no seam',()=>{
  const step=2*Math.PI;
  for(let i=0;i<=120;i++){
    const t=step*i/120;
    assert.ok(Math.abs(gaitLift(t)-gaitLift(t+step))<1e-10);
    assert.ok(Math.abs(shoulderSwing(t)+shoulderSwing(t+step))<1e-10);
    assert.ok(Math.abs(gaitLift(t))<=1 && Math.abs(shoulderSwing(t))<=1);
  }
  assert.ok(gaitLift(.42)<gaitLift(0));
  assert.ok(gaitLift(.42)<gaitLift(.84));
});

test('distance-driven first person animation has the same pose at 30, 60 and 120 Hz',()=>{
  const samples=[30,60,120].map(hz=>{
    const m=createFirstPersonMotion();
    for(let i=0;i<2*hz;i++)m.advance({distance:3.7/hz,speed:3.7,onGround:true},1/hz);
    const {phase,weight}=m.stride;
    return [weight*gaitLift(phase),weight*shoulderSwing(phase)];
  });
  for(const pose of samples)for(const [i,value] of pose.entries())assert.ok(Math.abs(value-samples[0][i])<1e-9);
});

test('the output pass reads the resolved scene directly at odd device dimensions',()=>{
  let active;
  const passes=[];
  const renderer={capabilities:{maxSamples:4},info:{reset(){}},
    getDrawingBufferSize:v=>v.set(1279,719),
    setRenderTarget:t=>{active=t},render:()=>passes.push(active)};
  const p=createPresentation(renderer);
  for(const mode of ['native','balanced','retro']){
    passes.length=0;
    p.resize(mode);
    p.render({},{});
    assert.deepEqual(p.uniforms.texel.value.toArray(),[1/1279,1/719]);
    assert.equal(p.uniforms.picture.value,p.target.texture);
    assert.equal(passes.filter(t=>t?.width===1279).length,1);
    assert.equal(passes.at(-1),null);
  }
});
