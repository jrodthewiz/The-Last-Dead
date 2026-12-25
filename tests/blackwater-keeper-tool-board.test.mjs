import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData} from '../island/data.js';
import {interiorPlan} from '../island/interior-plan.js';
import {houseShell} from '../island/house-shell.js';
import {serviceToolGeometries} from '../island/keeper-tool-board.js';

test('the service board and its solid sit flush between rear windows with no tools across the glass',()=>{
 const b=createWorldData().buildings.find(b=>b.id==='lightkeeper');
 const {pieces,solids}=interiorPlan(b),wall=b.z-b.d/2+.2;
 const board=pieces.find(p=>p.role==='keeper-tool-board');
 assert.ok(Math.abs(board.z-board.d/2-wall)<1e-6);
 const hits=solids.filter(p=>Math.abs(p.z-wall)<.12);
 assert.equal(hits.length,1);
 for(const key of ['x','w','z','d','h'])assert.equal(hits[0][key],board[key]);
 const back=houseShell(b).windows.filter(w=>w.side===1);
 const shapes=serviceToolGeometries(T);
 for(const g of Object.values(shapes)){
  g.computeBoundingBox();
  assert.ok(g.attributes.position.count/3<600);
  assert.ok(Math.abs(g.boundingBox.min.z+.5)<1e-6&&Math.abs(g.boundingBox.max.z-.5)<1e-6);
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
 }
 const tools=pieces.filter(p=>p.z<wall+.21);
 assert.ok(tools.some(p=>p.shape==='service-saw'));
 assert.equal(tools.filter(p=>p.shape==='service-wrench').length,3);
 for(const p of tools){
  const halfWidth=shapes[p.shape]?.boundingBox.max.x*p.w||(p.shape==='dial'?p.w:p.w/2);
  for(const {u} of back)assert.ok(Math.abs(p.x-b.x-u)-halfWidth>.705,p.role||p.shape);
 }
 for(const g of Object.values(shapes))g.dispose();
});
