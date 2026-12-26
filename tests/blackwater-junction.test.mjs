import test from 'node:test';
import assert from 'node:assert/strict';
import {CITY_GROUND as street} from '../island/data.js';
import {fitJunction} from '../island/junction.js';

test('signed crossings retain road clearance and follow the street across blocks',()=>{
 const names=new Map();let count=0;
 for(let row=0;row<street.blocksZ;row++)for(let col=0;col<street.blocksX;col++){
  const x=street.originX+8+col*street.spacing,z=street.originZ+8+row*street.spacing;
  const labels=[],lenses=[];
  function check(a,y,b,w,h,d){
   assert.ok(y-h/2-street.roadY>4.5||a===x&&b===z);
   assert.ok(Math.abs(a-x)<1&&b<=z&&b>=z-13);
  }
  fitJunction({box:check,add(shape,...args){
   check(...args);
   if(shape==='dial')lenses.push(args);
  },rod(a,b){for(const p of [a,b])assert.ok(p[1]-street.roadY>4.5);},label(p){labels.push(p);}},x,z,col,row);
  if(!labels.length){assert.equal(lenses.length,0);continue;}
  count++;
  assert.equal(labels.length,2);
  assert.equal(lenses.length,12);
  for(const p of labels){
   assert.ok(p.text&&(!names.has(x)||names.get(x)===p.text));names.set(x,p.text);
   assert.ok((p.x-x)*Math.sin(p.rotation)>0);
  }
  assert.ok(lenses.filter(a=>a.at(-1)===16).every(a=>a[1]>19.8));
 }
 assert.ok(count>20&&count<40);
 assert.equal(new Set(names.values()).size,street.blocksX);
});

import {crossingSpan,fitCrossingSpan} from '../island/junction.js';
import {createWorldData} from '../island/data.js';
test('each trolley span terminates on an existing pier and pole and clears the road',()=>{
 const {buildings}=createWorldData();let lamps=0,spans=0;
 for(let col=0;col<10;col++)for(let row=0;row<12;row++){
  const span=crossingSpan(buildings,street,col,row);
  if(!span)continue;
  const b=buildings.find(b=>b.id===span.id);
  const [x,y,z]=span.start;
  assert.ok(Math.abs(x-b.x-b.w/2+.41)<1e-6&&Math.abs(z-b.z+b.d/2+.57)<1e-6);
  assert.equal(b.district,'oldtown');
  assert.ok(y<b.baseY+b.height);
  assert.deepEqual(span.end,[400+col*76,20.57,-448+row*76]);
  assert.deepEqual(span.points[0],span.start);assert.deepEqual(span.points.at(-1),span.end);
  const links=[],pools=[],labels=[];
  function high(x,y,z,w,h,d){
   assert.ok([x,y,z,w,h,d].every(Number.isFinite));
   assert.ok(y-h/2>street.roadY+4.5);
  }
  fitCrossingSpan({box:high,add:(kind,...p)=>high(...p),rod(a,b){links.push([a,b]);for(const p of [a,b])assert.ok(p[1]>street.roadY+4.5);},label:p=>labels.push(p)},span,pools);
  assert.equal(links.length,10);assert.equal(labels.length,2);
  spans++;lamps+=pools.length;
 }
 assert.equal(spans,33);assert.equal(lamps,24);
});
