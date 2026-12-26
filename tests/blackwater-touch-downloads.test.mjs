import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {files} from '../assets/touch/files.js';
import worker from '../worker/index.js';

const asset=path=>new URL('../assets/'+path,import.meta.url);
function model(bytes){
  const size=bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const doc=JSON.parse(bytes.subarray(20,20+size));
  return {doc,buffer(index){
    const view=doc.bufferViews[doc.accessors[index].bufferView];
    const start=28+size+(view.byteOffset??0);
    return bytes.subarray(start,start+view.byteLength);
  }};
}

test('mobile payload stays under 17 MB and keeps desktop topology, skeletons and motion',()=>{
  let total=0,models=0;
  for(const [key,parts] of Object.entries(files)){
    const bytes=Buffer.concat(parts.map(([name,length])=>{
      const part=readFileSync(asset('touch/'+name));
      assert.equal(part.length,length);
      assert.ok(length<=2_250_000);
      assert.equal(name.split('.')[1],createHash('sha256').update(part).digest('hex').slice(0,16));
      return part;
    }));
    total+=bytes.length;
    if(!key.endsWith('.glb')){
      assert.equal(parts.length,1);
      continue;
    }
    models++;
    const compact=model(gunzipSync(bytes)),original=model(readFileSync(asset(key)));
    for(const field of ['meshes','nodes','skins','animations','scenes']){
      assert.deepEqual(compact.doc[field],original.doc[field],key+' '+field);
    }
    const retained=[];
    for(const mesh of original.doc.meshes)for(const p of mesh.primitives)retained.push(p.indices);
    for(const skin of original.doc.skins??[])retained.push(skin.inverseBindMatrices);
    for(const clip of original.doc.animations??[])for(const s of clip.samplers)retained.push(s.input,s.output);
    for(const i of new Set(retained)){
      assert.deepEqual(compact.doc.accessors[i],original.doc.accessors[i]);
      assert.ok(compact.buffer(i).equals(original.buffer(i)),key+' accessor '+i);
    }
  }
  assert.equal(models,7);
  assert.ok(total<17_000_000,total+' bytes');
});

test('only content-addressed successful downloads are cached across visits',async()=>{
  for(const [name,status,cache] of [[files['survivor/fps-arms-v5.glb'][0][0],200,true],['files.js',200,false],['missing.1234567890123456.bin',404,false]]){
    const response=await worker.fetch(new Request('https://thelastdead.jrod.download/assets/touch/'+name),
      {ASSETS:{fetch:()=>new Response('test',{status})}});
    assert.equal(response.headers.get('Cache-Control')?.includes('immutable')??false,cache);
    assert.equal(response.status,status);
    assert.equal(await response.text(),'test');
  }
});

test('touch downloads start once, provide byte progress and retry original files on failure',async t=>{
  globalThis.matchMedia=()=>({matches:true});
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  const requests=[],realFetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async url=>{
    if(String(url.url??url).startsWith('blob:'))return realFetch(url);
    requests.push(url);
    return url.endsWith('.bin')&&url.includes('survivor')?new Response(null,{status:503}):new Response(readFileSync(new URL(url)));
  });
  const {startTouchDownloads,onGearProgress}=await import('../assets/touch-assets.js');
  const {loadGlb}=await import('../assets/load-glb.js');
  let fraction=0;
  onGearProgress(p=>{fraction=p;});
  startTouchDownloads();
  for(const key of Object.keys(files).filter(k=>k.endsWith('.glb'))){
    const gltf=await loadGlb(asset(key).href);
    assert.ok(gltf.scene.children.length);
  }
  assert.ok(fraction>.8&&fraction<1);
  assert.equal(requests.length,11);
  assert.equal(new Set(requests).size,requests.length);
  assert.equal(requests.filter(r=>r.endsWith('.glb')).length,1);
});
