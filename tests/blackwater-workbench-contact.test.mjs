import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {buildInterior,interiorPlan} from '../island/interior-plan.js';
import {interiorContacts} from '../island/interior-contact.js';

const rooms=createWorldData().buildings.filter(b=>b.enterable);
const keeper=rooms.find(b=>b.id==='lightkeeper');

test('keeper workbench feet meet the floor and one contact follows each real leg',()=>{
 const plan=interiorPlan(keeper),floor=keeper.baseY+.2;
 const tops=plan.pieces.filter(p=>p.role==='keeper-worktop');
 assert.equal(tops.length,2);
 const added=[];
 buildInterior({label(){},rod(){},add(){},box(x,y,z,w,h,d){added.push({x,y,z,w,h,d});}},keeper);
 const feet=added.filter(p=>Math.abs(p.y-p.h/2-floor)<1e-6);
 assert.equal(feet.length,8);
 const patches=interiorContacts(keeper,plan);
 const shadows=patches.filter(p=>p.role==='table-foot-contact');
 assert.equal(shadows.length,8);
 assert.equal(patches.filter(p=>p.role==='under-table-contact').length,2,'paper on a worktop must not cast a second table shadow');
 for(const foot of feet){
  assert.ok(plan.pieces.some(p=>p.x===foot.x&&p.z===foot.z&&p.h>.6&&Math.abs(p.y-p.h/2-floor)<1e-6));
  assert.equal(shadows.filter(p=>p.x===foot.x&&p.z===foot.z).length,1);
 }
 for(const part of added){
  assert.ok(tops.some(p=>Math.abs(part.x-p.x)+part.w/2<=p.w/2+.01&&Math.abs(part.z-p.z)+part.d/2<=p.d/2+.01));
  assert.ok(part.y-part.h/2>=floor-1e-6);
 }
});

test('generated furniture contacts stay inside rooms without duplicate foot or slab shadows',()=>{
 for(const b of rooms){
  const seen=new Set(),plan=interiorPlan(b);
  for(const p of interiorContacts(b,plan)){
   assert.ok(Math.abs(p.x-b.x)+p.w/2<=b.w/2-.22,b.id);
   assert.ok(Math.abs(p.z-b.z)+p.d/2<=b.d/2-.22,b.id);
   if(p.role!=='under-table-contact'&&p.role!=='table-foot-contact')continue;
   const key=[p.role,p.x.toFixed(3),p.z.toFixed(3)].join('/');
   assert.ok(!seen.has(key),b.id+' repeats '+key);
   seen.add(key);
  }
 }
});
