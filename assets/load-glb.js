import {GLTFLoader} from '../vendor/loaders/GLTFLoader.js';
import {touchModel} from './touch-assets.js';

function parse(data,url){
  const header=new DataView(data);
  if(data.byteLength<12||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==data.byteLength)
    throw new Error(`Invalid or incomplete GLB: ${url}`);
  const base=new URL('.',new URL(url,globalThis.document?.baseURI||import.meta.url)).href;
  return new GLTFLoader().parseAsync(data,base);
}

export async function loadGlb(url){
  // A stale edge, interrupted download or incompatible decoder should
  // still be able to use the exact same asset as the desktop client.
  try{
    const compact=await touchModel(String(url));
    if(compact)return await parse(compact,url);
  }catch(error){
    console.warn('Retrying with original model',url,error);
  }
  const response=await fetch(url);
  if(!response.ok)throw new Error(`GLB request failed (${response.status}): ${url}`);
  return parse(await response.arrayBuffer(),url);
}
