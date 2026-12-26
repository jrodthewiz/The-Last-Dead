import {actorDepthPass} from './skin-shadow.js';
import * as T from '../vendor/three.module.js';

// Only combine identical opaque Kit geometries. The main view's list is
// independent of the source tiles used by the mirror and shadow cameras.
export function createViewBatches(scene,tiles){
  const groups=new Map(),hidden=[],frustum=new T.Frustum(),projection=new T.Matrix4();
  for(const mesh of tiles){
    const shape=mesh.userData.kitShape;
    const grass=['fern','tuft','meadow','sedge'].includes(shape);
    const stone=shape==='shingle'||shape==='granite'||shape==='headland'||shape==='rock';
    const foliage=grass||shape==='crown'||shape==='pine'||shape==='trunk';
    // Keep large city blocks on their own buffers. Only small batches
    // of trim, fixtures and interiors benefit from a combined draw.
    const trim=(shape==='box'||shape==='cylinder'||shape==='cone')&&mesh.count<=512;
    if(!foliage&&!stone&&!trim&&shape!=='sphere')continue;
    // All remaining Kit instances are stationary. Trim and fixtures often
    // share one tile across several rooms, usually behind the viewer.
    // In the eye pass the cutout sprays already supply both ranges of
    // fine needles. Preserve each full fan on its sun and mirror source.
    if(!groups.has(shape))groups.set(shape,{tiles:[],total:0});
    const group=groups.get(shape);
    group.tiles.push({mesh,inView:false,whole:false,selected:new Uint8Array(mesh.count)});group.total+=mesh.count;
  }
  // Sprays have a live prefix that changes as the player moves. Only
  // combine layers sharing their actual template and material.
  for(const mesh of scene.children){
    if(!mesh.userData.sprayLayer)continue;
    const key=mesh.geometry.uuid+mesh.material.uuid;
    if(!groups.has(key))groups.set(key,{tiles:[],total:0,spray:true});
    const group=groups.get(key);
    group.tiles.push({mesh,inView:false,version:-1,whole:false,selected:new Uint8Array(mesh.instanceMatrix.count)});
    group.total+=mesh.instanceMatrix.count;
  }
  for(const group of groups.values()){
    const source=group.tiles[0].mesh,capacity=Math.min(group.total,8192);
    const g=new T.BufferGeometry();
    g.setIndex(source.geometry.index);
    for(const [name,attr] of Object.entries(source.geometry.attributes)){
      g.setAttribute(name,attr.isInstancedBufferAttribute?
        new T.InstancedBufferAttribute(new Float32Array(capacity*attr.itemSize),attr.itemSize):attr);
    }
    if(source.userData.kitShape==='pine'&&source.geometry.userData.coreCount)g.setDrawRange(0,source.geometry.userData.coreCount);
    const batch=group.batch=new T.InstancedMesh(g,source.material,capacity);
    batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    batch.visible=false;batch.frustumCulled=false;batch.receiveShadow=true;
    group.attributes=[batch.instanceMatrix,batch.instanceColor,g.attributes.artRole,g.attributes.artMeta];
    if(group.spray){
      group.attributes.length=2;
      batch.name='Visible '+source.name;
      batch.receiveShadow=source.receiveShadow;
    }
    for(const a of group.attributes)a.setUsage(T.DynamicDrawUsage);
    scene.add(batch);
  }
  // Cut only tiles crossing a frustum plane. Interior tiles keep the fast
  // contiguous copy, and neither path alters the source for the sun pass.
  function entirelyInside(bounds){
    for(const plane of frustum.planes)if(plane.distanceToPoint(bounds.center)<bounds.radius)return false;
    return true;
  }
  const sphere=new T.Sphere(),matrix=new T.Matrix4();
  function selectInstances(tile){
    const {mesh,selected}=tile;
    let changed=false;
    // Only tiles crossing a frustum plane need individual bounds. Static
    // Kit transforms keep them for life. Refresh spray bounds in place
    // when the live prefix changes, even while the whole tile is in view.
    if(!tile.bounds||tile.refresh){
      tile.bounds??=new Float64Array(mesh.instanceMatrix.count*4);
      tile.refresh=false;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        sphere.copy(mesh.geometry.boundingSphere);
        // Match the local-space wind envelope used by leafLayers.update.
        if(mesh.userData.sprayLayer)sphere.radius+=1.6;
        sphere.applyMatrix4(matrix);
        sphere.center.toArray(tile.bounds,i*4);
        tile.bounds[i*4+3]=sphere.radius+2; // cover wind and blade bend on shared batches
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
  function packInstances(mesh,selected,batch,at){
    const src=mesh.geometry.attributes,dst=batch.geometry.attributes;
    for(let i=0;i<mesh.count;i++){
      if(!selected[i])continue;
      mesh.getMatrixAt(i,matrix);
      batch.setMatrixAt(at,matrix);
      batch.instanceColor.copyAt(at,mesh.instanceColor,i);
      if(!mesh.userData.sprayLayer){
        dst.artRole.copyAt(at,src.artRole,i);
        dst.artMeta.copyAt(at,src.artMeta,i);
      }
      at++;
    }
    return at;
  }
  return {
    prepare(camera){
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
      for(const group of groups.values()){
        const {tiles,batch,attributes}=group;
        let dirty=group.overflow,count=0;
        for(const tile of tiles){
          const m=tile.mesh;
          const visible=m.visible&&frustum.intersectsSphere(m.boundingSphere);
          if(visible!==tile.inView){dirty=true;tile.inView=visible;}
          if(visible&&group.spray&&tile.version!==m.instanceMatrix.version){
            tile.version=m.instanceMatrix.version;tile.refresh=true;dirty=true;
          }
          if(visible){
            const whole=entirelyInside(m.boundingSphere);
            if(whole!==tile.whole){dirty=true;tile.whole=whole;}
            if(!whole&&selectInstances(tile))dirty=true;
          }
          if(visible)count+=m.count;
        }
        group.overflow=count>batch.instanceMatrix.count;
        if(!count||group.overflow)continue;
        let at=0;
        for(const {mesh:m,inView,selected,whole} of tiles)if(inView){
          hidden.push(m);
          if(!dirty)continue;
          if(!whole){at=packInstances(m,selected,batch,at);continue;}
          if(group.spray){
            batch.instanceMatrix.array.set(m.instanceMatrix.array.subarray(0,m.count*16),at*16);
            batch.instanceColor.array.set(m.instanceColor.array.subarray(0,m.count*3),at*3);
            at+=m.count;
            continue;
          }
          const attrs=m.geometry.attributes;
          batch.instanceMatrix.array.set(m.instanceMatrix.array,at*16);
          batch.instanceColor.array.set(m.instanceColor.array,at*3);
          attributes[2].array.set(attrs.artRole.array,at);
          attributes[3].array.set(attrs.artMeta.array,at*4);
          at+=m.count;
        }
        count=dirty?at:batch.count;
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
export function packSunTile(source,frustum,out,tile=null){
  const sphere=new T.Sphere(),matrix=new T.Matrix4(),g=source.geometry;
  if(!g.boundingSphere)g.computeBoundingSphere();
  // The Kit never moves. Moving the light changes membership, not the
  // transforms. Keep the GPU buffer intact if the same instances survive.
  if(tile&&!tile.bounds){
    tile.bounds=new Float64Array(source.count*4);
    tile.indices=new Int32Array(source.count).fill(-1);
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,matrix);
      sphere.copy(g.boundingSphere).applyMatrix4(matrix);
      sphere.center.toArray(tile.bounds,4*i);
      tile.bounds[4*i+3]=sphere.radius;
    }
  }
  let n=0,first=source.count;
  for(let i=0;i<source.count;i++){
    if(tile){
      sphere.center.fromArray(tile.bounds,4*i);
      sphere.radius=tile.bounds[4*i+3];
    }else{
      source.getMatrixAt(i,matrix);
      sphere.copy(g.boundingSphere).applyMatrix4(matrix);
    }
    if(!frustum.intersectsSphere(sphere))continue;
    if(!tile||tile.indices[n]!==i){
      if(tile){tile.indices[n]=i;source.getMatrixAt(i,matrix);}
      first=Math.min(first,n);
      out.setMatrixAt(n,matrix);
    }
    n++;
  }
  out.count=n;
  if(n>first){
    out.instanceMatrix.clearUpdateRanges();
    out.instanceMatrix.addUpdateRange(first*16,(n-first)*16);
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
  const centre=new T.Vector3(Infinity,0,0),saved=[],casters=[];
  let cache=null,valid=false,anchor=null,previousHook,stillFrames=0;
  renderer.domElement?.addEventListener('webglcontextrestored',()=>{valid=false;});
  // The final static draw is the boundary between the immutable tiles
  // and every moving caster. Snapshot depth just before that draw so
  // the same callback can restore it on subsequent stationary frames.
  function transferDepth(){
    const map=sun.shadow.map;
    if(!cache){
      cache=new T.WebGLRenderTarget(map.width,map.height);
      cache.depthTexture=new T.DepthTexture(map.width,map.height,map.depthTexture.type);
      renderer.initRenderTarget(cache);
    }
    const a=map.depthTexture,b=cache.depthTexture;
    renderer.copyTextureToTexture(valid?b:a,valid?a:b);
    renderer.setRenderTarget(map);
    valid=true;
  }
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
      casters.length=0;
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
          packSunTile(s,frustum,proxy,entry);
          entry.centre.copy(sun.position);
        }
        s.castShadow=false;
        entry.replaced=true;
        if(proxy.count)casters.push(proxy);
      }
      stillFrames=centre.equals(sun.position)?stillFrames+1:0;
      centre.copy(sun.position);
      const map=shadow.map;
      if(cache&&(!map||cache.width!==map.width||cache.height!==map.height||
          cache.depthTexture.type!==map.depthTexture?.type)){
        cache.dispose();cache=null;valid=false;
      }
      const reuse=stillFrames>=3&&casters.length>8&&map?.depthTexture&&
        shadow.map.width===shadow.mapSize.x&&shadow.map.height===shadow.mapSize.y;
      if(!reuse||saved.length!==casters.length||casters.some((m,i)=>
        m!==saved[i].mesh||m.geometry.drawRange.count!==saved[i].count))valid=false;
      if(reuse){
        if(!valid){
          saved.length=0;
          for(const mesh of casters)saved.push({mesh,count:mesh.geometry.drawRange.count});
        }
        anchor=casters.at(-1);
        previousHook=anchor.onBeforeShadow;
        anchor.onBeforeShadow=transferDepth;
      }
      if(!reuse)extra.children.push(scene);
      if(valid)extra.children.push(anchor);
      else for(const m of casters)extra.children.push(m);
      if(reuse)extra.children.push(scene);
      return original.call(this,lights,extra,camera);
    }finally{
      if(anchor){anchor.onBeforeShadow=previousHook;anchor=null;}
      actors.end();
      for(const entry of entries)if(entry.replaced){
        entry.source.castShadow=true;
        entry.replaced=false;
      }
      extra.children.length=0;
    }
  };
}

// Fully fogged draws have no UV or normal seams. Share coincident
// corners while preserving every triangle and its winding.
// Beyond the fully opaque fog plane, the brushwork of a facade only
// contributes its silhouette. Keep wall sheets even when paper thin,
// and tall masts even when narrow. Drop short trim with two thin axes.
export function horizonTransforms(shape,items,matrices){
  if(shape!=='box'&&shape!=='cylinder')return matrices;
  const retained=[];
  for(let i=0;i<items.length;i++){
    const {sx,sy,sz}=items[i];
    const x=Math.abs(sx),y=Math.abs(sy),z=Math.abs(sz);
    const span=Math.max(x,y,z);
    const width=Math.max(Math.min(x,y),Math.min(y,z),Math.min(x,z));
    if(width>=1.04||span>=5.8)retained.push(i);
  }
  if(retained.length===items.length)return matrices;
  const out=new Float32Array(retained.length*16);
  for(let j=0;j<retained.length;j++){
    const start=retained[j]*16;
    out.set(matrices.subarray(start,start+16),j*16);
  }
  return out;
}

export function horizonGeometry(source){
  const g=new T.BufferGeometry(),p=source.attributes.position,points=[],keys=new Map(),index=[];
  for(let i=0;i<(source.index?.count??p.count);i++){
    const v=source.index?source.index.getX(i):i;
    const x=p.getX(v),y=p.getY(v),z=p.getZ(v),key=x+','+y+','+z;
    if(!keys.has(key)){keys.set(key,points.length/3);points.push(x,y,z);}
    index.push(keys.get(key));
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(index);
  return g;
}
