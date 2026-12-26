import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,CITY_GROUND} from '../island/data.js';
import {portCornerPlan,fitPortCorner,shopBlade} from '../island/shop-awnings.js';

const data=createWorldData();
test('market returns cover complete rear bays with headroom and attached, double-faced signs',()=>{
 let corners=0,blades=0,pieces=0;
 for(const b of data.buildings){
  const plan=portCornerPlan(b);
  if(!plan)continue;
  corners++;
  assert.equal(b.district,'oldtown');
  const count=Math.floor(b.w/3.4);
  const {awning:a,blade,side}=plan;
  assert.ok(Math.abs(a.x-b.x)+a.width/2<b.w/2);
  const bays=(a.width+.46)*count/b.w;
  assert.ok(Math.abs(bays-Math.round(bays))<1e-6);
  assert.ok(Math.abs(b.z-b.d/2-(-418+Math.round((b.z+418)/76)*76))+a.reach+.38<CITY_GROUND.walkWidth/2);
  const labels=[];
  const check=(x,y,z,w,h,d,c,tilt=0)=>{
    pieces++;
    assert.ok([x,y,z,w,h,d,c,tilt].every(Number.isFinite)&&Math.min(w,h,d)>0);
    assert.ok(y-b.baseY-(h+Math.abs(d*Math.sin(tilt)))/2>2.11,b.id);
  };
  const kit={box:check,add:(_,x,y,z,r,h,d,c)=>check(x,y,z,r,h,d,c),label:p=>labels.push(p),rod:()=>{}};
  fitPortCorner(b,check,kit);shopBlade(kit,b,'PORT');
  assert.equal(labels.length,blade?2:0);
  if(blade){
   blades++;
   assert.ok((blade.x-b.x)*side-1.16>b.w/2);
   assert.ok(labels[0].z<blade.z && labels[1].z>blade.z);
   assert.ok(Math.cos(labels[0].rotation)*Math.cos(labels[1].rotation)<0);
  }
 }
 assert.ok(corners>=60&&blades>40&&pieces<7000,JSON.stringify({corners,blades,pieces}));
});

import {Vector2,Vector4} from '../vendor/three.module.js';
import {createRoomLight} from '../island/room-light.js';
import {interiorPlan} from '../island/interior-plan.js';
test('service pools land on actual rotated counters and trim remains outside the circulation aisle',()=>{
 const u=Object.fromEntries(['uRoomBox','uRoomHeight','uRoomFinish','uRoomService','uRoomMood'].map(name=>[name,{value:name==='uRoomService'?new Vector2():new Vector4()}]));
 const at=createRoomLight(data.buildings,u);
 let cafes=0,tickets=0;
 for(const b of data.buildings){
  at(b);
  const market=b.cityInterior&&b.district==='oldtown'&&b.id!=='building-54';
  assert.equal(u.uRoomMood.value.z,market?1:0,b.id);
  if(!market)continue;
  const p=interiorPlan(b),cafe=p.kind==='cafe',counter=p.pieces.find(v=>v.role===(cafe?'cafe-serving-counter-top':'ticket-counter-top'));
  assert.ok(counter);
  const anchor=u.uRoomService.value;
  assert.ok(Math.hypot(b.x+anchor.x-counter.x,b.z+anchor.y-counter.z)<1e-6);
  const chosen=p.pieces.filter(v=>['field-stile','brass-drip-edge','seat-board','grille-spindle','cup-lip','ticket-tray','fascia-band'].includes(v.role));
  assert.equal(chosen.filter(v=>v.role==='field-stile').length,4);
  for(const v of chosen)assert.ok(Math.abs(v.x-b.x)-v.w/2>1.5,b.id+' '+v.role);
  if(cafe)cafes++;else tickets++;
 }
 assert.ok(cafes>=20&&tickets>=20);
 at({x:-9000,z:-9000});assert.equal(u.uRoomMood.value.z,0);
});
