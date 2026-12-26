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
