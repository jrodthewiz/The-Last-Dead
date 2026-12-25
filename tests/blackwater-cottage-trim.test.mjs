import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {houseShell,cottageTrim} from '../island/house-shell.js';

const homes=createWorldData().buildings.filter(b=>b.enterable);

test('cottage casings fit their openings without changing the shell or obstructing the door',()=>{
 let trimmed=0;
 for(const b of homes){
  const before=houseShell(b),parts=cottageTrim(b);
  if(!parts.length)continue;
  trimmed++;
  assert.deepEqual(houseShell(b),before);
  assert.ok(['lightkeeper','arrival-house'].includes(b.id));
  assert.equal(parts.filter(p=>p.role==='sill-nose').length,before.windows.length);
  const horizontal=p=>Math.abs(p.x-b.x)-p.w/2;
  for(const p of parts){
   assert.ok(p.w>0&&p.h>0&&p.d>0);
   assert.ok(p.y-p.h/2>=b.baseY+.2-1e-6);
   assert.ok(p.y+p.h/2<=b.baseY+(b.interiorHeight||3.4)-.16+1e-6);
   if(p.z-b.z+p.d/2>b.d/2-.45&&p.y-p.h/2<b.baseY+2.7-1e-6){
    assert.ok(horizontal(p)>=1.5-1e-6,p.role);
   }
  }
  for(const {side,u} of before.windows){
   const front=side<2,sign=side===0||side===2?1:-1;
   const local=parts.filter(p=>p.role==='window-jamb'&&
    Math.abs((front?p.z-b.z:p.x-b.x)-sign*((front?b.d:b.w)/2-.229))<1e-6&&
    Math.abs(Math.abs((front?p.x-b.x:p.z-b.z)-u)-.668)<1e-6);
   assert.equal(local.length,2);
   for(const p of local)assert.ok(.668-(front?p.w:p.d)/2>=.625-1e-6);
  }
 }
 assert.equal(trimmed,2);
});
