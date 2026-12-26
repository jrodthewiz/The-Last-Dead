import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {houseShell,stormWindow} from '../island/house-shell.js';

test('the two shelter fronts have supported storm shutters clear of the door and centre light',()=>{
 for(const b of createWorldData().buildings.filter(b=>['arrival-house','lightkeeper'].includes(b.id))){
  const front=houseShell(b).windows.filter(w=>w.side===0);
  assert.equal(front.length,2);
  const pieces=stormWindow(b.accent);
  assert.equal(pieces.filter(p=>p.h===.089).length,24);
  assert.ok(pieces.length<50);
  for(const {u} of front)for(const p of pieces){
   assert.ok(Math.abs(u+p.x)-p.w*.5>=1.5);
   assert.ok(Math.abs(p.x)-p.w*.5>=.56||Math.abs(p.y)-p.h*.5>=.80);
   assert.ok(Math.abs(u+p.x)+p.w*.5<b.w/2);
   assert.ok(p.depth>0&&p.h>0&&p.w>0);
  }
 }
});
