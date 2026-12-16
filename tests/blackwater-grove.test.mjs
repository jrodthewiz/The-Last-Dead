import test from 'node:test';
import assert from 'node:assert/strict';
import {sprayGeometry} from '../island/leaf-sprays.js';
import {coastalTrunk} from '../island/coastal-canopy.js';
import {canopyCover} from '../island/tidal-air.js';

test('terminal sprays are repeatable, bounded, and rooted at v=0',()=>{
  for(const [kind,budget] of [['pine',328],['crown',120],['fern',14]]){
    const g=sprayGeometry(kind);
    const {position,uv,color}=g.attributes;
    assert.deepEqual(position.array,sprayGeometry(kind).attributes.position.array);
    assert.ok(g.index.count>0 && g.index.count<=budget*3);
    assert.ok(position.array.every(Number.isFinite));
    assert.equal(position.count,color.count);
    assert.equal(position.count,uv.count);
    for(let i=0;i<position.count;i++)assert.equal(uv.getY(i),Number(i%4>=2));
  }
});

test('root flare crosses ground and narrows toward a continuous leader',()=>{
  const g=coastalTrunk();
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y<0 && g.boundingBox.max.y>8);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const widths=new Map();
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(!widths.has(y))widths.set(y,[]);
    widths.get(y).push(p.getX(i));
  }
  const span=y=>Math.max(...widths.get(y))-Math.min(...widths.get(y));
  assert.ok(span(g.boundingBox.min.y)>3*span(g.boundingBox.max.y));
});

test('canopy rustle fades at the edge and saturates under clustered trees',()=>{
  const tree={x:0,z:0,scale:1};
  assert.equal(canopyCover(tree,[]),0);
  assert.equal(canopyCover({x:14,z:0},[tree]),0);
  assert.ok(canopyCover({x:7,z:0},[tree])<canopyCover(tree,[tree]));
  assert.equal(canopyCover(tree,[tree,tree]),1);
});
