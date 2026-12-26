import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {terrainHeight,LANDMARKS} from '../island/data.js';
import {berthFerry,EAST_FERRY_X,ferryWaterline} from '../island/ferry-shell.js';

function build(){
  const kit={geometries:{},boxes:[],rods:[],add(...a){this.shell=a},box(...b){this.boxes.push(b)},rod(...r){this.rods.push(r)}};
  assert.equal(berthFerry(kit,T),EAST_FERRY_X);
  const [shape,x,y,z,w,h,d]=kit.shell;
  const g=kit.geometries[shape];
  g.scale(w,h,d).translate(x,y,z);
  return {kit,g};
}

test('hull and passenger deck close edge to edge, with the upper skin facing skyward',()=>{
  const {g}=build(),p=g.attributes.position,indices=g.index.array;
  const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i));
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=Array.from(indices.slice(i,i+3),k=>points[k]);
    const tri=new T.Triangle(a,b,c);
    assert.ok(tri.getArea()>.001);
    if(Math.min(a.y,b.y,c.y)>12.54)assert.ok(tri.getNormal(new T.Vector3()).y>.99);
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=u.toArray().join()+'>'+v.toArray().join();
      assert.ok(!edges.has(key));
      edges.set(key,true);
    }
  }
  for(const key of edges.keys())assert.ok(edges.has(key.split('>').reverse().join('>')),key);
  assert.ok(indices.length/3<650);
});

test('the ferry floats clear of the exposed bank and leaves the landing objective where it was',()=>{
  const {g,kit}=build(),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    assert.ok(x>1254&&p.getY(i)>terrainHeight(x,z));
  }
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y<.2&&Math.abs(g.boundingBox.max.y-12.55)<.001);
  assert.equal(kit.boxes.filter(([x,y,z,w,h])=>Math.abs(y-h/2-6.35)<.001&&Math.abs(y+h/2-11.14)<.001).length,14);
  const {x,z}=LANDMARKS.find(p=>p.id==='ferry');
  assert.deepEqual([x,z],[1180,300]);
});

test('foam follows both sides of the flared hull throughout the swell',()=>{
 const cuts=ferryWaterline();
 for(const [z,r] of [[-33,.032],[-30,.48],[-23,.9],[0,1],[29,.9],[32,.62]]){
  for(const wave of [-.1,.2,.5]){
   const t=(wave+1.5)/2.35,span=9.2+t*2.05,reach=.858+t*.062;
   const gap=(x,d)=>Math.max(...cuts.map(([a,b,c])=>a*Math.abs(x)/span+b*d/reach-c));
   for(const side of [-1,1]){
    assert.ok(Math.abs(gap(side*r*span,z*reach))<1e-6);
    assert.ok(gap(side*(r*span+2),z*reach)>.5);
   }
   assert.ok(gap(0,0)<-9);
  }
 }
});
