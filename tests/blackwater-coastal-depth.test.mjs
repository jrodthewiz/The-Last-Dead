import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {horizonGeometry,horizonTransforms,installSunCasters,packSunTile} from '../island/sun-casters.js';
import {boundSkin} from '../island/skin-cache.js';
import {rolledBox} from '../island/prop-finish.js';
import {separateDockworkerHands} from '../island/actors.js';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';

test('rolled edges preserve extents and finite unit normals',()=>{
  const g=rolledBox(.16,.04,.21);
  g.computeBoundingBox();
  const size=g.boundingBox.getSize(new T.Vector3());
  assert.ok(size.distanceTo(new T.Vector3(.16,.04,.21))<1e-6);
  const n=g.attributes.normal;
  for(let i=0;i<n.count;i++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(n,i).length()-1)<1e-6);
});

test('dockworker hands separate from the legs during a lunge',async()=>{
  const file=await readFile(new URL('../assets/models/zombie-variants/drowned-dockworker.glb',import.meta.url));
  const loader=new GLTFLoader().register(()=>({name:'plain',loadMaterial:async()=>new T.MeshStandardMaterial()}));
  const {scene,animations}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
  let body;
  scene.traverse(m=>{if(m.isSkinnedMesh&&m.geometry.index.count>30000)body=m;});
  const mixer=new T.AnimationMixer(scene);
  mixer.clipAction(animations.find(a=>a.name.endsWith('AttackLunge'))).play();
  mixer.update(.35);scene.updateMatrixWorld();body.skeleton.update();
  const g=body.geometry,count=g.index.count;
  separateDockworkerHands(body);
  assert.equal(g.index.count,count,'keep every face, including fingertips at the thigh');
  const {skinWeight:w,position,skinIndex}=g.attributes;
  const onArm=body.skeleton.bones.map(b=>/(Arm|Hand|Grip)$/.test(b.name));
  const armWeight=new Float32Array(position.count);
  const tips=[0,0];
  for(let i=0;i<position.count;i++){
    for(let j=0;j<4;j++)if(onArm[skinIndex.getComponent(i,j)])armWeight[i]+=w.getComponent(i,j);
    const y=position.getY(i),x=position.getX(i);
    if(y>.71&&y<.816&&Math.abs(x)>.281){
      assert.ok(armWeight[i]>.999,'outer fingertips must move with the hand');
      tips[Number(x>0)]++;
    }
  }
  assert.ok(tips.every(n=>n>300));
  for(let i=0;i<g.index.count;i++){
    const u=g.index.array[i],v=g.index.array[i%3===2?i-2:i+1];
    if(Math.max(position.getY(u),position.getY(v))<1.025){
      assert.ok(Math.abs(armWeight[u]-armWeight[v])<.001,'one continuous weight island per hand');
    }
  }
  const p=Array.from({length:w.count},(_,i)=>{
    assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.0001);
    return body.getVertexPosition(i,new T.Vector3()).applyMatrix4(body.matrixWorld);
  });
  const a=g.index.array;
  for(let i=0;i<a.length;i++)assert.ok(p[a[i]].distanceTo(p[a[i%3===2?i-2:i+1]])<.5);
});

test('only primitives with the same bones and inverse bind poses share an upload',()=>{
  const model=new T.Group(),bone=new T.Bone();
  const g=new T.BoxGeometry(),n=g.attributes.position.count;
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(n*4),4));
  const weights=new T.Float32BufferAttribute(new Float32Array(n*4),4);
  for(let i=0;i<n;i++)weights.setX(i,1);
  g.setAttribute('skinWeight',weights);
  function part(joint,offset=0){
    const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial());
    const inv=new T.Matrix4().makeTranslation(offset,0,0);
    mesh.bind(new T.Skeleton([joint],[inv]),new T.Matrix4());
    model.add(mesh);return mesh;
  }
  const body=part(bone),mouth=part(bone),other=part(new T.Bone()),offset=part(bone,1);
  boundSkin(model);
  assert.equal(body.skeleton,mouth.skeleton);
  assert.notEqual(body.skeleton,other.skeleton);
  assert.notEqual(body.skeleton,offset.skeleton);
});

