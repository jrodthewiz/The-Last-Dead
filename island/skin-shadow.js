import * as T from '../vendor/three.module.js';
import {orderSkinFaces} from './skin-cache.js';

// Texture and normal seams don't affect opaque depth. Keep every oriented
// triangle and weld only vertices whose entire deformation is identical.
export function shadowSkin(g){
 const {position,skinIndex,skinWeight}=g.attributes;
 if(!g.index||!position||!skinIndex||!skinWeight||position.count>=65535||
   g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity||
   Object.keys(g.morphAttributes).length)return null;
 const table=new Map(),remap=new Uint16Array(position.count),source=[];
 const indices=new Uint16Array(g.index.count);
 for(let i=0;i<indices.length;i++){
   const v=g.index.getX(i);
   if(!remap[v]){
     let key=position.getX(v)+','+position.getY(v)+','+position.getZ(v);
     for(let j=0;j<4;j++)key+=','+skinIndex.getComponent(v,j)+','+skinWeight.getComponent(v,j);
     let slot=table.get(key);
     if(slot===undefined){slot=source.length;table.set(key,slot);source.push(v);}
     remap[v]=slot+1;
   }
   indices[i]=remap[v]-1;
 }
 const shadow=new T.BufferGeometry();
 for(const [name,attr] of Object.entries({position,skinIndex,skinWeight})){
   const dst=new T.BufferAttribute(new attr.array.constructor(source.length*attr.itemSize),attr.itemSize,attr.normalized);
   for(let i=0;i<source.length;i++)for(let j=0;j<attr.itemSize;j++){
     dst.setComponent(i,j,attr.getComponent(source[i],j));
   }
   shadow.setAttribute(name,dst);
 }
 shadow.setIndex(new T.BufferAttribute(orderSkinFaces(indices,source.length),1));
 return shadow;
}

export function actorDepthPass(enemies){
 const shared=new Map(),entries=[];
 // Depth has no normal transform. Avoid fetching other bones for rigid
 // vertices, retaining the original multiply order for nonzero influences.
 const depthMaterial=new T.MeshDepthMaterial();
 depthMaterial.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>','')
    .replace('#include <skinning_vertex>',`#ifdef USE_SKINNING
     vec4 v=bindMatrix*vec4(transformed,1.);
     vec4 p=getBoneMatrix(skinIndex.x)*v*skinWeight.x;
     if(skinWeight.y!=0.)p+=getBoneMatrix(skinIndex.y)*v*skinWeight.y;
     if(skinWeight.z!=0.)p+=getBoneMatrix(skinIndex.z)*v*skinWeight.z;
     if(skinWeight.w!=0.)p+=getBoneMatrix(skinIndex.w)*v*skinWeight.w;
     transformed=(bindMatrixInverse*p).xyz;
    #endif`);
 };
 for(const e of enemies)e.model.traverse(mesh=>{
   if(!mesh.isSkinnedMesh||mesh.customDepthMaterial||Array.isArray(mesh.material)||
     mesh.material.alphaTest||mesh.material.alphaHash||mesh.material.displacementMap)return;
   const source=mesh.geometry;
   if(!shared.has(source))shared.set(source,shadowSkin(source));
   const depth=shared.get(source);
   if(depth)entries.push({mesh,source,depth});
 });
 return {
   begin(){for(const {mesh,source,depth} of entries)if(mesh.castShadow&&mesh.geometry===source&&!mesh.customDepthMaterial){mesh.geometry=depth;mesh.customDepthMaterial=depthMaterial;}},
   end(){for(const {mesh,source,depth} of entries)if(mesh.geometry===depth){mesh.geometry=source;mesh.customDepthMaterial=undefined;}}
 };
}
