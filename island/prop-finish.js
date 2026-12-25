import * as T from '../vendor/three.module.js';

// Measure once in the dressed pose. Markings stay on the cloth through
// elbow flexion, independently of the camera and the held prop.
function fitWorkCuff(mesh,lower,hand){
 const length=hand.position.length();
 const vertices=[],colors=[],indices=[],v=new T.Vector3(),c=new T.Color();
 const rings=[
 [.43,.089,0x263338],[.46,.115,0x32424a],[.5,.132,0x48595c],[.53,.129,0x3f5358],
 [.545,.119,0x2b383b],[.56,.12,0x253139],[.59,.125,0x425458],[.62,.123,0x41575d],
 [.64,.124,0x617375],[.65,.12,0x485c5f],[.66,.119,0x22333a],[.675,.11,0x252924],
 [.69,.111,0x372b22],[.705,.111,0x493426],[.72,.107,0x2b211c],[.735,.104,0x30251e],
 [.75,.108,0x795133],[.765,.108,0x5e422e],[.835,.102,0x503726],[.85,.102,0x845b3e],
 [.86,.096,0x231916],[.93,.087,0x332a25],[.965,.083,0x392b22],[.98,.084,0x65513d],[1,.079,0x271f19],[1.01,.056,0x1d1714]];
if(mesh.name.startsWith('FPSSleeve_carrion_')){
  rings.splice(-5,5,[.925,.092,0x34271f],[.949,.089,0x48362a],[.955,.092,0x745440],
   [.971,.091,0x604430],[.982,.087,0x291f19],[.995,.083,0x372b22],
   [1.014,.075,0x30241d],[1.026,.064,0x211c17],[1.029,.032,0x191715],[1.02,.012,0x191715]);
 }
 const count=36;
 for(let row=0;row<rings.length;row++){
  const [t,r,tone]=rings[row];
  for(let i=0;i<count;i++){
   const a=2*Math.PI*i/count,cloth=t<.67;
   const radius=(t<.68?.108-(t-.43)*.052+(r-.11)*.39:r*.932)*(1+(cloth?.027:.016)*Math.cos(3*a+8*t)+.014*Math.sin(a*5));
   const shift=cloth?.029*Math.sin(2*a+t*9)+.011*Math.cos(a):.007*Math.cos(a);
   v.set(radius*Math.cos(a),(t+shift)*length,radius*.92*Math.sin(a));
   vertices.push(v.x,v.y,v.z);
   c.setHex(tone).multiplyScalar(1+.052*Math.sin(17*i+row*.8));
   if((row===16||row===19)&&i%3===0)c.multiplyScalar(1.35);
   colors.push(c.r,c.g,c.b);
   if(row){
    const b=(row-1)*count+i,d=(row-1)*count+(i+1)%count;
    indices.push(b,b+count,d,d,b+count,d+count);
   }
  }
 }
 const g=new T.BufferGeometry();
 for(const [key,values] of [['position',vertices],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(values,3));
 g.setIndex(indices);g.computeVertexNormals();
 const cuff=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}));
 cuff.name=mesh.name+'-rolled-canvas';cuff.frustumCulled=false;cuff.layers.mask=mesh.layers.mask;
 cuff.userData.viewmodelArm=true;cuff.userData.weaponBatchIgnore=true;cuff.renderOrder=mesh.renderOrder;
 const holder=mesh.parent;
 Object.defineProperty(cuff,'visible',{get:()=>mesh.visible&&holder.visible});
 lower.add(cuff);
}
function shapeCanvas(mesh,lower,hand){
 const geometry=mesh.geometry,p=geometry.attributes.position;
 const local=lower.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
 const back=local.clone().invert(),v=new T.Vector3(),len=hand.position.length();
 const smooth=T.MathUtils.smoothstep;
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(local);
  const t=v.y/len,r=Math.hypot(v.x,v.z);
  if(t<.02||t>1.08||r>.16)continue;
  const theta=Math.atan2(v.z,v.x);
  const fold=Math.sin(t*41+1.7*Math.cos(theta+.4)+.8*Math.sin(3*theta+t*12));
  const cover=smooth(t,.035,.25)*(1-smooth(t,.94,1.05));
  const profile=1+cover*(.24+.085*Math.cos(2*theta+.8)+.05*Math.cos(theta)+.088*fold*(1-smooth(t,.6,.8)));
  v.x*=profile;v.z*=profile;
  v.applyMatrix4(back);p.setXYZ(i,v.x,v.y,v.z);
 }
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
}
export function tailorSleeves(group){
  const {rig,arms,name}=group.userData.authoredFPS;
  rig.updateWorldMatrix(true,true);
  for(const {hand,lower,side} of arms){
    const mesh=rig.getObjectByName('FPSSleeve_'+name+'_'+side);
    if(!mesh)continue;
    if(name==='carrion'||name==='ossuary'){shapeCanvas(mesh,lower,hand);fitWorkCuff(mesh,lower,hand);}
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
      material.customProgramCacheKey=()=>key()+'-oilskin-cuff-v3';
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
          vec3 thread=mix(vec3(.021,.031,.033),vec3(.105,.060,.032),tape);
          thread=mix(thread,vec3(.19,.118,.065),stripe);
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
