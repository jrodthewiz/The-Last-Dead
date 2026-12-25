import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {houseShell} from '../island/house-shell.js';

test('arrival chart, notice papers, shelf and backing fit the rear wall without blocking either pane',()=>{
 const b=createWorldData().buildings.find(b=>b.id==='arrival-house');
 const {pieces,solids}=interiorPlan(b),wall=b.z-b.d/2+.2;
 const frame=pieces.find(p=>p.role==='evacuation-frame');
 assert.ok(Math.abs(frame.z-frame.d/2-wall)<1e-6);
 const rear=pieces.filter(p=>p.z<wall+.35);
 const panes=houseShell(b).windows.filter(p=>p.side===1);
 assert.equal(panes.length,4);
 const print=rear.find(p=>p.shape==='wall-chart');
 assert.equal(print.w/print.h,2);
 assert.ok(rear.some(p=>p.text==='EVACUATION BOARD'));
 for(const p of rear){
  const span=p.shape==='dial'?p.w:p.w/2;
  for(const {u} of panes)assert.ok(Math.abs(p.x-b.x-u)-span>=.705);
 }
 const back=solids.filter(p=>p.z<wall+.35);
 assert.equal(back.length,1);
 for(const key of ['x','w','h','z','d'])assert.equal(back[0][key],frame[key]);
});
