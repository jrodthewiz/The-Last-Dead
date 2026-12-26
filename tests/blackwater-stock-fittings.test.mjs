import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreach} from '../weapon-breach.js';
import {createRifle} from '../weapon-rifles.js';
import {fitWorkshopHardware} from '../island/workshop-hardware.js';

test('stock details reuse the real model materials and follow the correct assemblies',()=>{
 const b=createBreach().userData.breach,c=createRifle({variant:'carrion'}).userData.rifle,m=createRifle({variant:'mourning'}).userData.rifle;
 fitWorkshopHardware(b,c,m);
 for(const [model,part,prefix,limit] of [[b,'stock','breach-heel',.712],[c,'rear-brace','comb-0',.59],[m,'wood-stock','mourning-heel',.747],[m,'bolt-carrier','indicator',.216]]){
  const parent=model.parts[part],hardware=parent.children.filter(o=>o.name.startsWith('workshop-'));
  assert.ok(hardware.some(o=>o.name==='workshop-'+prefix));
  const names=new Set();
  for(const o of hardware){
   assert.ok(Object.values(model.materials).includes(o.material));
   assert.ok(!names.has(o.name));
   names.add(o.name);
   o.updateMatrix();o.geometry.computeBoundingBox();
   const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrix);
   assert.ok(!box.isEmpty()&&box.min.z>0&&box.max.z<limit,o.name);
   assert.ok(box.max.y<.292&&box.min.y>-.25,o.name);
  }
 }
});
