import * as T from '../vendor/three.module.js';

// Traverse neighbouring triangles together so a transformed vertex is
// likely still in the post-transform cache when the next face needs it.
// Preserve the vertex table (including morph/skin attributes) and winding.
export function orderSkinFaces(indices,vertices){
 const result=new Uint16Array(indices.length),head=new Int32Array(vertices).fill(-1);
 const next=new Int32Array(indices.length),queued=new Uint8Array(indices.length/3);
 const stack=new Uint32Array(queued.length);
 for(let i=indices.length-1;i>=0;i--){
   const v=indices[i];next[i]=head[v];head[v]=i;
 }
 let top=0,out=0;
 for(let seed=0;seed<queued.length;seed++){
   if(queued[seed])continue;
   stack[top++]=seed;queued[seed]=1;
   while(top){
     const start=stack[--top]*3;
     for(let j=start;j<start+3;j++){
       const v=indices[j];result[out++]=v;
       for(let k=head[v];k>=0;k=next[k]){
         const face=Math.floor(k/3);
         if(queued[face])continue;
         queued[face]=1;stack[top++]=face;
       }
       head[v]=-1;
     }
   }
 }
 return result;
}


const boneRegions=new WeakMap();
function regions(mesh){
 const g=mesh.geometry;
 if(boneRegions.has(g))return boneRegions.get(g);
 const {position,skinIndex,skinWeight}=g.attributes,point=new T.Vector3();
 const boxes=mesh.skeleton.bones.map(()=>new T.Box3());
 // Oral surfaces share the body vertex buffer. Only include indexed vertices.
 for(let i=0;i<g.index.count;i++){
   const v=g.index.getX(i);
   point.fromBufferAttribute(position,v).applyMatrix4(mesh.bindMatrix);
   for(let j=0;j<4;j++)if(skinWeight.getComponent(v,j)>0){
     boxes[skinIndex.getComponent(v,j)].expandByPoint(point);
   }
 }
 const result=[];
 boxes.forEach((box,j)=>{
   if(!box.isEmpty())result.push({j,bounds:box.getBoundingSphere(new T.Sphere())});
 });
 boneRegions.set(g,result);return result;
}

// A normalized blend is inside the convex hull of its influences. A ball
// enclosing all transformed influence regions therefore encloses the pose.
// Three tests it independently against the main and sun cameras.
export function boundSkin(model){
 const entries=[],matrix=new T.Matrix4(),sphere=new T.Sphere();
 const palettes=[];
 model.traverse(mesh=>{
   if(!mesh.isSkinnedMesh||!mesh.geometry.index||mesh.morphTargetInfluences?.length)return;
   // SkeletonUtils clones once per primitive. The body, gums and teeth
   // animate the very same bones. Let Three upload their palette once.
   const skin=mesh.skeleton;
   const match=palettes.find(p=>p.bones.length===skin.bones.length&&
     p.bones.every((bone,i)=>bone===skin.bones[i]&&p.boneInverses[i].equals(skin.boneInverses[i])));
   if(match)mesh.skeleton=match;
   else palettes.push(skin);
   entries.push({mesh,regions:regions(mesh)});
   mesh.boundingSphere=new T.Sphere();
   mesh.frustumCulled=true;
 });
 const update=model.updateMatrixWorld;
 model.updateMatrixWorld=function(force){
   update.call(this,force);
   for(const {mesh,regions} of entries){
     const {bones,boneInverses}=mesh.skeleton;
     const result=mesh.boundingSphere.makeEmpty();
     for(const {j,bounds} of regions){
       matrix.multiplyMatrices(bones[j].matrixWorld,boneInverses[j]).premultiply(mesh.bindMatrixInverse);
       result.union(sphere.copy(bounds).applyMatrix4(matrix));
     }
     result.radius+=.025;
   }
 };
}
