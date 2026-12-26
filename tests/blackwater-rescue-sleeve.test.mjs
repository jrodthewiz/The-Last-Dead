import test from 'node:test';
import assert from 'node:assert/strict';
import {oilskinShell} from '../island/rescue-sleeve.js';

test('cut oilskin closes with matching normals and no inverted rows on both hands',()=>{
  for(const side of [-1,1]){
    const g=oilskinShell(side);
    const {normal,position:p,uv,color}=g.attributes;
    const rows=g.parameters.points.length;
    assert.ok(g.index.count/3<5500);
    for(let i=0;i<p.count;i++){
      const k=i%rows;
      if(k)assert.ok(p.getY(i)>p.getY(i-1),'fold runs backwards '+i);
      assert.ok(color.getX(i)>.1&&color.getX(i)<=1.1);
      assert.ok(uv.getY(i)>=0&&uv.getY(i)<=1);
      if(i>=p.count-rows){
        for(const attribute of [p,normal]){
          for(const axis of ['getX','getY','getZ'])assert.ok(Math.abs(attribute[axis](i)-attribute[axis](k))<.00001);
        }
      }
    }
  }
});
