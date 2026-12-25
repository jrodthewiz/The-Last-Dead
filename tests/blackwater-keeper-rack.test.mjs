import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData} from '../island/data.js';
import {houseShell} from '../island/house-shell.js';
import {interiorPlan} from '../island/interior-plan.js';
import {serviceBottleGeometry} from '../island/keeper-rack.js';

test('the three keeper bottles stand on the rack clear of windows and the walking aisle',()=>{
 const b=createWorldData().buildings.find(b=>b.id==='lightkeeper');
 const {pieces}=interiorPlan(b),floor=b.baseY+.2;
 const base=pieces.find(p=>p.role==='service-tray');
 const bottles=pieces.filter(p=>p.shape==='service-bottle');
 const g=serviceBottleGeometry(T);
 g.computeBoundingBox();
 assert.equal(g.boundingBox.min.y,0);
 assert.equal(g.boundingBox.max.y,1);
 const jamb=Math.max(...houseShell(b).windows.filter(w=>w.side===1).map(w=>w.u))+.625;
 assert.equal(bottles.length,3);
 assert.ok(Math.abs(base.y-base.h/2-floor)<1e-6);
 for(const [i,p] of bottles.entries()){
  assert.ok(Math.abs(p.y-base.y-base.h/2)<1e-6);
  assert.ok(p.x-p.w>b.x+jamb&&p.x+p.w<b.x+b.w/2-.2);
  assert.ok(p.z+p.d<b.z-5&&p.z-p.d>b.z-b.d/2+.2);
  assert.ok(Math.abs(p.x-base.x)+p.w<base.w/2);
  if(i)assert.ok(p.x-bottles[i-1].x>p.w+bottles[i-1].w);
 }
 g.dispose();
});
