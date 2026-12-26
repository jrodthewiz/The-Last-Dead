import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {leafLayers,sprayGeometry} from '../island/leaf-sprays.js';
import {coastalTrunk} from '../island/coastal-canopy.js';
import {canopyCover} from '../island/tidal-air.js';
import {sedgePatch,meadowPatch} from '../island/visual-details.js';

test('paired pine sprays share one root on the bent leader',()=>{
  const p=sprayGeometry('pine').attributes.position;
  for(let i=0;i<p.count;i+=8){
    const centre=(axis,j)=>(p[axis](j)+p[axis](j+1))*.5;
    const y=centre('getY',i);
    const t=Math.min(1,Math.max(0,(y-2)/4.8));
    for(const j of [i,i+4]){
      assert.ok(Math.abs(centre('getX',j)-.34*t*t*(3-2*t))<1e-5);
      assert.ok(Math.abs(centre('getZ',j))<1e-5);
      assert.ok(Math.abs(centre('getY',j)-y)<1e-5);
    }
  }
});

test('distant pines cover all sides of each height band without exceeding 80 triangles',()=>{
  const g=sprayGeometry('pine',true),p=g.attributes.position;
  assert.ok(g.index.count<=80*3);
  const bands=Array.from({length:3},()=>new Set());
  for(let i=0;i<p.count;i+=4){
    const delta=axis=>p[axis](i+2)+p[axis](i+3)-p[axis](i)-p[axis](i+1);
    const azimuth=Math.atan2(delta('getZ'),delta('getX'));
    bands[Math.floor(3*i/p.count)].add(Math.floor(azimuth/(Math.PI/2)));
  }
  assert.deepEqual(bands.map(b=>b.size),[4,4,4]);
});

test('sedge heads are sparse and root vertices stay out of the straw tint',()=>{
  const {position,uv}=sedgePatch().attributes;
  assert.equal(position.count,uv.count);
  let heads=0;
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<0)assert.equal(uv.getY(i),0);
    if(uv.getY(i)>.9)heads++;
  }
  assert.ok(heads>0 && heads<position.count/6);
});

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

test('sprays cull to active trees and reappear at either end of a tile',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  const scene=new T.Scene(),layers=leafLayers(scene,{value:0});
  const source=new T.InstancedMesh(coastalTrunk(),new T.MeshBasicMaterial(),2);
  for(let i=0;i<2;i++){
    source.setMatrixAt(i,new T.Matrix4().makeTranslation(i*210,0,0));
    source.setColorAt(i,new T.Color(0x678549));
  }
  source.computeBoundingSphere();
  assert.equal(layers.add('pine',source),2);
  const [near,far]=scene.children;
  for(const x of [0,210,1200,0]){
    layers.update(new T.Vector3(x,2,0));
    assert.equal(near.visible,x!==1200);
    assert.equal(far.visible,x!==1200);
    if(x===1200)continue;
    assert.equal(near.count,1);
    assert.equal(far.count,1);
    assert.ok(near.boundingSphere.containsPoint(new T.Vector3(x,6,0)));
    assert.ok(far.boundingSphere.containsPoint(new T.Vector3(210-x,6,0)));
    assert.ok(near.boundingSphere.radius<source.boundingSphere.radius);
  }
});

test('windward pine forks droop below their paired boughs without extra cards',()=>{
 const g=sprayGeometry('pine'),{position:p,color:c}=g.attributes;
 const centre=(i,k)=>.5*(p.getY(i+k)+p.getY(i+k+1));
 const fall=[];
 let shelves=0;
 for(let i=0;i<p.count;i+=8){
  fall.push(centre(i,2)-centre(i,0));
  if(Math.abs(p.getY(i+3)-p.getY(i+2))<.05)shelves++;
  assert.ok(centre(i,6)<centre(i,2));
  assert.ok(c.getX(i+2)>c.getX(i));
 }
 assert.ok(fall.slice(0,20).every(y=>y<0));
 assert.ok(fall.slice(-20).filter(y=>y>0).length>11);
 assert.ok(shelves<2);
 assert.equal(g.index.count,328*3);
});

test('each flowering stem stays connected from buried root through the same moving knee',()=>{
 const {position:p,uv}=meadowPatch().attributes;
 const same=(i,j)=>['getX','getY','getZ'].every(k=>p[k](i)===p[k](j))&&uv.getY(i)===uv.getY(j);
 let stems=0;
 for(let i=0;i<p.count;i+=6){
  for(let j=0;j<3;j++)assert.ok(same(i+j,i+5-j));
  if(uv.getY(i+2)<.9)continue;
  assert.ok(same(i,i-6)&&same(i+1,i-4));
  assert.ok(same(i-6,i-10)&&same(i-5,i-11));
  assert.ok(p.getY(i-12)<0&&p.getY(i-11)<0);
  stems++;
 }
 assert.equal(stems,7);
 assert.ok(p.count<=140*3);
});
