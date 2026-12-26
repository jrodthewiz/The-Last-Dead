import assert from 'node:assert/strict';
import test from 'node:test';
import {sedgeSprays} from '../island/leaf-sprays.js';

test('scanned verge plants stay within the old blade triangle budget and start underground',()=>{
 const g=sedgeSprays(),{position:p,uv,color}=g.attributes;
 assert.equal(g.index.count,44*3);
 assert.deepEqual(p.array,sedgeSprays().attributes.position.array);
 assert.ok(uv.array.every(x=>x>0&&x<1));
 for(let i=0;i<p.count;i+=4){
  assert.ok(p.getY(i)<0&&p.getY(i+1)<0);
  assert.ok(uv.getY(i)<uv.getY(i+2));
  assert.ok(color.getY(i)<color.getY(i+2));
  assert.ok(p.getY(i+2)>.04&&p.getY(i+2)<1.1);
 }
});
