import test from 'node:test';
import assert from 'node:assert/strict';
import {shorePine,broadCrown} from '../island/coastal-canopy.js';
import {ExpeditionConnection} from '../island/coop-client.js';
import {createWorldData} from '../island/data.js';

test('crown meshes use finite surfaces with the secondary sprays last',()=>{
 const pine=shorePine(),crown=broadCrown();
 assert.equal(pine.userData.coreCount,84*3);
 assert.ok(pine.attributes.position.count<=336*3);
 for(const g of [pine,crown]){
  const {position,normal,uv}=g.attributes;
  assert.equal(position.count,normal.count);
  assert.equal(position.count,uv.count);
  for(let i=0;i<position.count;i++){
   assert.ok(Number.isFinite(position.getY(i)));
   assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.99);
   if(g===pine)assert.equal(uv.getY(i)<0,i>=pine.userData.coreCount);
  }
 }
 let undersides=0;
 for(let i=pine.userData.coreCount;i<pine.attributes.normal.count;i+=3)
  if(pine.attributes.normal.getY(i)<0)undersides++;
 assert.ok(undersides>=84);
 pine.computeBoundingBox();
 assert.ok(pine.boundingBox.min.y>2&&pine.boundingBox.max.y>13);
});

function host(){
 const rows=createWorldData().enemies.map(e=>[e.id,e.x,10,e.z,0,70,'idle',0,false]);
 const sent=[];
 const client=new ExpeditionConnection({packet:()=>({v:1,pose:{x:1},enemies:rows.map(r=>r.slice()),damage:9,ack:4})});
 client.role='host';
 client.peer={send:p=>{sent.push(p);return true},close(){}};
 return {client,rows,sent};
}
test('direct snapshots reconstruct all actors and preserve timing, progress and active rows',()=>{
 const {client,rows,sent}=host(),targets=new Map();
 let fullBytes=0,sentBytes=0;
 for(let i=0;i<36;i++){
  if(i===4)rows[1][5]=40;
  if(i===6)rows[1][6]='walk';
  if(i===9)rows[1][6]='idle';
  if(i===13)rows[2][8]=true;
  if(i===17)rows[2][8]=false;
  if(i===21)rows[1][6]='dead';
  if(i===24)rows.reverse();
  rows[0][6]='attack';rows[0][9]=.25;
  client.sendDirect();
  const p=sent.at(-1);
  assert.equal(p.ack,4);
  assert.equal(p.damage,9);
  assert.equal(p.net.tick,i+1);
  if(i%12===0)assert.equal(p.enemies.length,rows.length);
  assert.ok(p.enemies.some(r=>r[0]===rows[0][0]));
  for(const r of p.enemies)targets.set(r[0],r);
  for(const r of rows)assert.deepEqual(targets.get(r[0]),r);
  sentBytes+=JSON.stringify(p).length;
  fullBytes+=JSON.stringify({...p,enemies:rows}).length;
 }
 assert.ok(sentBytes<fullBytes*.4);
 assert.equal(client.networkPacket().enemies.length,rows.length);
});
test('direct failures, reconnect and guest events never depend on a missing snapshot',()=>{
 const {client,rows,sent}=host(),peer=client.peer;
 client.sendDirect();client.sendDirect();assert.equal(sent.at(-1).enemies.length,0);
 client.peer={send:()=>false};
 assert.equal(client.sendDirect(),false);
 client.peer=peer;client.sendDirect();assert.deepEqual(sent.at(-1).enemies,rows);
 client.resetDirect();client.peer=peer;client.sendDirect();assert.deepEqual(sent.at(-1).enemies,rows);
 client.role='guest';client.packet=()=>({events:[{id:1,kind:'noise'}]});
 client.sendDirect();assert.deepEqual(sent.at(-1).events,[{id:1,kind:'noise'}]);
});

test('an intervening HTTP pose cannot strand a guest on a temporary animation',()=>{
 for(const late of [true,false]){
  const {client,rows,sent}=host(),guest=new ExpeditionConnection();
  guest.receivedTick=-1;
  client.sendDirect();assert.ok(guest.acceptPacket(sent[0]));
  rows[0][6]='walk';const relay=client.networkPacket();
  if(!late)assert.ok(guest.acceptPacket(relay));
  rows[0][6]='idle';client.sendDirect();
  assert.ok(guest.acceptPacket(sent.at(-1)));
  if(late)assert.equal(guest.acceptPacket(relay),false);
  assert.deepEqual(guest.remote.enemies,rows);
 }
});

test('a rejected guest action gets authoritative health with the acknowledgement',()=>{
 const {client,rows,sent}=host();
 client.sendDirect();client.sendDirect();
 assert.equal(sent.at(-1).enemies.length,0);
 const before=client.packet;
 client.packet=()=>({...before(),ack:5});
 client.sendDirect();
 assert.equal(sent.at(-1).ack,5);
 assert.deepEqual(sent.at(-1).enemies,rows);
});

test('coastal rain uses one reusable additive batch, preserving roof exclusion and advancing in time',async()=>{
 const {createCoastalRain}=await import('../island/coastal-rain.js');
 const {Scene,AdditiveBlending}=await import('../vendor/three.module.js');
 const {roomLight}=await import('../island/room-light.js');
 const scene=new Scene(),rain=createCoastalRain(scene);
 const {material:m,geometry:g}=rain.mesh;
 assert.equal(scene.children.length,1);
 assert.equal(g.instanceCount,5100);
 assert.equal(m.uniforms.uRoomBox,roomLight.uRoomBox);
 assert.equal(m.uniforms.uRoomHeight,roomLight.uRoomHeight);
 assert.equal(m.forceSinglePass,true);
 assert.equal(m.blending,AdditiveBlending);
 assert.equal(m.depthWrite,false);
 const matrix=g.attributes.aOff;
 rain.update(66.5);
 assert.equal(m.uniforms.uTime.value,66.5);
 assert.equal(g.attributes.aOff,matrix);
 m.dispose();g.dispose();
});
