import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {Soundscape} from '../island/actors.js';
import {vergeModel} from '../island/verge-model.js';

test('verge detail respects authored bounds and keeps the material merge attributes',()=>{
  for(const name of ['tree-log','tree-log-small','grass','patch-grass','grass-large']){
    const box=new T.Box3(new T.Vector3(-1,0,-.3),new T.Vector3(1,.6,.3)),before=box.clone();
    const g=vergeModel(name,box);
    assert.ok(box.equals(before));
    assert.deepEqual(Object.keys(g.attributes).sort(),['color','normal','position']);
    assert.ok(g.attributes.position.count<1000);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.boundingBox.min.y<0&&g.boundingBox.max.y>0);
  }
});

test('ambient cues wait for decode, alternate voices and leave room for gameplay',()=>{
  const s=new Soundscape(),calls=[];
  s.context={state:'running',currentTime:1};
  s.play=(...args)=>calls.push(args);
  s.menu(true);s.context.currentTime=5;s.coastTick();
  assert.equal(calls.length,0);
  for(const key of ['creak','voice','voice2','voice3'])s.buffers.set(key,true);
  for(const t of [5,5.1,14,15]){s.context.currentTime=t;s.coastTick();}
  s.menu(false);s.context.currentTime=90;s.coastTick();
  s.callOut(.2,1,0);s.callOut(.2,1,0);
  assert.deepEqual(calls.map(c=>c[0]),['creak','voice','voice2','voice3']);
});
test('travel alternates footfalls, with outdoor brush only on land',()=>{
  const s=new Soundscape(),calls=[];
  for(const key of ['cloth','step','stepB','stepC','stroke1'])s.buffers.set(key,true);
  s.play=(...args)=>calls.push(args);
  s.travel({speed:4},1,true);s.travel({speed:5},-1,false);
  s.travel({speed:2,swimming:true},1,true);
  assert.deepEqual(calls.map(c=>c[0]),['cloth','step','stepB','stroke1']);
});
