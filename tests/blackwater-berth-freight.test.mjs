import test from 'node:test';
import assert from 'node:assert/strict';
import {berthPallet,berthDrum} from '../island/authored-details.js';

import {berthContainers} from '../island/berth-containers.js';
import {quayShadowMesh} from '../island/berth-contact.js';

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

test('drum shell and plugs fit their supports and share a closed rolled profile',()=>{
  const parts=[],kit={geometries:{},add(shape,x,y,z,r,h,d){parts.push({shape,x,y,z,r,h,d});}};
  for(const [floor,radius,height] of [[14.05,.306,.9],[14.34,.26,.88],[14.595,.36,.75]]){
    const existing=kit.geometries['berth-drum'];
    parts.length=0;
    berthDrum(kit,0,floor,0,radius,height,0x7d4537,.47);
    const g=kit.geometries['berth-drum'];
    if(existing)assert.equal(g,existing);
    g.computeBoundingBox();
    const [shell,...plugs]=parts;
    assert.equal(shell.shape,'berth-drum');
    assert.ok(near(g.boundingBox.min.y*height+shell.y,floor));
    assert.ok(near(g.boundingBox.max.y*height+shell.y,floor+height));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.ok(g.parameters.points.some(p=>p.x===0&&p.y>.45),'closed recessed lid');
    assert.equal(plugs.length,4);
    for(const p of plugs){
      assert.ok(Math.hypot(p.x,p.z)+p.r<radius*.9);
      assert.ok(p.y-p.h/2>=floor+.97*height&&p.y+p.h/2<=floor+height+.002);
    }
  }
});

test('only supported cargo casts a quay contact, with upward faces and a transparent edge',()=>{
  const kit={geometries:{},box(){},add(){}};
  berthContainers(kit);
  assert.equal(kit.quayContacts.length,6,'the upper course has no second ground shadow');
  assert.equal(kit.quayContacts.filter(c=>c.floor===14.7).length,1);
  berthPallet(kit,1175,214);
  assert.equal(kit.quayContacts.length,10,'three skids and a softer deck shadow');
  berthDrum(kit,1175.477,14.34,214.35,.26,.88,0x7d4537,.45,true);
  assert.equal(kit.quayContacts.length,10,'a round decal would hover across the slat gaps');
  berthDrum(kit,1166.56,14.05,212.9,.306,.9,0x8b4c39);
  assert.equal(kit.quayContacts.length,11);
  const m=quayShadowMesh(kit.quayContacts),g=m.geometry;
  const {position:p,color}=g.attributes;
  assert.equal(m.material.depthWrite,false);
  assert.equal(m.material.transparent,true);
  assert.equal(p.count,color.count);
  const index=g.index.array;
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    const area=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
    assert.ok(area>0,'reversed or degenerate triangle');
    assert.ok(p.getY(a)===p.getY(b)&&p.getY(a)===p.getY(c));
  }
  assert.equal(color.getW(p.count-1),0);
  assert.ok(color.getW(0)>.5&&color.getW(0)<1);
  g.dispose();m.material.dispose();
});
