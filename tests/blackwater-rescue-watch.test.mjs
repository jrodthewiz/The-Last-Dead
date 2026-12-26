import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from '../vendor/three.module.js';
import {rescueWatch} from '../island/rescue-watch.js';

test('the station watch stays attached and ticks from simulation time only',()=>{
  const parent=new Group(),tick=rescueWatch(parent);
  const [watch]=parent.children,[sweep]=watch.children;
  assert.equal(parent.children.length,1);
  assert.equal(watch.children.length,1);
  assert.ok(watch.geometry.index.count<7500);
  assert.ok(watch.geometry.attributes.position.array.every(Number.isFinite));
  tick(0);const origin=sweep.rotation.z;
  tick(60);assert.ok(Math.abs(sweep.rotation.z-origin)<1e-8);
  tick(15);assert.ok(Math.abs(sweep.rotation.z+Math.PI/2)<1e-8);
  tick(15.1);assert.ok(Math.abs(sweep.rotation.z+Math.PI/2)<1e-8);
});
