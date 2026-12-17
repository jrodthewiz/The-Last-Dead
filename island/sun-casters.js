import {actorDepthPass} from './skin-shadow.js';
import * as T from '../vendor/three.module.js';

// Only combine identical opaque Kit geometries. The main view's list is
// independent of the source tiles used by the mirror and shadow cameras.
export function createViewBatches(scene,tiles){
  const groups=new Map(),hidden=[],frustum=new T.Frustum(),projection=new T.Matrix4();
  for(const mesh of tiles){
    const shape=mesh.userData.kitShape;
    const grass=['fern','tuft','meadow','sedge'].includes(shape);
    if(!grass&&!['pine','trunk','crown','rock','sphere','granite','headland','shingle'].includes(shape))continue;
    for(const level of shape==='pine'?['near','far']:['all']){
      const key=shape+level;
      if(!groups.has(key))groups.set(key,{level,tiles:[],total:0,grass});
      const group=groups.get(key);
      group.tiles.push({mesh,inView:false,selected:grass?new Uint8Array(mesh.count):null});group.total+=mesh.count;
    }
  }
  for(const group of groups.values()){
    const source=group.tiles[0].mesh,capacity=Math.min(group.total,8192);
    const g=new T.BufferGeometry();
    g.setIndex(source.geometry.index);
    for(const [name,attr] of Object.entries(source.geometry.attributes)){
      g.setAttribute(name,attr.isInstancedBufferAttribute?
        new T.InstancedBufferAttribute(new Float32Array(capacity*attr.itemSize),attr.itemSize):attr);
    }
    if(group.level==='far')g.setDrawRange(0,source.geometry.userData.coreCount);
    const batch=group.batch=new T.InstancedMesh(g,source.material,capacity);
    batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    batch.visible=false;batch.frustumCulled=false;batch.receiveShadow=true;
    group.attributes=[batch.instanceMatrix,batch.instanceColor,g.attributes.artRole,g.attributes.artMeta];
    for(const a of group.attributes)a.setUsage(T.DynamicDrawUsage);
    scene.add(batch);
  }
  // Ground cover tiles can straddle the camera. Keep the original
  // distance gate, then reject individual clumps behind the view.
  const sphere=new T.Sphere(),matrix=new T.Matrix4();
  function selectGrass(tile){
    const {mesh,selected}=tile;
    let changed=false;
    // These Kit transforms are immutable. Only allocate bounds for
    // ground-cover tiles actually visited by the player.
    if(!tile.bounds){
      tile.bounds=new Float64Array(mesh.count*4);
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        sphere.center.toArray(tile.bounds,i*4);
        tile.bounds[i*4+3]=sphere.radius+2; // wind and blade bend
      }
    }
    for(let i=0;i<mesh.count;i++){
      sphere.center.fromArray(tile.bounds,i*4);
      sphere.radius=tile.bounds[i*4+3];
      const visible=Number(frustum.intersectsSphere(sphere));
      if(selected[i]!==visible){changed=true;selected[i]=visible;}
    }
    return changed;
  }
  function packGrass(mesh,selected,batch,at){
    const src=mesh.geometry.attributes,dst=batch.geometry.attributes;
    for(let i=0;i<mesh.count;i++){
      if(!selected[i])continue;
      mesh.getMatrixAt(i,matrix);
      batch.setMatrixAt(at,matrix);
      batch.instanceColor.copyAt(at,mesh.instanceColor,i);
      dst.artRole.copyAt(at,src.artRole,i);
      dst.artMeta.copyAt(at,src.artMeta,i);
      at++;
    }
    return at;
  }
  return {
    prepare(camera){
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
      for(const group of groups.values()){
        const {tiles,batch,level,attributes}=group;
        let dirty=group.overflow,count=0;
        for(const tile of tiles){
          const m=tile.mesh;
          const visible=m.visible&&(level==='all'||(level==='near')===(m.geometry.drawRange.count===Infinity))&&frustum.intersectsSphere(m.boundingSphere);
          if(visible!==tile.inView){dirty=true;tile.inView=visible;}
          if(visible&&group.grass&&selectGrass(tile))dirty=true;
          if(visible)count+=m.count;
        }
        group.overflow=count>batch.instanceMatrix.count;
        if(!count||group.overflow)continue;
        let at=0;
        for(const {mesh:m,inView,selected} of tiles)if(inView){
          hidden.push(m);
          if(!dirty)continue;
          if(group.grass){at=packGrass(m,selected,batch,at);continue;}
          const attrs=m.geometry.attributes;
          batch.instanceMatrix.array.set(m.instanceMatrix.array,at*16);
          batch.instanceColor.array.set(m.instanceColor.array,at*3);
          attributes[2].array.set(attrs.artRole.array,at);
          attributes[3].array.set(attrs.artMeta.array,at*4);
          at+=m.count;
        }
        if(group.grass)count=dirty?at:batch.count;
        batch.count=count;
        if(!count)continue;
        batch.visible=true;
        if(dirty)for(const a of attributes){
          a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true;
        }
      }
      for(const mesh of hidden)mesh.visible=false;
    },
    restore(){
      for(const mesh of hidden)mesh.visible=true;
      hidden.length=0;
      for(const group of groups.values())group.batch.visible=false;
    }
  };
}

