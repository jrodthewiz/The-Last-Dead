import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {carveStock,walnutStock} from '../island/walnut-stock.js';

test('one filtered timber map spans both stock faces and returns around the top',()=>{
 const map=walnutStock();
 assert.equal(map,walnutStock());
 assert.equal(map.colorSpace,T.SRGBColorSpace);
 assert.equal(map.generateMipmaps,true);
 assert.ok(map.image.data.byteLength<512*1024);
 const g=new T.BoxGeometry(.087,.155,.85).translate(0,-.035,-.035);
 const p=g.attributes.position,uv=carveStock(g).attributes.uv;
 const seen=new Map();
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].join(',');
  const value=[uv.getX(i),uv.getY(i)];
  assert.ok(value.every(x=>x>0&&x<1));
  if(seen.has(key))assert.deepEqual(value,seen.get(key));
  seen.set(key,value);
 }
 assert.equal(seen.size,8);
});
