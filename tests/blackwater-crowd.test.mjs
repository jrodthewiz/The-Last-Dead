import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {packSunTile,installSunCasters,createViewBatches} from '../island/sun-casters.js';
import {bakeWatchIdle} from '../island/chase-pose.js';
import {setEnemyAction,updateEnemies} from '../island/actors.js';
import {SpatialGrid} from '../island/data.js';

test('main view batches preserve art attributes and restore visibility across camera changes',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,1,.1,100);
  const material=new T.MeshBasicMaterial();
  const tiles=[0,1].map(i=>{
    const g=new T.BoxGeometry();
    g.setAttribute('artRole',new T.InstancedBufferAttribute(new Float32Array([i+1]),1));
    g.setAttribute('artMeta',new T.InstancedBufferAttribute(new Float32Array([1,2,3,i]),4));
    const m=new T.InstancedMesh(g,material,1);
    m.userData.kitShape='rock';
    m.setMatrixAt(0,new T.Matrix4().makeTranslation(i,0,-5));
    m.setColorAt(0,new T.Color(i,0,0));
    m.computeBoundingSphere();scene.add(m);return m;
  });
  const view=createViewBatches(scene,tiles),batch=scene.children.at(-1);
  camera.updateMatrixWorld();view.prepare(camera);
  assert.ok(batch.visible&&tiles.every(t=>!t.visible));
  assert.equal(batch.count,2);assert.equal(batch.geometry.attributes.artMeta.getW(1),1);
  view.restore();assert.ok(!batch.visible&&tiles.every(t=>t.visible));
  camera.rotation.y=Math.PI;camera.updateMatrixWorld();view.prepare(camera);
  assert.ok(!batch.visible);view.restore();
  tiles[0].visible=false;camera.rotation.y=0;camera.updateMatrixWorld();view.prepare(camera);
  assert.equal(batch.count,1);assert.equal(batch.geometry.attributes.artRole.getX(0),2);
  assert.equal(batch.instanceColor.getX(0),1);assert.equal(batch.instanceMatrix.array[12],1);
  view.restore();assert.ok(!tiles[0].visible&&tiles[1].visible);
});

for(const shape of ['meadow','rock','granite','shingle','headland','cylinder','box','cone','sphere'])test(shape+' only uploads changes at a view boundary and restores all shadow casters',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,1,.1,100);
  const g=new T.BoxGeometry();
  g.setAttribute('artRole',new T.InstancedBufferAttribute(new Float32Array([1,2]),1));
  g.setAttribute('artMeta',new T.InstancedBufferAttribute(new Float32Array(8),4));
  const tile=new T.InstancedMesh(g,new T.MeshBasicMaterial(),2);
  tile.userData.kitShape=shape;
  for(let i=0;i<2;i++){
    tile.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,i?10:-10));
    tile.setColorAt(i,new T.Color(i,0,0));
  }
  tile.computeBoundingSphere();scene.add(tile);
  const view=createViewBatches(scene,[tile]),batch=scene.children.at(-1);
  for(const [yaw,role,version] of [[0,1,1],[0,1,1],[Math.PI,2,2],[Math.PI/2,0,2],[0,1,3]]){
    camera.rotation.y=yaw;camera.updateMatrixWorld();view.prepare(camera);
    assert.equal(batch.visible,!!role);assert.equal(batch.count,role?1:0);
    if(role)assert.equal(batch.geometry.attributes.artRole.getX(0),role);
    assert.equal(batch.instanceMatrix.version,version);
    view.restore();assert.ok(tile.visible);
  }
});

test('sun batches preserve partially intersecting instances and restore the original scene',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera();
  sun.position.set(0,0,10);scene.add(sun,sun.target);
  const tile=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),12);
  const packed=new T.InstancedMesh(tile.geometry,tile.material,12);
  for(let i=0;i<12;i++)tile.setMatrixAt(i,new T.Matrix4().makeTranslation(i*5.25,0,0));
  tile.computeBoundingSphere();tile.castShadow=true;scene.add(tile);scene.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);sun.shadow.needsUpdate=true;
  packSunTile(tile,sun.shadow.getFrustum(),packed);
  assert.equal(packed.count,2);
  const renderer={shadowMap:{type:T.PCFShadowMap,render(lights,root){
    assert.equal(tile.castShadow,false);
    assert.equal(root.children[1].count,2);
    throw Error('interrupted pass');
  }}};
  installSunCasters(renderer,scene,sun,[tile]);
  assert.throws(()=>renderer.shadowMap.render([sun],scene,camera),/interrupted pass/);
  assert.ok(tile.castShadow);assert.equal(tile.count,12);assert.equal(tile.parent,scene);
});

