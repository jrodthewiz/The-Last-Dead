import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {intakeBottleGeometry} from '../island/intake-desk.js';
import {sceneryPlan} from '../island/scenery.js';

test('landing paperwork and uncapped bottle are supported and do not obstruct the desk',()=>{
 const data=createWorldData(),b=data.buildings.find(p=>p.id==='arrival-house');
 const {pieces,solids}=interiorPlan(b);
 const desk=pieces.find(p=>p.x===b.x-3&&p.z===b.z-3&&p.w===4);
 const onDesk=p=>Math.abs(p.x-desk.x)<2&&Math.abs(p.z-desk.z)<.8;
 const top=desk.y+desk.h/2;
 const bottle=pieces.find(p=>p.shape==='intake-bottle');
 const g=intakeBottleGeometry(T);
 g.computeBoundingBox();
 assert.ok(Math.abs(bottle.y+g.boundingBox.min.y-top)<1e-6);
 assert.ok(g.boundingBox.max.y<.31);
 assert.equal(sceneryPlan(data).filter(onDesk).length,0);
 assert.equal(solids.filter(onDesk).length,1);
 const covers=pieces.filter(p=>p.role==='intake-cover');
 assert.equal(covers.length,4);
 for(const p of covers){
  assert.ok(Math.abs(p.y-p.h/2-top)<1e-6);
  assert.ok(Math.abs(p.x-bottle.x)>p.w/2+Math.abs(Math.sin(p.rotation))*p.d/2+.052);
 }
 const pages=pieces.filter(p=>p.shape==='manifest-page');
 assert.equal(pages.length,2);
 for(const p of pages)assert.ok(pieces.some(q=>q.shape==='box'&&q.x===p.x&&q.z===p.z&&Math.abs(q.y+q.h/2-p.y+p.h/2)<1e-6));
 g.dispose();
});
