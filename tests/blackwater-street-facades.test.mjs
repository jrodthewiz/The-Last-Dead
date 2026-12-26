import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {streetFinish} from '../island/street-facades.js';
const blocks=createWorldData().buildings;
test('all city addresses carry a stable masonry finish and village shells keep their timber',()=>{
 const seen=new Map();
 for(const b of blocks){
  const role=streetFinish(b);
  assert.equal(role,streetFinish({...b}));
  assert.equal(role===1,b.district==='village');
  assert.ok(role>=1&&role<1.5);
  if(!seen.has(b.district))seen.set(b.district,new Set());
  seen.get(b.district).add(role);
  if(b.district!=='village')assert.equal(b.baseY,14);
 }
 for(const district of ['downtown','oldtown'])assert.ok(seen.get(district).size>=3);
});
import {streetTrim} from '../island/street-facades.js';
test('street trim clears the door, stays local and never crosses a window opening',()=>{
 let count=0;
 for(const b of blocks){
  let n=0;
  streetTrim(b,(x,y,z,w,h,d)=>{
   n++;count++;
   assert.ok([x,y,z,w,h,d].every(Number.isFinite));
   assert.ok(Math.min(w,h,d)>0);
   const dx=Math.abs(x-b.x)-w/2,dz=Math.abs(z-b.z)-d/2;
   assert.ok(dx>=b.w/2-.101||dz>=b.d/2-.101||y-h/2>=b.baseY+10);
   assert.ok(!(dx<1.5&&z>b.z&&y-h/2<b.baseY+2.71),b.id);
   const local=y-b.baseY;
   if(local-h/2>=b.interiorHeight) return;
   const side=dx>dz&&dx>b.w/2-.101||dz<b.d/2-.101;
   const len=side?b.d:b.w,span=len/Math.floor(len/3.4);
   const u=side?z-b.z:x-b.x;
   const offset=Math.abs(((u+len/2)%span)-span*.5);
   if(offset-(side?d:w)/2<.624&&Math.max(w,d)<2)
    for(let floor=0;floor*3.4<b.interiorHeight;floor++)assert.ok(Math.abs(local-1.9-floor*3.4)-h/2>=.824,b.id);
  });
  assert.equal(n===0,b.district==='village');
 }
 assert.ok(count<85000,count+' trim pieces');
});
import {fitShop} from '../island/shop-awnings.js';
test('shop signs face the outer street and fit between floors above a walkable awning',()=>{
 for(const b of blocks.filter(b=>b.district==='oldtown')){
  const labels=[],count={panels:0};
  const check=(x,y,z,w,h,d)=>{
   assert.ok(Math.abs(x-b.x)>=b.w/2);
   assert.ok(Math.abs(z-b.z)+d/2<=b.d/2);
   assert.ok(y-h/2>=b.baseY+2.1);
  };
  fitShop({
   label:p=>labels.push(p),rod:(a,c)=>{for(const p of [a,c])assert.ok(p[1]>b.baseY+2.1);},
   box:check,add:(shape,...args)=>{if(shape==='box')count.panels++;check(...args);}
  },b,b.id);
  assert.ok([2,34].includes(count.panels));
  assert.equal(labels.length,1);
  const [p]=labels;
  assert.equal(p.text,b.id);
  assert.ok(p.y-p.h/2>b.baseY+2.725&&p.y+p.h/2<b.baseY+4.475);
  assert.ok((p.x-b.x)*Math.sin(p.rotation)>0);
 }
});

import {serviceIronwork} from '../island/street-facades.js';
test('old port escapes stay above the shops, respect doorways and use the trim budget',()=>{
 let pieces=0,stairs=0;
 for(const b of blocks){
  streetTrim(b,()=>pieces++);
  let flights=0;
  serviceIronwork(b,(x,y,z,d,h,w,c,tilt)=>{
   pieces++;
   assert.equal(b.district,'oldtown');
   assert.ok([x,y,z,d,h,w,tilt].every(Number.isFinite));
   assert.ok(Math.min(w,h,d)>0);
   const offset=Math.abs(x-b.x)-b.w/2;
   assert.ok(offset-d/2>=0&&offset+d/2<1.9);
   assert.ok(Math.abs(z-b.z)+Math.hypot(w,h*Math.sin(tilt))/2<b.d/2);
   if(tilt){
    assert.ok(y-b.baseY-Math.abs(w*Math.sin(tilt))/2>4);
    if(tilt>0)flights++;
   }
  });
  if(flights)stairs++;
 }
 assert.ok(stairs>=10&&stairs<40);
 assert.ok(pieces<85000,pieces+' total trim pieces');
});
