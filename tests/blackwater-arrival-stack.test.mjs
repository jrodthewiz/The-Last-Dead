import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,createColliders,SpatialGrid} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {interiorContacts} from '../island/interior-contact.js';
import {sceneryPlan} from '../island/scenery.js';
import {supportHeight} from '../island/simulation.js';
import {canReachPickup} from '../island/interaction-target.js';
import {createLootPlan} from '../island/loot-plan.js';

const data=createWorldData(),b=data.buildings.find(p=>p.id==='arrival-house');
const floor=b.baseY+.2,plan=interiorPlan(b);
const near=p=>Math.abs(p.x-(b.x-5))<1.2&&Math.abs(p.z-(b.z+2))<1;

test('each landing case bears on the one below, with a single floor contact and no buried prop',()=>{
 const boxes=plan.pieces.filter(p=>p.role==='arrival-case');
 assert.equal(boxes.length,3);
 assert.equal(plan.solids.filter(near).length,3);
 let support=floor;
 for(const [i,p] of boxes.entries()){
  assert.ok(Math.abs(p.y-p.h/2-support)<1e-6);
  if(i)for(const [axis,size] of [['x','w'],['z','d']]){
   const lower=boxes[i-1];
   assert.ok(Math.abs(p[axis]-lower[axis])+p[size]/2<=lower[size]/2);
  }
  support=p.y+p.h/2;
 }
 assert.equal(interiorContacts(b,plan).filter(near).length,1);
 assert.equal(sceneryPlan(data).filter(near).length,0);
});

test('the arrival ammo and searchable transit chest both retain clear approaches',()=>{
 const grid=new SpatialGrid(createColliders(data)),floorAt=(x,z)=>supportHeight(data,x,z);
 const stash=createLootPlan(data,grid,floorAt).find(p=>p.id==='stash-arrival-house');
 const ammo=data.supplies.find(p=>p.id==='supply-31');
 assert.equal(stash.kind,'chest');assert.equal(ammo.type,'ammo');
 for(const t of [ammo,stash]){
  const from={x:t.x,z:t.z+1.25,y:floor,yaw:0};
  assert.equal(grid.blocked(from.x,from.z,from.y,.42),false);
  assert.ok(canReachPickup(from,{...t,y:floorAt(t.x,t.z)},grid));
 }
});