for(const [name,style] of [['afterlife-ash-witness-motion-v07','witness'],['zombie-variants/fever-runner','runner'],['zombie-variants/drowned-dockworker','dockworker']]){
  test(style+' turns through windup and plays through contact into recovery',async()=>{
    const loader=new GLTFLoader().register(()=>({name:'test-materials',loadMaterial:async()=>new T.MeshStandardMaterial()}));
    const bytes=await readFile(new URL('../assets/models/'+name+'.glb',import.meta.url));
    const asset=bakeWatchIdle(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),style);
    for(const fps of [30,60,120]){
      const grid=new SpatialGrid([]);grid.floorAt=()=>14;
      const mixer=new T.AnimationMixer(asset.scene),root=new T.Group();
      root.add(asset.scene);root.position.set(500,14,0);root.rotation.y=-.85;
      const actions=Object.fromEntries(asset.animations.map(c=>[c.name,mixer.clipAction(c)]));
      const actor={id:1,x:500,z:0,home:{x:500,z:0},alive:true,phase:0,role:style==='runner'?'runner':'shambler',
        seesPlayer:true,sightTimer:5,notice:7,navTimer:4,path:[],hit:0,cooldown:0,attackTimer:0,state:'',root,mixer,actions};
      setEnemyAction(actor,'idle');mixer.update(.3);
      let damage=0,contact=-1;
      const attack=actions.AshWitness_AttackLunge;
      for(let i=0;i<fps*1.1;i++){
        const yaw=root.rotation.y;
        updateEnemies([actor],{x:500,y:14,z:1.35},grid,1/fps,i/fps,()=>{damage++;contact=i;});
        assert.ok(Math.abs(yaw-root.rotation.y)<5/fps);
        if(i===contact){
          assert.ok(Math.abs(root.rotation.y)<1e-5);
          assert.ok(Math.abs(attack.time-attack.getClip().userData.contactSeconds)<1e-5);
        }
        if(i===contact+Math.round(fps*.2)&&contact>=0)assert.ok(attack.getEffectiveWeight()>.2);
      }
      assert.equal(damage,1);
      mixer.stopAllAction();
    }
  });
}

for(const shape of ['trunk','crown','pine']){
 test(shape+' groups repack across partial, complete and reversed views',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,1,.1,200);
  const g=new T.BoxGeometry();
  g.setAttribute('artRole',new T.InstancedBufferAttribute(new Float32Array([11,22]),1));
  g.setAttribute('artMeta',new T.InstancedBufferAttribute(new Float32Array(8),4));
  g.userData.coreCount=12;
  const tile=new T.InstancedMesh(g,new T.MeshBasicMaterial(),2);
  tile.userData.kitShape=shape;
  for(let i=0;i<2;i++){
   tile.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,i?12:-12));
   tile.setColorAt(i,new T.Color(i,0,0));
  }
  tile.computeBoundingSphere();scene.add(tile);
  const view=createViewBatches(scene,[tile]);
  for(const [z,yaw,roles] of [[0,0,[11]],[60,0,[11,22]],[0,0,[11]],[0,Math.PI,[22]]]){
   camera.position.z=z;camera.rotation.y=yaw;camera.updateMatrixWorld();view.prepare(camera);
   const rendered=scene.children.filter(m=>m.visible);
   assert.equal(rendered.length,1);
   const batch=rendered[0];
   if(shape==='pine'){
    assert.equal(batch.geometry.drawRange.count,12);
    assert.equal(tile.geometry.drawRange.count,Infinity);
   }
   assert.equal(batch.count,roles.length);
   assert.deepEqual([...batch.geometry.attributes.artRole.array.slice(0,batch.count)],roles);
   view.restore();
   assert.equal(tile.count,2);assert.ok(tile.visible);
  }
 });
}
