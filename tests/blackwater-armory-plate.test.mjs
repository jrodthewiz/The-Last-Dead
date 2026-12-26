import test from 'node:test';
import assert from 'node:assert/strict';
import {itemIcon} from '../island/item-icons.js';
import {WEAPONS} from '../island/armory-state.js';

test('each ranged weapon has a unique, self-contained profile on the rack',()=>{
 const seen=new Set();
 for(const weapon of WEAPONS.filter(w=>!['melee','saw'].includes(w.kind))){
  const svg=itemIcon('weapon-'+weapon.id);
  assert.match(svg,/class="armory-plate"/,weapon.id);
  assert.equal((svg.match(/<path /g)||[]).length,4);
  assert.doesNotMatch(svg,/href=|<image|undefined|NaN/);
  assert.ok(!seen.has(svg),weapon.id);
  seen.add(svg);
 }
 assert.equal(seen.size,7);
 for(const id of ['dressing','weapon-pipe','weapon-chainsaw','weapon-constructor','ammo-carbine']){
  assert.match(itemIcon(id),/<svg/);
  assert.doesNotMatch(itemIcon(id),/armory-plate/);
 }
});