// The main camera sees entire forest tiles. The 112 m sun camera only
// needs the instances intersecting its six planes. Keep the original
// geometry and draw range (including the pine detail transition).
export function packSunTile(source,frustum,out){
  const sphere=new T.Sphere(),matrix=new T.Matrix4(),g=source.geometry;
  if(!g.boundingSphere)g.computeBoundingSphere();
  let n=0;
  for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,matrix);
    sphere.copy(g.boundingSphere).applyMatrix4(matrix);
    if(frustum.intersectsSphere(sphere))out.setMatrixAt(n++,matrix);
  }
  out.count=n;
  out.instanceMatrix.clearUpdateRanges();
  if(n){
    out.instanceMatrix.addUpdateRange(0,n*16);
    out.instanceMatrix.needsUpdate=true;
  }
}

export function installSunCasters(renderer,scene,sun,tiles,mainCamera,enemies=[]){
  const actors=actorDepthPass(enemies);
  const view=createViewBatches(scene,tiles);
  const before=scene.onBeforeRender,after=scene.onAfterRender;
  scene.onBeforeRender=function(...args){
    before.apply(this,args);
    if(args[2]===mainCamera)view.prepare(mainCamera);
  };
  scene.onAfterRender=function(...args){view.restore();after.apply(this,args);};
  const pass=renderer.shadowMap,original=pass.render;
  const bounds=new T.Sphere(),extra=new T.Group(),entries=[];
  // A transient shadow draw list. No scene nodes are reparented.
  extra.children.push(scene);
  for(const source of tiles){
    if(!source.castShadow||source.count<12)continue;
    entries.push({source,proxy:null,centre:new T.Vector3(Infinity,0,0)});
  }
  pass.render=function(lights,root,camera){
    // Three has already collected the main render list by this point.
    if(root===scene)view.restore();
    const shadow=sun.shadow;
    if(root!==scene||lights.length!==1||lights[0]!==sun||!shadow.needsUpdate||this.type!==T.PCFShadowMap){
      return original.call(this,lights,root,camera);
    }
    shadow.updateMatrices(sun);
    const frustum=shadow.getFrustum();
    try{
      actors.begin();
      for(const entry of entries){
        const s=entry.source;
        if(!s.visible||!s.castShadow||!camera.layers.test(s.layers))continue;
        bounds.copy(s.boundingSphere).applyMatrix4(s.matrixWorld);
        if(!frustum.intersectsSphere(bounds))continue;
        if(!entry.proxy){
          entry.proxy=new T.InstancedMesh(s.geometry,s.material,s.count);
          entry.proxy.instanceMatrix.setUsage(T.DynamicDrawUsage);
          entry.proxy.castShadow=true;
          entry.proxy.frustumCulled=false;
        }
        const proxy=entry.proxy;
        if(!entry.centre.equals(sun.position)){
          packSunTile(s,frustum,proxy);
          entry.centre.copy(sun.position);
        }
        s.castShadow=false;
        entry.replaced=true;
        if(proxy.count)extra.children.push(proxy);
      }
      return original.call(this,lights,extra,camera);
    }finally{
      actors.end();
      for(const entry of entries)if(entry.replaced){
        entry.source.castShadow=true;
        entry.replaced=false;
      }
      extra.children.length=1;
    }
  };
}
