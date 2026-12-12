import test from 'node:test';
import assert from 'node:assert/strict';
import {createFirstPersonMotion} from '../island/first-person-motion.js';
import {targetBearing} from '../island/map.js';
import {renderStroke} from '../island/tidal-air.js';
import {Soundscape} from '../island/actors.js';
import {SpatialGrid} from '../island/data.js';
import {stepPlayer,supportHeight} from '../island/simulation.js';

for(const hz of [30,60,120]){
  test('paired travel at '+hz+' Hz preserves fractional steps across pauses and sprint transitions',()=>{
    const m=createFirstPersonMotion(),contacts=[];
    for(let i=0;i<10*hz;i++){
      if(i===Math.floor(hz/2))m.reset(true);
      const sprinting=i>=5*hz,speed=sprinting?2.6:2.1;
      const side=m.advance({distance:speed/hz,speed,sprinting,onGround:true},1/hz);
      if(side)contacts.push([i+1,side]);
    }
    assert.deepEqual(contacts,Array.from({length:10},(_,i)=>[(i+1)*hz,i%2?1:-1]));
    assert.equal(m.advance({distance:2.2,speed:6,onGround:false},1/hz),0);
    assert.equal(m.advance({distance:0,speed:0,onGround:true},1/hz),0);
    assert.equal(m.stride.phase,0);
  });

  test('real island movement and sound routing at '+hz+' Hz',()=>{
    for(const x of [-1200,0]){
      const data={buildings:[]},grid=new SpatialGrid([]),m=createFirstPersonMotion();
      const state={x,y:Math.max(-.45,supportHeight(data,x,0)),z:0,yaw:0,vy:0,stamina:100};
      const sound=new Soundscape(),calls=[];
      sound.play=(...args)=>calls.push(args);
      for(const cue of ['step','stroke1','stroke-1'])sound.buffers.set(cue,true);
      for(let i=0;i<2*hz;i++){
        const frame=stepPlayer(state,{forward:1,strafe:0},data,grid,1/hz);
        const side=m.advance(frame,1/hz);
        if(side)sound.travel(frame,side);
      }
      assert.deepEqual(calls.map(c=>c[0]),x?['stroke-1','stroke1']:Array(4).fill('step'));
      assert.ok(calls.every(([,gain,rate,pan],i)=>gain>0&&gain<=.15&&rate>.95&&rate<1.09&&pan===(i%2?.12:-.12)));
      if(x)assert.equal(m.stride.weight,0);
    }
  });
}
test('stroke pair has bounded peaks, distinct foam and quiet endpoints',()=>{
  const a=renderStroke(-1),b=renderStroke(1);
  assert.notDeepEqual(a,b);
  for(const s of [a,b]){
    assert.ok(Math.max(...s.map(Math.abs))<=.901);
    const rms=Math.sqrt(s.reduce((sum,v)=>sum+v*v,0)/s.length);
    assert.ok(rms>.15&&rms<.2);
    assert.ok(s[0]===0&&s.at(-1)===0);
  }
});
test('map and HUD agree with north along negative Z, including at the pin',()=>{
  const here={x:0,z:0};
  for(const [i,dir] of ['N','NE','E','SE','S','SW','W','NW'].entries()){
    const a=i*Math.PI/4;
    assert.equal(targetBearing(here,{x:12*Math.sin(a),z:-12*Math.cos(a)}),dir+' · 12 m');
  }
  assert.equal(targetBearing(here,here),'0 m');
  assert.equal(targetBearing(here,{x:-1210,z:0}),'W · 1.2 km');
});
