import test from 'node:test';
import assert from 'node:assert/strict';
import {coastPoles,createWorldData,createColliders,roadAt,terrainHeight} from '../island/data.js';
import {coastLine} from '../island/coast-line.js';

test('every coast pole stands on the outer bank with a matching solid, clear of traffic',()=>{
 const objects=createColliders(createWorldData()).filter(o=>o.id==='coast-pole');
 assert.equal(objects.length,coastPoles.length);
 for(const [i,{x,z,y,h}] of coastPoles.entries()){
  const road=roadAt(x,z);
  assert.ok(road.distance>road.width/2+1.8);
  assert.equal(y,terrainHeight(x,z));
  assert.deepEqual(objects[i],{x,z,w:.316,d:.316,y,h,id:'coast-pole'});
 }
});
test('conductors sag between consecutive insulators without dropping into the road',()=>{
 const wires=[],saddles=[];
 coastLine({box(){},add(_,x,y,z,r){if(r===.093)saddles.push([x,y+.055,z]);},
   rod(a,b,r){if(r===.022)wires.push([a,b]);}},coastPoles);
 const close=(p,q)=>p.every((v,j)=>Math.abs(v-q[j])<1e-6);
 assert.equal(wires.length,(coastPoles.length-1)*18);
 for(let i=0;i<wires.length;i+=6){
  const pin=i/6;
  assert.ok(close(wires[i][0],saddles[pin]));
  assert.ok(close(wires[i+5][1],saddles[pin+3]));
  for(let j=i;j<i+6;j++){
    if(j>i)assert.ok(close(wires[j-1][1],wires[j][0]));
    const [x,y,z]=wires[j][1];
    assert.ok(y-terrainHeight(x,z)>5.5);
  }
  assert.ok(wires[i+2][1][1]<(wires[i][0][1]+wires[i+5][1][1])/2-.5);
 }
});
