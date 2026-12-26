import test from 'node:test';
import assert from 'node:assert/strict';
import {random,createWorldData} from '../island/data.js';
import {finishClockTower,civicVerge,civicSurface,civicCraftPlan,dressCivicBeds} from '../island/civic-craft.js';

test('clock trim stays on the plinth, leaves all dials clear and uses the original instance kit',()=>{
 const rows=[];
 finishClockTower({box:(...args)=>rows.push(args),add:(shape,...args)=>rows.push(args)});
 assert.ok(rows.length>190&&rows.length<330);
 for(const [x,y,z,w,h,d] of rows){
  assert.ok(Math.abs(x-734)+w/2<=5&&Math.abs(z)+d/2<=5);
  assert.ok(y-h/2>15.69);
  if(Math.abs(y-35)>h/2+2.25)continue;
  assert.ok((Math.abs(x-734)-w/2>2.25&&Math.abs(z)-d/2>2.25)||y-h/2>37.25||y+h/2<32.75);
 }
});
test('civic verge is repeatable and only grows from planted ground',()=>{
 const {buildings}=createWorldData();
 const plant=()=>{
  const rows=[];
  civicVerge({add:(...args)=>rows.push(args)},random(82106),buildings);
  return rows;
 };
 const rows=plant();assert.deepEqual(rows,plant());assert.ok(rows.length>320&&rows.length<680);
 for(const [kind,x,y,z,w,h,d] of rows){
  assert.ok(['tuft','sedge','fern'].includes(kind));
  assert.equal(civicSurface(x,z),14.475);
  assert.ok(!buildings.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1));
  assert.ok(y<14.475&&y>14.44&&w>0&&d>0&&h>0);
 }
});

test('stone paths meet without overlapping flags and leave the same supported route',()=>{
 const {pieces,solids}=civicCraftPlan();
 const plates=pieces.filter(p=>p.finish===14);
 plates.push({x:734,z:0,w:8,d:130},{x:703.5,z:0,w:53,d:8},{x:764.5,z:0,w:53,d:8});
 const inside=(b,x,z)=>Math.abs(b.x-x)<=b.w/2&&Math.abs(b.z-z)<=b.d/2;
 for(const [i,a] of plates.entries())for(const b of plates.slice(i+1)){
  assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2-.0001||Math.abs(a.z-b.z)>=(a.d+b.d)/2-.0001);
 }
 for(let x=677.25;x<791;x+=.5)for(let z=-64.75;z<65;z+=.5)
  assert.equal(plates.some(p=>inside(p,x,z)),civicSurface(x,z)===14.56);
 assert.equal(solids.filter(p=>p.id==='civic-bench-seat').length,6);
 assert.equal(pieces.filter(p=>p.role==='bench-slat').length,30);
});

test('each lantern is grounded over an existing bed and its pool is centered there',()=>{
 const lights=[],lanterns=[],beds=civicCraftPlan().solids.filter(p=>p.id==='civic-bed-earth');
 dressCivicBeds({box(){},add:(...row)=>{if(row[10]===16)lanterns.push(row);}},random(80124),lights);
 assert.equal(lights.length,4);assert.equal(lanterns.length,4);
 for(const [x,y,z] of lights){
  assert.ok(beds.some(p=>Math.abs(p.x-x)<p.w/2-.3&&Math.abs(p.z-z)<p.d/2-.3));
  assert.ok(lanterns.some(row=>row[1]===x&&row[3]===z&&Math.abs(row[2]-y)<.2));
 }
});
