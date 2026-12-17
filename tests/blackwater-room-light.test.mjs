import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector4} from '../vendor/three.module.js';
import {createRoomLight} from '../island/room-light.js';

test('room spill follows the nearest accessible shell and fades before switching',()=>{
 const box=new Vector4(),height=new Vector4();
 const room={x:0,z:0,w:14,d:10,baseY:20,enterable:true};
 const update=createRoomLight([room,{...room,x:24,id:'building-54',interiorHeight:6.8},
   {...room,x:48,enterable:false}],{uRoomBox:{value:box},uRoomHeight:{value:height}});
 update({x:0,z:0});
 assert.deepEqual(box.toArray(),[0,0,7,5]);
 assert.deepEqual(height.toArray(),[20,3.4,0,1]);
 update({x:11,z:0});assert.ok(height.w>0&&height.w<1);
 update({x:12,z:0});assert.equal(height.w,0);
 update({x:24,z:0});assert.deepEqual(height.toArray(),[20,6.8,1,1]);
 update({x:48,z:0});assert.equal(height.w,0);
});
