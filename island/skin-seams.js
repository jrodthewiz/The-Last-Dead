import * as T from '../vendor/three.module.js';

// A scan can split the same skinned point into several shading normals at
// a UV cut. Share light across the shallow splits only. Preserve deliberate
// edges at the collar, boots and mouth and never join different bones.
const softened = new WeakMap();
function packed(a){
  if(!a.isInterleavedBufferAttribute)return a.array;
  const out=new Float32Array(a.count*a.itemSize);
  for(let i=0,k=0;i<a.count;i++){
    const start=i*a.data.stride+a.offset;
    for(let c=0;c<a.itemSize;c++)out[k++]=a.array[start+c];
  }
  return out;
}
export function softenSkinSeams(geometry){
  const {position:p,normal:n,skinIndex:j,skinWeight:w}=geometry.attributes;
  if(!n||!p||!j||!w)return;
  if(softened.has(n)){
    geometry.setAttribute('normal',softened.get(n));
    return;
  }
  // GLB normals are floats. Unpack the two interleaved scans once at load,
  // rather than calling component accessors inside the adjacency loop.
  if(n.normalized||n.itemSize!==3||p.itemSize!==3||j.itemSize!==4||w.itemSize!==4)return;
  const pos=packed(p),norm=packed(n),joint=packed(j),weight=packed(w);
  const result=new T.BufferAttribute(norm.slice(),3);
  const heads=new Map(),next=new Int32Array(p.count);
  for(let i=0;i<p.count;i++){
    // Bucket by a projection. Exact comparisons below resolve collisions.
    const key=pos[3*i]+pos[3*i+1]*5.73+pos[3*i+2]*2.13;
    next[i]=heads.get(key)??-1;
    heads.set(key,i);
  }
  for(const root of heads.values()){
    if(next[root]<0)continue;
    for(let i=root;i>=0;i=next[i]){
      const a=norm[3*i],b=norm[3*i+1],c=norm[3*i+2];
      let x=a,y=b,z=c,changed=false;
      for(let k=root;k>=0;k=next[k]){
        if(i===k||pos[3*k]!==pos[3*i]||pos[3*k+1]!==pos[3*i+1]||pos[3*k+2]!==pos[3*i+2])continue;
        const nx=norm[3*k],ny=norm[3*k+1],nz=norm[3*k+2];
        const dot=a*nx+b*ny+c*nz;
        if(dot<.56)continue;
        let same=true;
        for(let l=0;l<4;l++){
          if(joint[4*k+l]!==joint[4*i+l]||weight[4*k+l]!==weight[4*i+l]){same=false;break;}
        }
        if(!same)continue;
        const blend=Math.min(1,(dot-.56)*4);
        x+=nx*blend;y+=ny*blend;z+=nz*blend;
        changed=true;
      }
      if(changed){
        const inv=1/Math.sqrt(x*x+y*y+z*z);
        result.setXYZ(i,x*inv,y*inv,z*inv);
      }
    }
  }
  softened.set(n,result);
  softened.set(result,result);
  geometry.setAttribute('normal',result);
}
