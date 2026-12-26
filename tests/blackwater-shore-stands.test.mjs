import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldData,createColliders,SpatialGrid,clearShoreTrunk,roadAt,terrainHeight} from '../island/data.js';
import {accessReserved} from '../island/access-plan.js';

test('the coastal stands are rooted, reproducible and clear of player routes and spawns',()=>{
 const data=createWorldData(),group=data.trees.filter(t=>t.shoreStand);
 assert.ok(group.length>32&&group.length<150,String(group.length));
 assert.deepEqual(createWorldData().trees.filter(t=>t.shoreStand),group);
 const grid=new SpatialGrid(createColliders(data));
 for(const t of group){
  const {distance,width}=roadAt(t.x,t.z);
  assert.equal(t.y,terrainHeight(t.x,t.z));
  assert.ok(distance>=width*.5+5.9);
  assert.ok(!accessReserved(data.accessPaths,t.x,t.z,3));
  for(const e of data.enemies)assert.ok(Math.hypot(e.x-t.x,e.z-t.z)>=6);
  const state={x:t.x,y:t.y,z:t.z};
  assert.ok(grid.blocked(state.x,state.z,state.y));
  clearShoreTrunk(state,data,grid);
  assert.equal(grid.blocked(state.x,state.z,state.y),false);
  assert.ok(Math.hypot(state.x-t.x,state.z-t.z)<4);
  const next={...state};clearShoreTrunk(next,data,grid);assert.deepEqual(next,state);
 }
});
