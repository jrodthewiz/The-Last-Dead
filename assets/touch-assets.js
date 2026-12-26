import {files} from './touch/files.js';

const coarse=globalThis.matchMedia?.('(pointer:coarse)').matches;
const models=Object.keys(files).filter(key=>key.endsWith('.glb'));
const expected=models.flatMap(key=>files[key]).reduce((sum,part)=>sum+part[1],0);
const pending=new Map();
let received=0,progress;
export function onGearProgress(callback){
  progress=callback;
  if(received)progress?.(received/expected);
}

const urlFor=name=>new URL('./touch/'+name,import.meta.url).href;

export function touchURL(key){
  if(coarse&&Object.hasOwn(files,key))return urlFor(files[key][0][0]);
}

// Begin transferring the two largest rigs while the module graph loads.
// Keep compressed bytes only until the matching consumer takes ownership.
function download(key){
  // Promise.all preserves the manifest order even when cache hits finish first.
  return Promise.all(files[key].map(readPart));
}

async function readPart([name,size]){
  const response=await fetch(urlFor(name),{priority:'low'});
  if(!response.ok||!response.body)throw Error('Touch pack unavailable');
  const bytes=new Uint8Array(size);
  const reader=response.body.getReader();
  let offset=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes.set(value,offset);
    offset+=value.length;
    received+=value.length;
    progress?.(received/expected);
  }
  if(offset!==bytes.length)throw Error('Incomplete touch pack');
  return bytes;
}

export function startTouchDownloads(){
  if(!coarse||!globalThis.DecompressionStream)return;
  for(const key of models){
    if(key.startsWith('survivor/'))pending.set(key,download(key).catch(()=>null));
  }
}

export async function touchModel(url){
  if(!coarse||!globalThis.DecompressionStream)return;
  const base=new URL('.',import.meta.url).href;
  if(!url.startsWith(base))return;
  const key=url.slice(base.length);
  if(!models.includes(key))return;
  const request=pending.get(key)??download(key);
  pending.delete(key);
  const parts=await request;
  if(!parts)return;
  const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
