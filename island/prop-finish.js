import * as T from '../vendor/three.module.js';

// Measure once in the dressed pose. Markings stay on the cloth through
// elbow flexion, independently of the camera and the held prop.
export function tailorSleeves(group){
  const {rig,arms,name}=group.userData.authoredFPS;
  rig.updateWorldMatrix(true,true);
  for(const {hand,lower,side} of arms){
    const mesh=rig.getObjectByName('FPSSleeve_'+name+'_'+side);
    if(!mesh)continue;
    const wrist=hand.getWorldPosition(new T.Vector3());
    const axis=lower.getWorldPosition(new T.Vector3()).sub(wrist);
    const point=new T.Vector3(),length=axis.length();
    if(length<1e-5)continue;
    axis.normalize();
    const across=new T.Vector3().crossVectors(axis,Math.abs(axis.y)<.9?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize();
    const g=mesh.geometry,along=new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2);
    for(let i=0;i<along.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).sub(wrist);
      along.setXY(i,point.dot(axis)/length,point.dot(across)/length);
    }
    g.setAttribute('sleeveLength',along);
    for(const material of [mesh.material].flat()){
      if(material.userData.oilskin)continue;
      material.userData.oilskin=true;
      const before=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
      material.customProgramCacheKey=()=>key()+'-oilskin-cuff-v2';
      material.onBeforeCompile=function(shader,renderer){
        before.call(this,shader,renderer);
        shader.vertexShader='attribute vec2 sleeveLength; varying vec2 cuff;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\ncuff=sleeveLength;');
        shader.fragmentShader='varying vec2 cuff;\n'+shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',`
          float cuffCut=cuff.x+.009*sin(cuff.y*13.);
          float edge=abs(cuffCut-.38),aa=max(.002,fwidth(cuffCut)*.65);
          float seam=1.-smoothstep(.089-aa,.089+aa,edge);
          float tape=1.-smoothstep(.059-aa,.059+aa,edge);
          float stripe=1.-smoothstep(.016-aa,.016+aa,edge);
          vec3 thread=mix(vec3(.021,.031,.033),vec3(.59,.125,.034),tape);
          thread=mix(thread,vec3(.79,.73,.50),stripe);
          float sewing=abs(edge-.076);
          float stitchT=cuff.y*27.;
          float stitchBand=(1.-smoothstep(.002,.006+aa,sewing))*(1.-smoothstep(.29,.48,abs(fract(stitchT)-.5)));
          float stitchFilter=1.-smoothstep(.15,.49,fwidth(stitchT));
          float dirt=.5+.5*sin(cuff.y*19.+1.9*sin(cuffCut*22.));
          diffuseColor.rgb*=.94+.052*sin(76.*cuffCut)+.033*sin(125.*cuffCut)+.06*dirt;
          diffuseColor.rgb=mix(diffuseColor.rgb,thread,seam*.87);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.24,.16),stitchBand*stitchFilter*.58);
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.79-.27*stripe,seam*.83);`);
      };
    }
  }
}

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
