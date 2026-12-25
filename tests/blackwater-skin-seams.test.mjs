import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../vendor/three.module.js';
import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {softenSkinSeams} from '../island/skin-seams.js';

test('a UV cut can share light without sharing a rigid edge, a different point or a different pose',()=>{
  const geo=new T.BufferGeometry();
  const a=[0,1,0],b=[.5,Math.sqrt(.75),0],c=[1,0,0];
  const normals=new T.Float32BufferAttribute([...a,...b,...c,...b,...b,...b],3);
  geo.setAttribute('normal',normals);
  geo.setAttribute('position',new T.Float32BufferAttribute([...new Array(15).fill(0),0,.0001,0],3));
  const ids=new Uint16Array(24);ids[12]=1;
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
  const weights=new Float32Array(24);
  for(let i=0;i<6;i++)weights[i*4]=1;
  weights[16]=.7;weights[17]=.3;
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  softenSkinSeams(geo);
  const smooth=geo.attributes.normal;
  const at=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
  assert.ok(at(smooth,0).distanceTo(at(smooth,1))<1e-6);
  assert.ok(at(smooth,0).x>.25&&at(smooth,0).x<.4);
  for(let i=2;i<6;i++)assert.deepEqual(at(smooth,i),at(normals,i));
  assert.deepEqual(at(normals,0).toArray(),a);
  softenSkinSeams(geo);
  assert.equal(geo.attributes.normal,smooth);
});

for(const file of ['afterlife-ash-witness-motion-v07','zombie-variants/drowned-dockworker','zombie-variants/fever-runner']){
  test(file+' retains all pose data and shares the repaired attribute across material groups',async()=>{
    const loader=new GLTFLoader().register(()=>({name:'material',loadMaterial:async()=>new T.MeshStandardMaterial()}));
    const b=await readFile(new URL('../assets/models/'+file+'.glb',import.meta.url));
    const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
    const outputs=new Map();
    scene.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      const g=o.geometry,{normal:before,...other}=g.attributes;
      const index=g.index;
      softenSkinSeams(g);
      const after=g.attributes.normal;
      assert.equal(g.index,index);
      for(const [name,attr] of Object.entries(other))assert.equal(g.attributes[name],attr);
      if(outputs.has(before))assert.equal(outputs.get(before),after);
      outputs.set(before,after);
      let changed=0;
      const n=new T.Vector3(),m=new T.Vector3();
      for(let i=0;i<before.count;i++){
        n.fromBufferAttribute(before,i);
        m.fromBufferAttribute(after,i);
        assert.ok(Math.abs(m.length()-1)<.001);
        assert.ok(n.dot(m)>.55);
        if(n.dot(m)<.999)changed++;
      }
      assert.ok(changed>1000);
    });
    assert.ok(outputs.size);
  });
}
