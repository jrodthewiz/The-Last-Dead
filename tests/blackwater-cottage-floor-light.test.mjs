import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {cottageFloorLight} from '../island/cottage-floor-light.js';
import {createWorldData} from '../island/data.js';

test('floor exposure follows the door and side bays, while loaded boards lose ambient light',()=>{
 const {buildings}=createWorldData();
 const map=cottageFloorLight(T,buildings);
 const {width,height,data}=map.image;
 assert.equal(data.byteLength,65536);
 assert.equal(height,width*2);
 for(const [tile,id] of ['arrival-house','lightkeeper'].entries()){
  const b=buildings.find(p=>p.id===id);
  const at=(x,z)=>{
   const i=2*(Math.floor((x/b.w+.5)*width)+width*Math.floor((.5-z/b.d+tile)*width));
   return {visibility:data[i]/255,sky:data[i+1]/255};
  };
  const aisle=at(0,0);
  assert.ok(aisle.visibility>.94);
  assert.ok(at(0,b.d/2-.6).sky>aisle.sky+.5);
  assert.ok(at(b.w/2-1.1,0).sky>aisle.sky+.42);
  assert.ok(at(-3,-3).visibility<aisle.visibility-.31);
  assert.ok(at(-5,2).visibility<.44);
  if(id==='arrival-house')assert.ok(at(3.7,-3).visibility<.52);
 }
 map.dispose();
});
