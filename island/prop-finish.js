import * as T from '../vendor/three.module.js';

// Retain the original extents and flat face centres, with two short
// arcs on each edge for a moving highlight at first-person scale.
export function rolledBox(w,h,d){
  const radius=Math.min(.009,Math.min(w,h,d)*.16);
  const g=new T.BoxGeometry(1,1,1,5,5,5);
  const {position,normal,uv}=g.attributes;
  const half=new T.Vector3(w,h,d).multiplyScalar(.5);
  const core=half.clone().addScalar(-radius),lo=core.clone().negate();
  const v=new T.Vector3(),n=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i);
    n.fromBufferAttribute(normal,i);
    for(const axis of ['x','y','z']){
      const t=v[axis];
      v[axis]=Math.sign(t)*(core[axis]+Math.round((Math.abs(t)-.1)*5)*radius*.5);
    }
    c.copy(v).clamp(lo,core);
    v.sub(c).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(radius).add(c);
    position.setXYZ(i,v.x,v.y,v.z);
    const u=n.x?-n.x*v.z/d:n.z?n.z*v.x/w:v.x/w;
    uv.setXY(i,.5+u,.5+(n.y?-n.y*v.z/d:v.y/h));
  }
  return g;
}

export function finishProp(root){
  root.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isSkinnedMesh||Array.isArray(mesh.material))return;
    const g=mesh.geometry,p=g.parameters;
    if(!p||g.type!=='BoxGeometry'||g.attributes.position.count!==24||
      Object.keys(g.attributes).length!==3||Math.min(p.width,p.height,p.depth)<.012)return;
    // Already sculpted or baked geometry must keep its custom shape.
    const a=g.attributes.position;
    for(let i=0;i<a.count;i++)if(Math.abs(Math.abs(a.getX(i))*2-p.width)>1e-6||
      Math.abs(Math.abs(a.getY(i))*2-p.height)>1e-6||
      Math.abs(Math.abs(a.getZ(i))*2-p.depth)>1e-6)return;
    mesh.geometry=rolledBox(p.width,p.height,p.depth);
  });
}
