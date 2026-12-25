import test from 'node:test';
import assert from 'node:assert/strict';
import {berthPallet} from '../island/authored-details.js';

const near=(a,b)=>Math.abs(a-b)<1e-6;

test('slatted pallets have open fork pockets and a continuous load path down to the quay',()=>{
  const wood=[];
  berthPallet({box(x,y,z,w,h,d,col,yaw,role){
    if(role===3)wood.push({x,y,z,w,h,d,yaw,base:y-h/2,top:y+h/2});
  },add(){}},0,0);
  const runners=wood.filter(p=>near(p.base,14.05));
  const deck=wood.filter(p=>near(p.top,14.34));
  assert.equal(runners.length,3);
  assert.equal(deck.length,8);
  for(const r of runners){
    const blocks=wood.filter(b=>near(b.x,r.x)&&near(b.base,r.top));
    assert.equal(blocks.length,3);
    const beam=wood.find(b=>b.d>=1.4&&near(b.x,r.x)&&blocks.every(p=>near(p.top,b.base)));
    assert.ok(beam&&deck.every(p=>near(p.base,beam.top)&&p.w/2>Math.abs(r.x)));
  }
  for(const x of [-.32,.32]){
    assert.ok(!wood.some(p=>p.base<14.22&&p.top>14.11&&Math.abs(p.x-x)<p.w/2+.09));
  }
  const foot=wood.find(p=>near(p.base,14.34));
  assert.ok(foot);
  const halfWidth=(Math.cos(foot.yaw)*foot.w+Math.sin(foot.yaw)*foot.d)/2;
  assert.ok(foot.x-halfWidth>-.75&&foot.x+halfWidth<.477-.26);
});
