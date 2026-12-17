import * as T from '../vendor/three.module.js';
import {random} from './data.js';
import {bakeFoliageAO} from './detail-materials.js';

export function hedgeGeometry(){
  const positions=[],uv=[],indices=[],rng=random(7409),up=new T.Vector3(0,1,0);
  function faces(points,coords,triangles){
    const start=positions.length/3,stride=points.length;
    for(let face=0;face<2;face++){
      for(const p of points)positions.push(p.x,p.y,p.z);
      uv.push(...coords);
    }
    for(let i=0;i<triangles.length;i+=3){
      const a=start+triangles[i],b=start+triangles[i+1],c=start+triangles[i+2];
      indices.push(a,b,c,c+stride,b+stride,a+stride);
    }
  }
  function leaf(base,direction,length,width){
    const side=new T.Vector3().crossVectors(direction,up).normalize();
    const edge=base.clone().addScaledVector(direction,length*.52);
    const left=edge.clone().addScaledVector(side,width);
    const right=edge.clone().addScaledVector(side,-width);
    const ridge=edge.clone().addScaledVector(up,width*.33);
    const tip=base.clone().addScaledVector(direction,length).addScaledVector(up,-length*.12);
    faces([base,left,ridge,right,tip],[.5,0,0,.52,.5,.52,1,.52,.5,1],
      [0,1,2,0,2,3,2,1,4,3,2,4]);
  }
  for(let i=0;i<17;i++){
    const a=i*2.399963+(rng()-.5)*.38,reach=.30+rng()*.48;
    const branch=new T.Vector3(Math.cos(a)*reach,0,Math.sin(a)*reach);
    const rise=.48+rng()*.53-reach*.35;
    const point=t=>branch.clone().multiplyScalar(t*t).addScaledVector(up,rise*t);
    const axis=new T.Vector3(-Math.sin(a),0,Math.cos(a));
    for(let j=0;j<6;j++){
      const t=.32+.127*j,base=point(t);
      const previous=point(j?t-.127:0);
      const spread=(1-t)*.014;
      faces([previous,base.clone().addScaledVector(axis,-spread),base.clone().addScaledVector(axis,spread)],
        [.5,0,0,t,1,t],[0,1,2]);
      const angle=a+(j%2?1:-1)*(1.10+rng()*.44);
      const direction=new T.Vector3(Math.cos(angle),.16+rng()*.68,Math.sin(angle)).normalize();
      const length=(.12+rng()*.13)*(1.12-.30*t);
      leaf(base,direction,length,length*(.23+rng()*.10));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return bakeFoliageAO(geometry);
}
