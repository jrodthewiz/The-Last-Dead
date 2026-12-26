import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {craftBandage,openStash,packCount,previewLoot,transferLoot} from '../island/backpack.js';
import {freshState,readSave,writeSave} from '../island/simulation.js';
import {SpatialGrid} from '../island/data.js';
import {canReachBench} from '../island/interaction-target.js';
import {actorDepthPass} from '../island/skin-shadow.js';
import {createViewBatches} from '../island/sun-casters.js';
import {batchFieldCases} from '../island/field-cases.js';

test('camera turns restore only uncollected supply cases and their contact shadows',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.1,50);
  const cases=batchFieldCases(scene,[-5,5].map(z=>({id:z,type:'medkit',x:0,z})),()=>0);
  function facing(yaw,count){
    camera.rotation.y=yaw;camera.updateMatrixWorld(true);
    cases.update(camera);
    assert.ok(cases.meshes.length>=2);
    for(const m of cases.meshes){
      assert.equal(m.count,count);
      assert.equal(m.visible,count>0);
    }
  }
  facing(0,1);
  cases.sync([-5]);
  facing(0,0);facing(Math.PI,1);facing(0,0);
  cases.sync([]);facing(0,1);
});

test('a downhill workbench is reachable from either side, never through a wall',()=>{
  const b={x:0,y:11.15,z:0,w:1.72,h:1.76,d:1.56};
  const s={x:0,y:10.35,z:2,yaw:0};
  const grid=new SpatialGrid([b]);
  assert.ok(canReachBench(s,b,grid));
  assert.ok(canReachBench({...s,z:-2,y:12,yaw:Math.PI},b,grid));
  assert.ok(!canReachBench({...s,yaw:Math.PI},b,grid));
  assert.ok(!canReachBench({...s,z:3},b,grid));
  const wall={x:0,y:10,z:1.25,w:3,h:3,d:.15};
  assert.ok(!canReachBench(s,b,new SpatialGrid([b,wall])));
});

test('bench crafting frees a slot in a full pack and partial loot survives a save',()=>{
  const s=freshState(),stash={id:'stash-workshop',loot:{beer:3}};
  Object.assign(s.backpack.items,{cloth:4,antiseptic:2,scrap:18});
  openStash(s,stash);
  assert.equal(transferLoot(s,stash,'beer'),0);
  assert.ok(craftBandage(s,true));
  assert.equal(packCount(s),23);
  assert.equal(s.backpack.items.bandage,2);
  assert.deepEqual(previewLoot(s,stash).packed,[{id:'beer',count:1}]);
  assert.equal(transferLoot(s,stash,'beer'),1);
  const store={setItem(k,v){this[k]=v;},getItem(k){return this[k];}};
  assert.ok(writeSave(store,s));
  const next=readSave(store);
  assert.equal(openStash(next,stash).beer,2);
  assert.ok(craftBandage(next));
  assert.equal(next.backpack.items.bandage,3);
  assert.equal(craftBandage(next,true),false);
  assert.equal(transferLoot(next,stash,'beer'),2);
  assert.equal(packCount(next),24);
});

test('paired depth restores the original bounds, geometry and caster flags',()=>{
  const model=new T.Group(),skin=new T.Skeleton([new T.Bone()]);
  const parts=[0,1,2].map(i=>{
    const g=new T.BoxGeometry();g.clearGroups();
    const n=g.attributes.position.count;
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(n*4),4));
    const w=new T.Float32BufferAttribute(new Float32Array(n*4),4);
    for(let j=0;j<n;j++)w.setX(j,1);
    g.setAttribute('skinWeight',w);
    const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({side:i===2?T.FrontSide:T.DoubleSide}));
    mesh.bind(skin,new T.Matrix4());mesh.castShadow=true;model.add(mesh);
    mesh.boundingSphere=new T.Sphere(new T.Vector3(i,0,0),1);
    return mesh;
  });
  const [a,b,c]=parts,g=a.geometry,bounds=a.boundingSphere;
  const pass=actorDepthPass([{model,opaque:parts}]);
  pass.begin();
  assert.equal(a.geometry.index.count,g.index.count*2);
  assert.ok(a.boundingSphere.radius>=1.5);
  assert.equal(b.castShadow,false);assert.ok(c.castShadow);
  pass.end();
  assert.equal(a.geometry,g);assert.equal(a.boundingSphere,bounds);assert.ok(b.castShadow);
  b.visible=false;pass.begin();assert.equal(a.geometry.index.count,g.index.count);pass.end();
});

test('spray batches follow the live prefix and refresh without moving the camera',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.1,50);
  const g=new T.PlaneGeometry(),material=new T.MeshBasicMaterial();
  const layers=[0,1].map(x=>{
    const m=new T.InstancedMesh(g,material,4);
    m.userData.sprayLayer=true;m.count=1;
    m.setMatrixAt(0,new T.Matrix4().makeTranslation(x,0,-5));
    m.setColorAt(0,new T.Color(1,1,1));m.computeBoundingSphere();scene.add(m);return m;
  });
  const view=createViewBatches(scene,[]),batch=scene.children.at(-1);
  view.prepare(camera);assert.equal(batch.count,2);view.restore();
  layers[1].setMatrixAt(0,new T.Matrix4().makeTranslation(2,0,-5));
  layers[1].instanceMatrix.needsUpdate=true;
  view.prepare(camera);assert.equal(batch.instanceMatrix.array[28],2);view.restore();
  assert.ok(layers.every(m=>m.visible));
});

test('spray culling refreshes the active prefix when it changes sides or grows',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.1,60);
 const layer=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),5);
 layer.userData.sprayLayer=true;
 scene.add(layer);
 const view=createViewBatches(scene,[]),batch=scene.children.at(-1);
 camera.updateMatrixWorld();
 for(const positions of [[12,-9],[-12,9,-17],[-12,-9],[-14,9,13,-17],[12,-8]]){
  layer.count=positions.length;
  positions.forEach((z,i)=>{
    layer.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,z));
    layer.setColorAt(i,new T.Color(i/8,.25,.5));
  });
  layer.instanceMatrix.needsUpdate=true;
  layer.computeBoundingSphere();
  view.prepare(camera);
  assert.equal(batch.count,positions.filter(z=>z<0).length);
  let k=0;
  positions.forEach((z,i)=>{
   if(z>=0)return;
   assert.equal(batch.instanceMatrix.array[16*k+14],z);
   assert.equal(batch.instanceColor.getX(k++),i/8);
  });
  view.restore();
  assert.ok(layer.visible);
 }
});
