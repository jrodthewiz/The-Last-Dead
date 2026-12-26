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
