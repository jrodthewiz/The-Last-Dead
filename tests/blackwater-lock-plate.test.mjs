import test from 'node:test';
import assert from 'node:assert/strict';
import {createOssuary,animateOssuary} from '../weapon-ossuary.js';
import {batchStaticWeaponMeshes} from '../weapon-batching.js';
import {finishExpeditionSteel} from '../island/breach-presentation.js';

test('the lock plate stays behind the moving drum and leaves both sight lines open',()=>{
 const model=createOssuary(),m=model.userData.ossuary;
 const parent=m.parts.receiver;
 finishExpeditionSteel([model]);
 for(const side of [-1,1]){
   const dot=model.getObjectByName('notch-dot-'+side);
   assert.ok(Math.abs(dot.position.x)-dot.geometry.parameters.radiusTop>=.0225);
   assert.ok(dot.position.y+dot.geometry.parameters.radiusTop<.2235);
 }
 const centre=parent.getObjectByName('pivot-bushing');
 assert.equal(centre.material,m.materials.brass);
 assert.ok(centre.position.z>.302);
 const drum=m.cylinder,hammer=m.parts.hammer;
 batchStaticWeaponMeshes(model);
 animateOssuary(model,1,0,.016);
 assert.equal(m.cylinder,drum);
 assert.equal(m.parts.hammer,hammer);
 assert.ok(drum.rotation.z>.9&&hammer.rotation.x<0);
 assert.equal(parent.rotation.x,0);
});
