import test from 'node:test';
import assert from 'node:assert/strict';
import {ferryPier} from '../island/ferry-pier.js';
import {terrainHeight} from '../island/data.js';

test('pile caps bear against the landing slab and piles penetrate the bank',()=>{
  const boxes=[],rods=[];
  ferryPier({box:(...b)=>boxes.push(b),rod:(...r)=>rods.push(r)});
  const caps=boxes.filter(b=>b[5]>23);
  assert.equal(caps.length,4);
  for(const [x,y,,w,h] of caps){
    assert.ok(Math.abs(y+h/2-12)<1e-6);
    const piles=rods.filter(([a,b,r])=>a[0]===x&&r===.52);
    assert.equal(piles.length,4);
    for(const [a,b] of piles){
      assert.ok(a[1]<terrainHeight(a[0],a[2]));
      assert.ok(b[1]>a[1]&&Math.abs(b[1]-y+h/2)<1e-6);
    }
  }
});

test('both mooring lines are continuous, outside the boarding lane and clear of the deck edges',()=>{
  const lines=[];
  ferryPier({box(){},rod:(a,b,r)=>{if(r===.068)lines.push([a,b]);}});
  for(const s of [-1,1]){
    const segments=lines.filter(([a])=>(a[2]-300)*s>0);
    assert.equal(segments.length,10);
    for(let i=0;i<segments.length;i++){
      const [a,b]=segments[i];
      if(i)assert.deepEqual(a,segments[i-1][1]);
      for(const p of [a,b]){
        assert.ok(Math.abs(300-p[2])>10);
        if(p[0]<1254)assert.ok(p[1]>14);
        if(p[0]>1269.2)assert.ok(p[1]>12.55);
      }
    }
    assert.ok(segments[5][0][1]<segments.at(-1)[1][1]);
  }
});
