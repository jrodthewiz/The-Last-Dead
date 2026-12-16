import test from 'node:test';
import assert from 'node:assert/strict';
import {SpatialGrid,createColliders,createWorldData,groundHeight,SPAWN} from '../island/data.js';
import {updateEnemies} from '../island/actors.js';
import {SURVIVORS,survivorResponse} from '../island/survivor-roles.js';
import {hearNoise} from '../island/enemy-behavior.js';

test('patrols and roadside courier have clear footing and keep arrival safe',()=>{
 const data=createWorldData(),grid=new SpatialGrid(createColliders(data));
 const courier=SURVIVORS.find(p=>p.id==='nell');
 assert.equal(data.enemies.length,48);
 assert.equal(new Set(data.enemies.map(e=>e.id)).size,48);
 for(const {x,z} of [...data.enemies.slice(30),courier]){
  const y=groundHeight(x,z);
  assert.ok(y>2 && !grid.blocked(x,z,y,.65));
 }
 for(const e of data.enemies){
  assert.ok(Math.hypot(e.x-SPAWN.x,e.z-SPAWN.z)>40);
  assert.ok(Math.hypot(e.x-courier.x,e.z-courier.z)>35);
 }
 assert.notEqual(survivorResponse(courier,{relays:[]}),survivorResponse(courier,{relays:['lighthouse']}));
});

test('infected reaching a noise pause and scan without tracking an unseen player',()=>{
 const grid=new SpatialGrid([]);grid.floorAt=()=>14;
 const e={id:'test',x:500,z:0,phase:1,alive:true,home:{x:500,z:0},hit:0,notice:0,
  cooldown:0,navTimer:0,path:[],attackTimer:0,actions:{},state:'',mixer:{update(){}},
  root:{position:{y:14,set(){}},rotation:{y:0}}};
 hearNoise([e],500,0,20);
 for(let i=0;i<45;i++)updateEnemies([e],{x:550,y:14,z:0},grid,1/60,i/60,assert.fail);
 assert.deepEqual(e.lastKnown,{x:500,z:0});
 assert.equal(e.x,500);assert.equal(e.z,0);
 assert.ok(Math.abs(e.root.rotation.y)>.01);
});
