import test from 'node:test';
import assert from 'node:assert/strict';
import {forestTransmission} from '../island/forest-light.js';

test('tree shade is fixed to each trunk and projects away from the sky key',()=>{
 const tree={x:-400,z:121,scale:1.3,kind:'pine'};
 const map=forestTransmission([tree,{...tree,x:220,urban:true}]);
 const {width:w,height:h,data}=map.image;
 const read=(x,z,k)=>data[2*(Math.floor((x+1280)*w/2560)+w*Math.floor((z+896)*h/1792))+k];
 assert.ok(read(-400,121,0)>224);
 assert.ok(read(-392,116,1)>120);
 assert.equal(read(-408,126,1),0);
 assert.equal(read(220,121,0),0);
 assert.ok(data.byteLength<6*1024*1024);
 map.dispose();
});
