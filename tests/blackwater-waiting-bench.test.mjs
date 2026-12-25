import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createColliders,createWorldData,SpatialGrid} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {interiorContacts} from '../island/interior-contact.js';
import {waitingFrameGeometry} from '../island/waiting-bench.js';
import {canReachPickup} from '../island/interaction-target.js';

test('each waiting bench has a grounded frame at both ends and one continuous seat collider',()=>{
 const data=createWorldData(),b=data.buildings.find(p=>p.id==='arrival-house');
 const plan=interiorPlan(b),floor=b.baseY+.2,grid=new SpatialGrid(createColliders(data));
 const seats=plan.solids.filter(p=>p.x===b.x+3.7);
 assert.equal(seats.length,3);
 const g=waitingFrameGeometry(T);g.computeBoundingBox();
 assert.ok(Math.abs(g.boundingBox.min.y)<1e-6);
 for(const seat of seats){
  const local=plan.pieces.filter(p=>Math.abs(p.z-seat.z)<.61&&Math.abs(p.x-seat.x)<1.34);
  for(const [role,n] of [['waiting-slat',5],['waiting-back',4]])assert.equal(local.filter(p=>p.role===role).length,n);
  const frames=local.filter(p=>p.shape==='waiting-frame');
  assert.equal(frames.length,2);
  for(const p of frames)assert.equal(p.y,floor);
  assert.ok(grid.blocked(seat.x,seat.z,floor,.42));
  assert.equal(interiorContacts(b,plan).filter(p=>p.x===seat.x&&p.z===seat.z).length,1);
 }
 const med=data.supplies.find(p=>p.id==='supply-32');
 assert.equal(med.type,'medkit');
 for(const sign of [-1,1]){
  const from={x:med.x+sign*1.6,z:med.z,y:floor,yaw:-sign*Math.PI/2};
  assert.ok(!grid.blocked(from.x,from.z,from.y,.42));
  assert.ok(canReachPickup(from,{...med,y:floor},grid));
 }
 g.dispose();
});
