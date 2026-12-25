import test from 'node:test';
import assert from 'node:assert/strict';
import {berthLoads,berthContainers} from '../island/berth-containers.js';

function measure(){
  const parts=[];
  berthContainers({
    box(x,y,z,w,h,d,color,yaw){parts.push({x,y,z,w,h,d,color,yaw});},
    add(shape,x,y,z,r,h,rz,color,yaw){
      assert.equal(shape,'cylinder');
      parts.push({x,y,z,w:r*2,h,d:rz*2,color,yaw,bar:true});
    }
  });
  return parts;
}

test('container corner castings carry the upper load at the roof, clear of the lower doors',()=>{
  const parts=measure();
  const corners=parts.filter(p=>p.w===.172&&p.h===.152&&Math.abs(p.x-1160)<1.3);
  const rows=[14.126,16.574,16.726,19.174].map(y=>corners.filter(p=>Math.abs(p.y-y)<1e-6));
  for(const row of rows)assert.equal(row.length,4);
  for(const bottom of rows[2]){
    const top=rows[1].find(p=>p.x===bottom.x&&p.z===bottom.z);
    assert.ok(top&&Math.abs((top.y+top.h/2)-(bottom.y-bottom.h/2))<1e-6);
  }
  assert.ok(parts.every(p=>p.y-p.h/2>=14.05-1e-6));
});

test('all folded ribs and four lock rods stay seated in each rotated frame',()=>{
  const parts=measure();
  for(const [cx,cz,,yaw,course] of berthLoads){
    const deck=cx===1201&&cz===188?14.70:14.05;
    const cy=deck+2.6*(course+.5),c=Math.cos(yaw),s=Math.sin(yaw);
    const local=parts.filter(p=>p.yaw===yaw&&Math.abs(p.y-cy)<1e-6).map(p=>({
      ...p,u:(p.x-cx)*c-(p.z-cz)*s,v:(p.x-cx)*s+(p.z-cz)*c
    })).filter(p=>Math.abs(p.u)<1.3&&Math.abs(p.v)<3.2);
    const supports=parts.filter(p=>p.w===.172&&p.h===.152&&Math.abs(p.x-cx)<1.5
      &&Math.abs(p.z-cz)<3.1&&Math.abs(p.y-p.h/2-(deck+course*2.6))<1e-6);
    assert.equal(supports.length,4,'four castings must sit on the supporting deck or roof');
    const rods=local.filter(p=>p.bar),ribs=local.filter(p=>p.w===2.47);
    assert.equal(rods.length,4);
    assert.ok(rods.every(p=>Math.abs(p.v-3.064)<1e-6&&Math.abs(p.u)<.9));
    assert.equal(ribs.length,18);
    assert.ok(ribs.every(p=>Math.abs(p.u)<1e-6&&Math.abs(p.v)+p.d/2<2.9));
  }
  for(const p of parts){
    assert.ok([p.x,p.y,p.z,p.w,p.h,p.d,p.yaw].every(Number.isFinite));
    assert.ok(p.w>0&&p.h>0&&p.d>0);
    // Nothing projects above the roof of either course.
    const onPlatform=p.x>=1176&&p.x<=1204&&Math.abs(p.z-170)<22.5;
    const base=onPlatform?14.70:p.y>16.65?16.65:14.05;
    assert.ok(p.y+p.h/2<=base+2.6+1e-6&&p.y-p.h/2>=base-1e-6);
  }
});