test('fogged roof and column batches preserve each oriented triangle',()=>{
  for(const g of [new T.BoxGeometry(),new T.CylinderGeometry(1,1,1,7)]){
    const packed=horizonGeometry(g);
    assert.ok(packed.attributes.position.count<g.attributes.position.count);
    assert.deepEqual(packed.toNonIndexed().attributes.position.array,g.toNonIndexed().attributes.position.array);
  }
});

test('moving the sun only uploads a changed list of static casters',()=>{
  const g=new T.BoxGeometry(),m=new T.MeshBasicMaterial();
  const tile=new T.InstancedMesh(g,m,20),out=new T.InstancedMesh(g,m,20);
  for(let i=0;i<20;i++)tile.setMatrixAt(i,new T.Matrix4().makeTranslation(i*3,0,0));
  const record={};
  for(const x of [0,.05,3,30,54,70,54,3,0]){
    const box=new T.Box3(new T.Vector3(x-5,-5,-5),new T.Vector3(x+5,5,5));
    const region={intersectsSphere:s=>box.intersectsSphere(s)};
    const version=out.instanceMatrix.version;
    packSunTile(tile,region,out,record);
    if(x===.05)assert.equal(out.instanceMatrix.version,version);
    const expected=new T.InstancedMesh(g,m,20);
    packSunTile(tile,region,expected);
    assert.equal(out.count,expected.count);
    assert.deepEqual(out.instanceMatrix.array.slice(0,out.count*16),
      expected.instanceMatrix.array.slice(0,out.count*16));
  }
});

test('static depth follows the sun, membership and pine detail, never actors',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera();
  sun.position.set(0,0,10);
  scene.add(sun,sun.target);
  const tiles=Array.from({length:11},()=>{
    const tile=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),12);
    tile.computeBoundingSphere();
    tile.castShadow=true;
    scene.add(tile);
    return tile;
  });
  const actor=new T.Mesh();
  actor.castShadow=true;
  scene.add(actor);
  scene.updateMatrixWorld();
  const map=sun.shadow.map=new T.WebGLRenderTarget(512,512);
  map.depthTexture=new T.DepthTexture(512,512);
  sun.shadow.mapSize.set(512,512);
  sun.shadow.needsUpdate=true;
  let copies=[],draws=0;
  const renderer={
    initRenderTarget(){},setRenderTarget(t){assert.equal(t,map);},
    copyTextureToTexture(from,to){
      assert.ok(from===map.depthTexture||to===map.depthTexture);
      copies.push(from===map.depthTexture?'save':'reuse');
    },
    shadowMap:{type:T.PCFShadowMap,render(lights,root){
      draws=0;
      assert.ok(root.children.includes(scene)&&scene.children.includes(actor)&&actor.castShadow);
      for(const m of root.children)if(m!==scene){m.onBeforeShadow();draws++;}
    }}
  };
  installSunCasters(renderer,scene,sun,tiles,camera);
  function render(count){
    renderer.shadowMap.render([sun],scene,camera);
    assert.equal(draws,count);
    assert.ok(tiles.every(m=>m.castShadow));
  }
  render(11);render(11);render(11);render(11);render(1);
  tiles[2].geometry.setDrawRange(0,6);
  render(11);render(1);
  tiles[3].visible=false;
  render(10);render(1);
  sun.position.x++;
  scene.updateMatrixWorld();
  render(10);render(10);render(10);render(10);render(1);
  assert.deepEqual(copies,['save','reuse','save','reuse','save','reuse','save','reuse']);
});

test('fog silhouettes preserve thin walls and poles, leaving full source matrices intact',()=>{
 const items=[{sx:2.8,sy:.17,sz:.14},{sx:.22,sy:3,sz:3.2},{sx:.12,sy:10,sz:.08}];
 const data=Float32Array.from({length:48},(_,i)=>i);
 const original=data.slice();
 for(const shape of ['box','cylinder']){
  assert.deepEqual(horizonTransforms(shape,items,data),original.slice(16));
  assert.deepEqual(data,original);
 }
 assert.equal(horizonTransforms('trunk',items,data),data);
});
