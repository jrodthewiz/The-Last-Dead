import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {layFieldFind} from '../island/loot-visuals.js';
import {CACHE_TOP,CACHE_ORIGIN} from '../island/transit-case.js';

test('visible copied parts lie on the padded lid with their smallest axis vertical',()=>{
 for(const dims of [[.4,1.8,.22],[.38,.26,1.36],[1.7,.31,.77]]){
  const source=new T.Group();
  source.position.set(.02,-.6,1.7);
  const body=new T.Mesh(new T.BoxGeometry(...dims)),hidden=body.clone();
  hidden.visible=false;hidden.position.set(-9,31,15);source.add(body,hidden);
  const holder=layFieldFind(source);
  holder.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(body,true);
  assert.ok(Math.abs(b.min.y+CACHE_ORIGIN-CACHE_TOP)<1e-6);
  assert.ok(Math.max(Math.abs(b.min.x),Math.abs(b.max.x))<=.55001);
  assert.ok(Math.max(Math.abs(b.min.z),Math.abs(b.max.z))<=.21101);
  assert.ok(b.max.y-b.min.y<b.max.z-b.min.z);
  assert.ok(holder.matrixWorld.determinant()>0);
 }
});

test('posed field bounds include each visible instance only once',()=>{
 const part=new T.InstancedMesh(new T.BoxGeometry(.2,.18,.25),new T.MeshBasicMaterial(),3);
 for(let i=0;i<3;i++)part.setMatrixAt(i,new T.Matrix4().makeTranslation(i<2?i*.9:25,.3,0));
 part.count=2;
 const holder=layFieldFind(part);
 holder.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(part);
 assert.ok(Math.abs(bounds.min.y+CACHE_ORIGIN-CACHE_TOP)<1e-6);
 assert.ok(Math.abs(bounds.max.x-.55)<1e-6);
});
