import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {keeperToolGeometries} from '../island/keeper-hatchet.js';
import {sceneryPlan} from '../island/scenery.js';

const data=createWorldData(),b=data.buildings.find(b=>b.id==='lightkeeper');
const {pieces,solids}=interiorPlan(b),paper=pieces.find(p=>p.role==='keeper-chart');
const fits=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('keeper chart, rule and hatchet rest on the same physical bench with no new obstacle',()=>{
 const bench=pieces.find(p=>p.role==='keeper-worktop'&&p.x===paper.x);
 fits(paper.y-paper.h/2,bench.y+bench.h/2);
 const top=paper.y+paper.h/2,rule=pieces.find(p=>p.role==='keeper-rule');
 fits(rule.y-rule.h/2,top);
 assert.equal(solids.filter(s=>Math.abs(s.x-bench.x)<1.15&&Math.abs(s.z-bench.z)<.55).length,1);
 assert.ok(!sceneryPlan(data).some(p=>p.name==='tool-axe'&&p.x===paper.x&&p.z===paper.z));
 for(const [shape,g] of Object.entries(keeperToolGeometries(T))){
  const item=pieces.find(p=>p.shape===shape);
  const v=g.attributes.position;
  assert.ok(v.count/3<800);
  g.rotateY(item.rotation).translate(item.x-paper.x,item.y-top,item.z-paper.z);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  fits(min.y,0);
  assert.ok(max.y<.05&&min.x>-paper.w/2&&max.x<paper.w/2);
  assert.ok(min.z>-paper.d/2&&max.z<paper.d/2);
  assert.ok(min.x>rule.x-paper.x+rule.w/2+Math.abs(Math.sin(rule.rotation))*rule.d/2);
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  g.dispose();
 }
});
