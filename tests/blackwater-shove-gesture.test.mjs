import test from 'node:test';
import assert from 'node:assert/strict';
import {shoveMotion} from '../island/search-motion.js';
import {SHOVE} from '../island/shove.js';

test('the left palm leads, both wrists plant on contact, and the right releases first',()=>{
 assert.ok(shoveMotion(.08,false).palm>shoveMotion(.08,true).palm);
 assert.ok(shoveMotion(.31,false).reach>shoveMotion(.31,true).reach);
 for(const right of [true,false]){
  const contact=shoveMotion(SHOVE.contact,right);
  assert.equal(contact.reach,1);assert.equal(contact.palm,1);
  assert.ok(Math.abs(contact.curl)<.001);
  assert.equal(shoveMotion(0,right).reach,0);
  assert.equal(shoveMotion(SHOVE.duration,right).reach,0);
  assert.ok(shoveMotion(.06,right).z>shoveMotion(0,right).z);
  const scratch={};
  for(let i=0;i<=144;i++){
   const t=i*SHOVE.duration/144,previous=shoveMotion(Math.max(0,t-SHOVE.duration/144),right);
   const p=shoveMotion(t,right,scratch);
   assert.deepEqual(p,shoveMotion(t,right));
   assert.ok(p.reach>=0&&p.reach<=1&&p.curl>=0&&Math.sign(p.x)===(right?1:-1));
   assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z)<.029);
  }
 }
});