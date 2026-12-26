import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData} from '../island/data.js';
import {fitRescueStation} from '../island/rescue-station.js';
import {createRoomLight} from '../island/room-light.js';
import {Vector4} from '../vendor/three.module.js';

test('the station fits the existing trim without crossing window and doorway openings',()=>{
  const data=createWorldData(),b=data.buildings.find(h=>h.id==='arrival-house');
  const lamps=[];
  let count=0;
  const inside=(x,y,z,w,h,d)=>{
    count++;
    const u=Math.abs(x-b.x),v=Math.abs(z-b.z),bottom=y-b.baseY-h/2;
    assert.ok(u+w/2<=b.w/2&&v+d/2<=b.d/2);
    if(bottom<2.40&&v+d/2>b.d/2-.6&&z>b.z)assert.ok(u-w/2>=1.5);
    if(bottom<2.40&&y+h/2>b.baseY+1.05){
      assert.ok(v>b.d/2-.6&&z>b.z&&u+w/2<4.85&&u-w/2>1.6);
    }
  };
  fitRescueStation({box:inside,rod:(a,b,r)=>{for(const p of [a,b])inside(...p,2*r,2*r,2*r);},
    add:(shape,x,y,z,r,h,s,color,rotation,q,role)=>{
      inside(x,y,z,2*r,h,2*s);
      if(role===16)lamps.push([x-b.x,y-b.baseY,z-b.z].map(v=>+v.toFixed(2)));
    }},b);
  assert.ok(count>100);
  assert.deepEqual(lamps,[[-3.14,2.53,-2.16],[3.14,2.53,2.16]]);
  const u={uRoomBox:{value:new Vector4()},uRoomHeight:{value:new Vector4()},uRoomMood:{value:new Vector4()}};
  const update=createRoomLight([b],u);
  update(b);assert.equal(u.uRoomMood.value.y,1);
  update({x:b.x+30,z:b.z});assert.equal(u.uRoomMood.value.y,0);
});
