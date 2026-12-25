import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createWorldData,effectFloorHeight} from '../island/data.js';
import {supportHeight} from '../island/simulation.js';
import {weaponCaches} from '../island/armory-state.js';
import {updateWeaponFinds} from '../island/field-weapon-batches.js';
import {CACHE_TOP,transitCaseFactory} from '../island/transit-case.js';

test('all ten cases follow the rendered floor at their four skids and hide as one pickup',()=>{
 const data=createWorldData(),factory=transitCaseFactory(),floor=(x,z)=>effectFloorHeight(x,z,supportHeight(data,x,z));
 const finds=weaponCaches(data).map(p=>({...p,mesh:factory(p,floor)}));
 assert.equal(finds.length,10);
 for(const p of finds){
  p.mesh.updateMatrixWorld(true);
  const [shell,contact]=p.mesh.children;
  assert.equal(p.mesh.children.length,2);
  assert.equal(shell.geometry,finds[0].mesh.children[0].geometry);
  assert.equal(contact.material,finds[0].mesh.children[1].material);
  assert.ok(Math.abs(shell.geometry.boundingBox.max.y-CACHE_TOP)<1e-6);
  assert.ok(Math.abs(shell.geometry.boundingBox.min.y)<1e-6);
  for(const x of [-.59,.59])for(const z of [-.2,.2]){
   const foot=new T.Vector3(x,0,z).applyMatrix4(shell.matrixWorld);
   assert.ok(Math.abs(foot.y-floor(foot.x,foot.z))<.004,p.weapon+' skid exceeds 4 mm');
  }
  updateWeaponFinds(finds,{collected:[]},p.mesh.position);
  assert.equal(p.mesh.visible,true);
  updateWeaponFinds(finds,{collected:[p.id]},p.mesh.position);
  assert.equal(p.mesh.visible,false);
 }
});
