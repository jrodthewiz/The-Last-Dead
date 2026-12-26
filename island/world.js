import {createRoomLight,roomLight} from './room-light.js';
import {horizonGeometry} from './sun-casters.js';
import {ferryPier} from './ferry-pier.js';
import {berthFerry,EAST_FERRY_X,hullDistanceGLSL} from './ferry-shell.js';
import {ferryTopside} from './ferry-topside.js';
import {ferryQueue} from './ferry-queue.js';
import {leafLayers} from './leaf-sprays.js';
import {coastalTrunk,shorePine,broadCrown,SPRAY_RANGE} from './coastal-canopy.js';
import {freezeLocalTransforms} from './render-lifecycle.js';
import {TRAILS,reservedPlace} from './places.js';
import {placeDetails} from './place-art.js';
import {buildInterior,compilePieces} from './interior-plan.js';
import {createInteriorContactMaterial} from './interior-contact.js';
import {keeperToolGeometries} from './keeper-hatchet.js';
import {printCapeChart,manifestMaterial} from './cape-chart.js';
import {intakeBottleGeometry} from './intake-desk.js';
import {waitingFrameGeometry} from './waiting-bench.js';
import {serviceBottleGeometry} from './keeper-rack.js';
import {serviceToolGeometries} from './keeper-tool-board.js';
import {quayShadowMesh} from './berth-contact.js';
import {cityIdentity,COASTAL_CAFE_FINISH,isCoastalCafe} from './city-identity.js';
import {cityForecourtPlan} from './city-forecourts.js';
import {civicCraftPlan} from './civic-craft.js';
import {routeCraft} from './route-craft.js';
import {domesticExteriorPlan} from './domestic-exteriors.js';
import {compileWorldLabels,worldBoardMaterial,weatherBoard,saltBoard} from './world-labels.js';
import {houseShell,stormWindow} from './house-shell.js';
import {cottageFloorLight} from './cottage-floor-light.js';
import {consoleMaterial} from './retro-materials.js';
import {bakeLocalAO,bakeFoliageAO,artDetailDebug} from './detail-materials.js';
import {paintArchitecture,paintTerrain,paintBridge,skyNoise,createWetCityMaterial,lampUniforms} from './surface-art.js';
import {planarReflUniforms} from './planar-reflection.js';
import {createCapeGroundAtlas} from '../assets/forest-kit/ground-atlas.js';
import {coastalBotany,streetCraft} from './visual-details.js';
import {createCoastalMotion} from './coastal-motion.js';
import {createSettlementLife} from './settlement-life.js';
import {buildSettlement} from './settlement-art.js';
import {FRONTAGES,settlementReserved} from './settlement-plan.js';
import {accessSurface,accessReserved} from './access-plan.js';
import {treeContactShadowGeometry} from './tree-contact-shadows.js';
import * as T from '../vendor/three.module.js';
import {coastLine} from './coast-line.js';
import {coastPoles,TERRAIN,CITY_GROUND,ROADS,LANDMARKS,HOSPITAL_GENERATOR,random,terrainHeight,baseHeight,bridgeHeight,bridgeAbutments,roadAt,clamp,groundHeight,stationPosition,entranceHeight} from './data.js';

import {authoredDetails} from './authored-details.js';

const up=new T.Vector3(0,1,0),dummy=new T.Object3D();
const COLORS={stone:0xb3baa5,wood:0x796849,darkwood:0x4b5141,roof:0x5b7976,road:0x6b7369,cream:0xded7b6,metal:0x405a55,glass:0x4e7779,leaf:0x607c49};
// Module registry, grouped by geometry/material and spatial tile. Per-instance
// colours retain the art palette; tile bounds retain useful frustum culling.
function grainTexture(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),rng=random(817),pixels=ctx.createImageData(64,64);for(let i=0;i<pixels.data.length;i+=4){const n=222+Math.floor(rng()*30);pixels.data[i]=n;pixels.data[i+1]=n;pixels.data[i+2]=n;pixels.data[i+3]=255;}ctx.putImageData(pixels,0,0);const texture=new T.CanvasTexture(c);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace;return texture;}
const grain=grainTexture();
// Fractured granite. The same displaced surface casts the shadow and
// defines the skyline, including on fully fogged tiles.
export function granite(detail=1){
 const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const seam=Math.sin(7*x+2*z+3*y)*Math.cos(4*z-2*y);
   const k=1+.08*seam+.042*Math.sin(15*z-3*x)+.032*Math.cos(19*y+7*x);
   const ledge=Math.min(y*.97,.69-.15*x+.075*z+.08*seam);
   p.setXYZ(i,x*k+.13*y,ledge*k+.027*Math.sin(17*x-5*z),z*k-.07*x);
 }
 // Retain the radial normals for the weathered edges. The fragment
 // shader blends these with each fracture plane.
 return g;
}

// Offset spurs curl down to the Sound. Both banks share a single opaque
// draw. The closer bank needs the extra skyline samples across the docks.
function outerCoast(scene){
 const positions=[],colors=[],indices=[],seed=random(705);
 const samples=Float32Array.from({length:2048},()=>seed()-.5);
 function noise(value){
   const n=Math.floor(value),f=value-n;
   return T.MathUtils.lerp(samples[n&2047],samples[(n+1)&2047],f*f*(3-2*f));
 }
 for(let row=0;row<2;row++){
   const start=positions.length/3,steps=row?672:960;
   for(let i=0;i<=steps;i++){
     const s=i/steps*2-1,z=2688*s*(.67+.33*s*s),u=z+row*651;
     const mass=84+45*Math.sin(u*.0061)+35*Math.cos(u*.0132)+19*Math.sin(u*.032);
     const crest=Math.max(19,mass*.8+row*70+noise(u*.024)*35+noise(u*.083)*12+noise(u*.27)*6);
     for(let k=0;k<=6;k++){
       const t=k/6;
       const run=u+43*(1-t)*noise(u*.009+26)+12*Math.sin(t*3+u*.018);
       const fold=noise(run*.024)+.46*noise(run*.074+t)+.20*noise(run*.198);
       const h=-9+t*(crest+9)+fold*33*t*(1-t);
       const x=1520+row*480+193*t+52*Math.sin(.009*u)+fold*(39-17*t);
       positions.push(x,h,z);
       // Broad forested faces below exposed rock, lit from the west.
       const aspect=noise(run*.017-4)+.48*noise(run*.046)+.26*noise(run*.145);
       const rock=T.MathUtils.smoothstep(h+fold*22,74,135);
       const light=.098+.115*row+.056*rock+.088*aspect+.05*fold;
       colors.push(.55*light,.83*light,light);
       if(i&&k){
         const j=start+i*7+k;
         indices.push(j-8,j-1,j,j-8,j,j-7);
       }
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vCoast;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nvCoast=position;');
   shader.fragmentShader='varying vec3 vCoast;\n'+skyNoise+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     // Horizontal streamers drape over the folds instead of following the
     // mesh triangles. Anchor both the rock and marine layer in world space.
     vec2 coast=vCoast.zx;
     float range=distance(cameraPosition,vCoast);
     float veil=artField(coast*.008);
     float level=vCoast.y+44.*(veil-.5)+11.*(artNoise(coast*.034)-.5);
     float bank=1.-smoothstep(-18.,84.,level);
     float strand=artField(vec2(coast.x*.011+coast.y*.004,level*.049));
     float mist=smoothstep(.40,.84,strand)*(1.-smoothstep(48.,135.,level));
     float grain=artField(vec2(coast.x+coast.y*.35,vCoast.y*.62)*.15);
     diffuseColor.rgb*=1.+.38*(grain-.5)*(1.-smoothstep(550.,1150.,range));
     float haze=1.-exp(-max(range-260.,0.)*.00108);
     float fog=1.-(1.-.83*bank)*(1.-.74*mist)*(1.-.85*haze);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.344,.424)*(.94+.14*veil),fog);
   `);
 };
 const ridge=new T.Mesh(geo,material);
 ridge.name='Outer Sound ridges';scene.add(ridge);
}
class Kit {
  constructor(scene,buildings){this.scene=scene;this.parts=new Map();this.labels=[];this.surface=0;this.roomTag=0;this.geometries={box:new T.BoxGeometry(1,1,1),cone:new T.ConeGeometry(1,1,7),dial:new T.CylinderGeometry(1,1,1,12).rotateX(Math.PI/2),cylinder:new T.CylinderGeometry(1,1,1,7),basin:new T.LatheGeometry([[0,-.5],[.66,-.5],[.85,-.40],[1,.30],[1.02,.43],[.96,.50],[.88,.43],[.86,.27],[.65,-.22],[0,-.22]].map(([r,y])=>new T.Vector2(r,y)),10),mug:new T.LatheGeometry([[0,-.5],[.80,-.5],[.91,-.43],[1,.40],[1,.47],[.96,.50],[.82,.47],[.82,.37],[.75,-.31],[0,-.31]].map(([r,y])=>new T.Vector2(r,y)),8),rock:new T.IcosahedronGeometry(1,0),granite:granite(4),shingle:granite(2),headland:granite(5),sphere:new T.IcosahedronGeometry(1,1)};for(const geometry of Object.values(this.geometries))bakeLocalAO(geometry);this.material=paintArchitecture(new T.MeshStandardMaterial({color:0xffffff,flatShading:true,roughness:1,metalness:0,envMapIntensity:1.05}),cottageFloorLight(T,buildings));this.count=0;}
  add(shape,x,y,z,sx,sy,sz,color,ry=0,q=null,role=this.surface,roomTag=this.roomTag){const foliage=shape==='fern'||shape==='tuft'||shape==='meadow'||shape==='sedge',interior=!!this.interior,tile=interior?120:shape==='sedge'?52:foliage?84:shape==='pine'?128:210,distance=interior?96:shape==='sedge'?60:shape==='meadow'?48:shape==='tuft'?30:shape==='fern'?65:215,detail=interior||foliage||(shape!=='pine'&&shape!=='trunk'&&Math.max(sx,sy,sz)<2.1),key=interior?`room:${shape}:${this.interior}`:`world:${shape}:${Math.floor(x/tile)},${Math.floor(z/tile)}:${detail}`;if(!this.parts.has(key))this.parts.set(key,{shape,items:[],detail,distance,roomTile:this.interior||null});this.parts.get(key).items.push({x,y,z,sx,sy,sz,color,ry,q,role,roomTag});this.count++;}
  label(p){this.labels.push({...p,roomTile:this.interior||null});this.count++;}
  box(x,y,z,w,h,d,c,r=0,role=this.surface,roomTag=this.roomTag){this.add('box',x,y,z,w,h,d,c,r,null,role,roomTag);}
  rod(a,b,r,c){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av),m=av.add(bv).multiplyScalar(.5);this.add('cylinder',m.x,m.y,m.z,r,d.length(),r,c,0,new T.Quaternion().setFromUnitVectors(up,d.normalize()));}
  finish(){
    if(this.gables){
      const {positions,colors}=this.gables;
      this.scene.add(new T.Mesh(surface(positions,colors),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85,metalness:.02})));
    }
    const leaves=leafLayers(this.scene,this.material.userData.wind);
    // Once every vertex is beyond fogFar, lighting cannot contribute. Retain
    // exact silhouettes and world-space fog, including the low marine layer.
    const skyline=new Map(),forward=new T.Vector3(),fogOnly=new T.MeshBasicMaterial();
    const frustum=new T.Frustum(),projection=new T.Matrix4();
    let calls=0,roomContactMaterial=null,chartMaterial=null;const detailMeshes=[],pineTiles=[],sunTiles=[],roomBounds=new Map();
    Object.assign(this.geometries,keeperToolGeometries(T),serviceToolGeometries(T));
    this.geometries['waiting-frame']=waitingFrameGeometry(T);
    this.geometries['service-bottle']=serviceBottleGeometry(T);
    const chart=this.geometries['cape-chart']=new T.BoxGeometry(1,1,1);
    // Leave paper edges and the unprinted back a single margin colour.
    for(let i=0;i<chart.attributes.uv.count;i++)if(chart.attributes.normal.getY(i)<.5)chart.attributes.uv.setXY(i,.01,.01);
    this.geometries['intake-bottle']=intakeBottleGeometry(T);
    this.geometries['manifest-page']=chart.clone();
    this.geometries['wall-chart']=chart.clone().rotateX(Math.PI/2);
    this.geometries['room-contact']=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    for(const {shape,items,detail,distance,roomTile} of this.parts.values()){
      const contact=shape==='room-contact';
      const sourceGeo=this.geometries[shape];
      if(!sourceGeo.attributes.artAO){
        if(shape==='fern'||shape==='tuft'||shape==='meadow'||shape==='sedge')bakeFoliageAO(sourceGeo);else bakeLocalAO(sourceGeo);
      }
      const geometry=sourceGeo.clone();
      const roles=new Float32Array(items.length),meta=new Float32Array(items.length*4);
      for(let i=0;i<items.length;i++){
        const p=items[i],r=p.role;roles[i]=r;
        const isWall=r===1,isFoundation=r===7,isRoom=!!roomTile||p.roomTag>.1;
        const topAO=isRoom?.70:isWall?.46:isFoundation?.60:1.;
        const botAO=isRoom?.66:(isWall||isFoundation)?.50:r===2?.76:1.;
        const tag=p.roomTag>0?p.roomTag:(roomTile?.5:0);
        meta[i*4]=topAO;meta[i*4+1]=botAO;meta[i*4+2]=tag;meta[i*4+3]=p.sy;
      }
      geometry.setAttribute('artRole',new T.InstancedBufferAttribute(roles,1));
      geometry.setAttribute('artMeta',new T.InstancedBufferAttribute(meta,4));
      if(contact)roomContactMaterial??=createInteriorContactMaterial(T);
      const printed=shape==='cape-chart'||shape==='wall-chart';
      if(printed)chartMaterial??=printCapeChart(T);
      const material=contact?roomContactMaterial:printed?chartMaterial:
        shape==='manifest-page'?manifestMaterial(T):this.material;
      const mesh=new T.InstancedMesh(geometry,material,items.length);
      for(let i=0;i<items.length;i++){const p=items[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.sx,p.sy,p.sz);dummy.rotation.set(0,p.ry,0);if(p.q)dummy.quaternion.copy(p.q);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(p.color));}
      mesh.computeBoundingSphere();mesh.receiveShadow=!contact;mesh.castShadow=!contact&&shape!=='fern'&&shape!=='tuft'&&shape!=='meadow'&&shape!=='sedge';this.scene.add(mesh);
      let bounds=mesh.boundingSphere;
      mesh.userData.kitShape=shape;if(!contact)sunTiles.push(mesh);
      calls+=leaves.add(shape,mesh);
      if(shape==='pine')pineTiles.push({geometry,bounds});
      if(roomTile){if(!roomBounds.has(roomTile))roomBounds.set(roomTile,new T.Sphere());bounds=roomBounds.get(roomTile);bounds.union(mesh.boundingSphere);}
      if(!detail&&shape!=='pine'&&shape!=='crown'){
        if(!skyline.has(shape))skyline.set(shape,{tiles:[],capacity:0});
        const group=skyline.get(shape);
        group.tiles.push({mesh,selected:false});group.capacity+=mesh.count;
      }
      if(detail)detailMeshes.push({mesh,distance,bounds,room:!!roomTile});calls++;
    }
    // Each building belongs to one room tile, including its offset lettering.
    // All shapes and lettering in that tile share one visibility decision.
    // A plaque must never survive after its backing or partition disappears.
    for(const p of this.labels)if(p.roomTile){if(!roomBounds.has(p.roomTile))roomBounds.set(p.roomTile,new T.Sphere());roomBounds.get(p.roomTile).union(new T.Sphere(new T.Vector3(p.x,p.y,p.z),Math.hypot(p.w,p.h)/2));}
    // Far tiles use exactly the same transforms but no surface lighting.
    // Pack only visible tiles, and reuse the upload until membership changes.
    for(const [shape,group] of skyline){
      const g=this.geometries[shape];
      const batch=group.batch=new T.InstancedMesh(shape==='box'||shape==='cylinder'?horizonGeometry(g):g.clone(),fogOnly,group.capacity);
      batch.name='Marine horizon '+shape;
      batch.frustumCulled=false;batch.visible=false;batch.count=0;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.scene.add(batch);
    }
    this.parts.clear();for(const g of Object.values(this.geometries))g.dispose();const labels=compileWorldLabels(this.scene,this.labels,roomBounds);
    const lastPosition=new T.Vector3(Infinity,Infinity,Infinity);
    let lastRoomScale=0;
    return {modules:this.count,batches:calls+labels.batches,detailRoots:detailMeshes.map(d=>d.mesh),sunTiles,labels,update(camera,roomScale=1,view=null){leaves.update(camera);
      if(view)view.getWorldDirection(forward);
      const horizon=view?.isPerspectiveCamera&&view.parent?.fog?.isFog?view.parent.fog.far:Infinity;
      const depth=forward.dot(camera);
      if(Number.isFinite(horizon)){
        projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
        frustum.setFromProjectionMatrix(projection,view.coordinateSystem,view.reversedDepth);
      }
      for(const {tiles,batch} of skyline.values()){
        let dirty=false;
        for(const tile of tiles){
          const mesh=tile.mesh,b=mesh.boundingSphere;
          mesh.visible=forward.dot(b.center)-depth-b.radius<=horizon;
          const selected=!mesh.visible&&frustum.intersectsSphere(b);
          if(selected!==tile.selected){tile.selected=selected;dirty=true;}
        }
        if(!dirty)continue;
        batch.count=0;
        for(const {mesh,selected} of tiles)if(selected){
          batch.instanceMatrix.array.set(mesh.instanceMatrix.array,batch.count*16);
          batch.count+=mesh.count;
        }
        batch.visible=batch.count>0;
        if(batch.visible){
          batch.instanceMatrix.clearUpdateRanges();
          batch.instanceMatrix.addUpdateRange(0,batch.count*16);
          batch.instanceMatrix.needsUpdate=true;
        }
      }
      // These distance tests do not depend on camera rotation. In a
      // stationary fight only the frustum-dependent skyline can change.
      if(lastRoomScale===roomScale&&lastPosition.distanceToSquared(camera)<.0001)return;
      lastPosition.copy(camera);lastRoomScale=roomScale;
      labels.update(camera,roomScale);
      for(const {geometry,bounds} of pineTiles){
        const near=camera.distanceToSquared(bounds.center)<(SPRAY_RANGE+bounds.radius+16)**2;
        geometry.setDrawRange(0,near?Infinity:geometry.userData.coreCount);
      }
      for(const {mesh,distance,bounds,room} of detailMeshes)mesh.visible=camera.distanceToSquared(bounds.center)<(distance*(room?roomScale:1)+bounds.radius)**2;}};
  }
}
function surface(vertices,colors){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;}
function buildTerrainGeometry(trees){
  const {minX,maxX,minZ,maxZ,step:s}=TERRAIN,color=new T.Color(),rng=random(711);
  // Forest-floor litter field: pine needles and leaf fall brown the ground
  // beneath and around every non-urban tree. Baked per grid vertex with a
  // spatial hash; the shader softens the edges with noise.
  const treeHash=new Map();
  for(const t of trees){if(t.urban)continue;const k=Math.floor(t.x/10)+','+Math.floor(t.z/10);if(!treeHash.has(k))treeHash.set(k,[]);treeHash.get(k).push(t);}
  const litterField=(x,z)=>{
    let best=0;const cx=Math.floor(x/10),cz=Math.floor(z/10);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const list=treeHash.get((cx+dx)+','+(cz+dz));if(!list)continue;
      for(const t of list){const r=8.5*(t.scale||1),d=Math.hypot(t.x-x,t.z-z),v=Math.min(1,Math.max(0,1-(d-r*.32)/(r*.85)));best=1-(1-best)*(1-v);}
    }
    return best;
  };
  const columns=Math.ceil((maxX-minX)/s),rows=Math.ceil((maxZ-minZ)/s),stride=columns+3;
  const heights=new Float64Array(stride*(rows+3));
  for(let row=-1;row<=rows+1;row++)for(let col=-1;col<=columns+1;col++)
    heights[(row+1)*stride+col+1]=baseHeight(minX+col*s,minZ+row*s);
  // Interpolate a shared slope field across grid edges; material transitions
  // should follow a bank rather than expose each triangle's separate normal.
  const vertexCount=columns*rows*6;
  const positions=new Float32Array(vertexCount*3),colors=new Float32Array(vertexCount*3);
  const normals=new Float32Array(vertexCount*3),uv=new Float32Array(vertexCount*2);
  const slopes=new Float32Array(vertexCount),litter=new Float32Array(vertexCount);
  const latticeNormals=new Float32Array(heights.length*3);
  const latticeSlopes=new Float32Array(heights.length),latticeLitter=new Float32Array(heights.length);
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
    const i=(row+1)*stride+col+1,dx=(heights[i+1]-heights[i-1])/(2*s),dz=(heights[i+stride]-heights[i-stride])/(2*s);
    const length=Math.hypot(dx,1,dz);
    latticeNormals[i*3]=-dx/length;latticeNormals[i*3+1]=1/length;latticeNormals[i*3+2]=-dz/length;
    latticeSlopes[i]=1-1/Math.sqrt(1+dx*dx+dz*dz);
    latticeLitter[i]=litterField(minX+col*s,minZ+row*s);
  }
  // Reject whole cells only where even the outermost road blend is zero.
  // All six vertices share a half-open range into the road uniforms.
  // Use the widest verge even for narrow trails so nearest-road ties
  // still resolve in authored order when widths differ.
  const roads=[...TRAILS,...ROADS],pad=Math.max(...roads.map(r=>r.width))*.5+7;
  const roadCells=new Uint16Array(vertexCount*2);
  let segment=0;
  for(const {points} of roads){
    for(let n=1;n<points.length;n++,segment++){
      const [x,z]=points[n-1],[u,v]=points[n];
      const left=Math.max(0,Math.floor((Math.min(x,u)-pad-minX)/s));
      const right=Math.min(columns,Math.ceil((Math.max(x,u)+pad-minX)/s));
      if(right<=left)continue;
      for(let row=Math.max(0,Math.floor((Math.min(z,v)-pad-minZ)/s));row<Math.min(rows,Math.ceil((Math.max(z,v)+pad-minZ)/s));row++)
        for(let k=(row*columns+left)*12;k<(row*columns+right)*12;k+=2){
          if(!roadCells[k+1])roadCells[k]=segment;
          roadCells[k+1]=segment+1;
        }
    }
  }
  let vertex=0;
  function emit(i){
    const x=minX+(i%stride-1)*s,z=minZ+(Math.floor(i/stride)-1)*s,k=vertex*3;
    positions[k]=x;positions[k+1]=heights[i];positions[k+2]=z;
    colors[k]=color.r;colors[k+1]=color.g;colors[k+2]=color.b;
    normals[k]=latticeNormals[i*3];normals[k+1]=latticeNormals[i*3+1];normals[k+2]=latticeNormals[i*3+2];
    uv[vertex*2]=x/12;uv[vertex*2+1]=z/12;
    slopes[vertex]=latticeSlopes[i];litter[vertex]=latticeLitter[i];vertex++;
  }
  function triangle(a,b,c,x){
    const y=(heights[a]+heights[b]+heights[c])/3;
    color.setHex(y<3.8?0xc4c199:y>62?0x8b9668:x>330?0x819875:0x718b4d);
    color.multiplyScalar(.965+rng()*.05);
    emit(a);emit(b);emit(c);
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const x=minX+col*s,i=(row+1)*stride+col+1;
    triangle(i,i+stride,i+1,x);
    triangle(i+1,i+stride,i+stride+1,x);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.setAttribute('artSlope',new T.BufferAttribute(slopes,1));
  geometry.setAttribute('artLitter',new T.BufferAttribute(litter,1));
  geometry.setAttribute('roadCell',new T.BufferAttribute(roadCells,2));
  return geometry;
}
function buildTerrain(scene,trees=[]){
  const geometry=buildTerrainGeometry(trees);
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:false,map:grain,roughness:1,metalness:0,envMapIntensity:.55});material.userData.artDebug=artDetailDebug;
  // Paint the roads on their actual terrain triangles. Separate draped strips
  // fight the ground at grid diagonals and create ragged shoulders on hills.
  const f=n=>Number(n).toFixed(3),segments=[],roadPaint=[],roads=[...TRAILS,...ROADS];
  const points=roads.flatMap(road=>road.points),padding=Math.ceil(Math.max(...roads.map(road=>road.width*.5))+.85);
  const low=axis=>f(Math.floor(Math.min(...points.map(p=>p[axis])))-padding);
  const high=axis=>f(Math.ceil(Math.max(...points.map(p=>p[axis])))+padding);
  // Outside this conservative rectangle even the widest shoulder contributes
  // zero. Inside it, keep the original nearest-segment and paint calculations.
  const roadBounds=`all(greaterThanEqual(land,vec2(${low(0)},${low(1)})))&&all(lessThanEqual(land,vec2(${high(0)},${high(1)})))`;
  const rounded=n=>Number(f(n));
  for(const road of roads){
    const color=new T.Color(road.width<6?0xb5ae86:COLORS.road);
    const paint=new T.Vector4(...[color.r,color.g,color.b,road.width*.5].map(rounded));
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i];
      segments.push(new T.Vector4(...[a[0],a[1],b[0],b[1]].map(rounded)));
      roadPaint.push(paint);
    }
  }
  const groundAtlas=createCapeGroundAtlas();
  material.onBeforeCompile=shader=>paintTerrain(shader,segments,roadPaint,roadBounds,groundAtlas);
  // Share the original grid buffers. Indexed tiles preserve every triangle,
  // seed and boundary normal while allowing per-camera frustum culling.
  const group=new T.Group(),{minX,maxX,minZ,maxZ,step}=TERRAIN;
  const columns=Math.ceil((maxX-minX)/step),rows=Math.ceil((maxZ-minZ)/step);
  const point=new T.Vector3(),position=geometry.attributes.position;
  const span=50;
  for(let row=0;row<rows;row+=span)for(let col=0;col<columns;col+=span){
    const strip=new T.BufferGeometry(),box=new T.Box3();
    for(const [key,attr] of Object.entries(geometry.attributes))strip.setAttribute(key,attr);
    const indices=[];
    for(let r=row;r<Math.min(rows,row+span);r++){
      const start=(r*columns+col)*6,end=(r*columns+Math.min(columns,col+span))*6;
      for(let i=start;i<end;i++){
        indices.push(i);
        box.expandByPoint(point.fromBufferAttribute(position,i));
      }
    }
    strip.setIndex(indices);
    strip.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const mesh=new T.Mesh(strip,material);
    mesh.receiveShadow=true;mesh.renderOrder=-2;group.add(mesh);
  }
  scene.add(group);return group;
}
function ribbon(scene,points,width,color,offset=.12,drape=true,finish){
  const p=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]),nx=-(b[2]-a[2])/l*width*.5,nz=(b[0]-a[0])/l*width*.5;for(let j=0;j<6;j++){const left=-1+j/3,right=-1+(j+1)/3;const point=(v,t)=>{const x=v[0]+nx*t,z=v[2]+nz*t;return [x,(drape?terrainHeight(x,z):v[1])+offset,z];};const al=point(a,left),ar=point(a,right),bl=point(b,left),br=point(b,right);p.push(...al,...ar,...bl,...bl,...ar,...br);}}
  const mesh=new T.Mesh(surface(p),new T.MeshLambertMaterial({color,side:T.DoubleSide}));finish?.(mesh.material);mesh.receiveShadow=true;scene.add(mesh);
}
function buildRoads(scene,kit){
  for(const road of ROADS){const points=[];for(let i=1;i<road.points.length;i++){const a=road.points[i-1],b=road.points[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);for(let j=0;j<n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;points.push([x,terrainHeight(x,z),z]);}}const a=road.points.at(-1);points.push([a[0],terrainHeight(a[0],a[1]),a[1]]);
    if(road.width>=6)for(let i=0;i<points.length-1;i+=7){const a=points[i],b=points[i+1],angle=Math.atan2(b[0]-a[0],b[2]-a[2]);kit.box(a[0],a[1]+.02,a[2],.13,.025,2,0xb0a282,angle);}
  }
  const c=CITY_GROUND,wetCityGroup=new T.Group();
  const roadMesh=new T.Mesh(new T.BoxGeometry(c.w,.06,c.d),createWetCityMaterial('road'));
  roadMesh.position.set(c.x,c.roadY-.03,c.z);roadMesh.receiveShadow=true;wetCityGroup.add(roadMesh);
  const walkGeo=new T.BoxGeometry(c.walkWidth,.16,c.walkWidth),walkMat=createWetCityMaterial('sidewalk');
  const craneDecks=[170,360];
  const walks=new T.InstancedMesh(walkGeo,walkMat,c.blocksX*c.blocksZ+craneDecks.length);let wi=0;
  for(let col=0;col<=c.blocksX;col++)for(let row=0;row<=c.blocksZ;row++){
    const x=c.originX+col*c.spacing,z=c.originZ+row*c.spacing;
    if(row<c.blocksZ&&col<c.blocksX){dummy.position.set(x+c.spacing/2,c.walkY-.08,z+c.spacing/2);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();walks.setMatrixAt(wi++,dummy.matrix);}
    if(row<12)for(let k=0;k<6;k++)kit.box(x,c.roadY+.015,z+k*12+6,.2,.025,5,0xc4bba0,0,14);
    if(col<10)for(let k=0;k<6;k++)kit.box(x+k*12+6,c.roadY+.015,z,5,.025,.2,0xc4bba0,0,14);
    // Short, legible crosswalks. Empty road ownership is retained at junctions.
    if(col<10&&row<12)for(let k=0;k<5;k++)kit.box(x+10,c.roadY+.022,z-4+k*2,3,.025,.8,0xb4b5a0,0,14);
  }
  // Share the wet concrete batch and retain the physical 28 x 45 m deck.
  const deck=new T.Matrix4().makeScale(28/c.walkWidth,.7/.16,45/c.walkWidth);
  for(const z of craneDecks){
    deck.setPosition(1190,groundHeight(1190,z)-.35,z);
    walks.setMatrixAt(wi++,deck);
  }
  walks.instanceMatrix.needsUpdate=true;walks.computeBoundingSphere();walks.castShadow=true;walks.receiveShadow=true;
  wetCityGroup.add(walks);scene.add(wetCityGroup);return wetCityGroup;
}
function gable(kit,b,y){const angle=Math.atan2(3.4,b.w*.5+1),length=Math.hypot(b.w*.5+1,3.4);for(const sign of [-1,1]){const q=new T.Quaternion().setFromEuler(new T.Euler(0,0,-sign*angle));kit.add('box',b.x+sign*(b.w*.25+.5),y+1.65,b.z,length,.5,b.d+2,b.accent,0,q,2);}kit.box(b.x,y+3.4,b.z,.5,.4,b.d+2,COLORS.darkwood);
  const positions=[];for(const sign of [-1,1])positions.push(b.x-b.w/2,y,b.z+sign*b.d/2,b.x+b.w/2,y,b.z+sign*b.d/2,b.x,y+3.4,b.z+sign*b.d/2);const caps=kit.gables??={positions:[],colors:[]};
  caps.positions.push(...positions);
  const tint=new T.Color(b.color);
  for(let i=0;i<6;i++)caps.colors.push(tint.r,tint.g,tint.b);
  kit.box(b.x+b.w*.28,y+2,b.z-2,.9,3,1.2,0x8d8168);
  const flue=b.x+b.w*.28;
  kit.box(flue,y+3.46,b.z-2,1.08,.17,1.36,0x504e44);
  for(const offset of [-.27,.27]){
    kit.add('cylinder',flue,y+3.82,b.z-2+offset,.19,.62,.19,0x874c38);
    kit.add('cylinder',flue,y+4.1,b.z-2+offset,.23,.1,.23,COLORS.darkwood);
  }
  for(const s of [-1,1]){
    const verge=b.z+s*(b.d*.5+1.015);
    for(const side of [-1,1]){
      const q=new T.Quaternion().setFromEuler(new T.Euler(0,0,-side*angle));
      kit.add('box',b.x+side*(b.w*.25+.5),y+1.58,verge,length,.32,.15,0xd5c7a2,0,q,1);
    }
    const wall=b.z+s*(b.d*.5+.06);
    kit.box(b.x,y+1.45,wall,1.44,1.12,.14,0x303737);
    for(let j=0;j<5;j++)
      kit.box(b.x,y+1+j*.22,wall+s*.10,1.54,.102,.21,j===4?COLORS.cream:b.accent);
    kit.box(b.x,y+.86,wall+s*.09,1.68,.13,.32,COLORS.cream);
    const edge=b.x+s*(b.w*.5+.96);
    kit.box(edge,y-.08,b.z,.22,.29,b.d+2,0x455252);
  }
}
// The ferry approach sees mostly west elevations. Carry the roof's
// structural rhythm down the long sides, between the existing window bays.
function towerCrown(kit,b,y,tier){
  const {w,d,h}=tier,style=b.seed%5,side=b.seed%2?1:-1;
  const stone=style===2?0x986d58:style===3?0x647477:0xb2ac94;
  const bays=Math.floor(d/3.4);
  for(const s of [-1,1]){
    const x=b.x+s*(w/2+.14);
    if(style===0||style===2){
      for(let i=0;i<=bays;i+=2){
        kit.box(x,y-h/2,b.z+d*(i/bays-.5),.6,h+1.6,.7,stone,0,1);
      }
    }else{
      for(let j=0;j<tier.floors;j+=style===3?2:3)
        kit.box(x,y-j*3.4,b.z,.77,.54,d+.6,stone,0,1);
    }
  }
  const x=b.x+(style===1?side*w*.21:0),z=b.z+(style===3?side*d*.27:0);
  const width=w*(style===1?.38:.66),depth=d*(style===3?.32:.58);
  const height=[5,11,7,4,3][style];
  kit.box(x,y+height/2,z,width,height,depth,stone,0,1);
  kit.box(x,y+height-1.2,z,width+.12,1.45,depth+.12,0x304247,0,5);
  kit.box(x,y+height,z,width+.9,.42,depth+.9,COLORS.cream,0,1);
  if(style===0||style===2){
    kit.box(x,y+height+1.8,z,width*.64,3.6,depth*.65,b.color);
    kit.box(x,y+height+3.7,z,width*.69,.36,depth*.7,stone);
  }
  if(style===1||style===2){
    kit.rod([x,y+height,z],[x,y+height+12,z],.21,COLORS.metal);
    for(const s of [-1,1])kit.rod([x+s*2.6,y+height,z],[x,y+height+8,z],.1,COLORS.metal);
  }
  if(style===4){
    const r=Math.min(width,depth)*.22;
    for(const s of [-1,1])for(const t of [-1,1])
      kit.box(x+s*r*.62,y+height+1.5,z+t*r*.62,.28,3,.28,COLORS.metal);
    kit.add('cylinder',x,y+height+5,z,r,4.4,r,0x815743);
    for(const dy of [3,6.8])kit.add('cylinder',x,y+height+dy,z,r+.1,.28,r+.1,COLORS.metal);
    kit.add('cone',x,y+height+7.92,z,r+.3,1.5,r+.3,0x4a5550);
  }
}

function compileBuilding(kit,b,arrivalTreads){
  const y=b.baseY,rng=random(b.seed),roomHeight=b.interiorHeight||3.4;kit.surface=1;
  kit.box(b.x,(y+b.foundationBottom)/2,b.z,b.w+.5,y-b.foundationBottom,b.d+.5,0x858d78,0,7);
  if(b.enterable){
    const stepDepth=b.entry.length/b.entry.steps;
    if(b.district==='village'&&b.entry.steps>6){
      // Posts follow actual tread heights, including landings on the hill.
      const bays=Math.ceil(b.entry.length/2);
      for(const side of [-1,1]){
        const x=b.entry.x+side*(b.entry.width/2+.055);
        let last;
        for(let j=0;j<=bays;j++){
          const z=b.entry.z+.24+(b.entry.length-.48)*j/bays;
          const h=entranceHeight(b,b.entry.x,z);
          kit.box(x,h+.38,z,.13,1.11,.13,COLORS.darkwood);
          kit.box(x,h+.96,z,.18,.08,.18,0xbab099);
          if(last){
            kit.rod(last,[x,h+.89,z],.073,0x806248);
            kit.rod([x,last[1]-.53,last[2]],[x,h+.36,z],.039,COLORS.metal);
          }
          last=[x,h+.89,z];
        }
      }
    }
    const treadRole=arrivalTreads&&b.id==='arrival-house'?10:kit.surface;
    for(let i=0;i<b.entry.steps;i++){
      const z=b.entry.z+(i+.5)*b.entry.length/b.entry.steps;
      const top=entranceHeight(b,b.x,z),bottom=terrainHeight(b.x,z)-.40;
      const treadColor=treadRole===10&&i>=b.entry.steps-4?0xb9b394:0xb3a789;
      kit.box(b.x,(top+bottom)/2,z,3,Math.max(.12,top-bottom),stepDepth,treadColor,0,treadRole);
    }
  }
  for(const side of [-1,1])for(let k=0;k<Math.ceil(b.d/2);k++){const z=b.z-b.d/2+(k+.5)*b.d/Math.ceil(b.d/2),bottom=terrainHeight(b.x+side*b.w/2,z);if(y-bottom>.35)kit.box(b.x+side*(b.w/2+.28),(y+bottom)/2,z,.08,y-bottom,b.d/Math.ceil(b.d/2)-.1,0x727d6c);}
  for(const tier of b.tiers){
    const yy=y+tier.y,oldtown=b.district==='oldtown';
    if(b.enterable&&tier.y===0){
      if(tier.h>roomHeight)kit.box(b.x,yy+roomHeight+(tier.h-roomHeight)/2,b.z,tier.w,tier.h-roomHeight,tier.d,b.color);
      const floorRole=b.id==='arrival-house'?11:b.id==='lightkeeper'?12:kit.surface;
      const floorColor=floorRole===11?0xb5a281:floorRole===12?0x998164:0xb6aa85;
      const baseTag=oldtown?1.5:.5;
      kit.box(b.x,yy+.10,b.z,b.w,.2,b.d,floorColor,0,floorRole,baseTag);
      for(let floor=0;floor<roomHeight/3.4;floor++)for(const w of houseShell({...b,upper:floor>0}).walls){
        const wallTag=floor===0?(oldtown?(w.w===.4?(w.x>0?4:5):(w.z>0?2:3)):(w.w===.4?(w.x>0?8:9):(w.z>0?6:7))):0;
        kit.box(b.x+w.x,yy+w.y+w.h/2+floor*3.4,b.z+w.z,w.w,w.h,w.d,b.color,0,kit.surface,wallTag);
      }
      kit.box(b.x,yy+roomHeight-.08,b.z,b.w-.4,.16,b.d-.4,0xb8b496,0,kit.surface,baseTag);
      // Furniture and room linings have a shorter spatial budget than the
      // exterior shell. Keep every near-room piece, including large counters
      // and partitions, while distant opaque buildings hide their contents.
      kit.surface=0;kit.roomTag=oldtown?1.5:.5;kit.interior=`${Math.floor(b.x/90)},${Math.floor(b.z/90)}`;
      try{buildInterior(kit,b);}finally{kit.interior=false;kit.roomTag=0;kit.surface=1;}
    }else kit.box(b.x,yy+tier.h/2,b.z,tier.w,tier.h,tier.d,b.color);
    // Four exposed surfaces with dimensional floor and bay rhythms.
    for(const side of [0,1,2,3]){
      const along=side<2?tier.w:tier.d,count=Math.floor(along/3.4),span=along/count;
      const front=side===0,back=side===1;
      for(let floor=0;floor<tier.floors;floor++)for(let bay=0;bay<count;bay++){
        if(front&&floor===0&&tier.y===0&&FRONTAGES[b.id])continue;
        if(b.enterable&&front&&floor===0&&tier.y===0&&Math.abs((bay+.5)*span-along/2)<2.8)continue;
        const u=(bay+.5)*span-along/2,wy=yy+floor*3.4+1.9;
        const openWindow=b.enterable&&tier.y===0&&floor*3.4<roomHeight,offset=openWindow?.26:.055;let wx=b.x,wz=b.z;if(side<2){wx+=u;wz+=(front?1:-1)*(tier.d/2+offset);}else{wx+=(side===2?1:-1)*(tier.w/2+offset);wz+=u;}
        const c=rng()>(oldtown?.62:.86)?0xd6bf84:COLORS.glass;
        if(openWindow&&front&&floor===0&&b.id==='building-79'){
          // Recess the existing crossbars behind a stained timber surround.
          for(const edge of [-1,1]){
            kit.box(wx+edge*.71,wy,wz,.13,1.85,.25,0x364944,0,0);
            kit.box(wx+edge*.64,wy,wz-.12,.045,1.68,.19,0x292c28,0,0);
          }
          kit.box(wx,wy+.9,wz,1.62,.15,.31,0x364944,0,0);
          kit.box(wx,wy-.99,wz+.04,1.76,.09,.47,0x4d5145,0,0);
          kit.box(wx,wy-.30,wz-.17,1.25,.053,.065,0x3b5249,0,0);
        }
        if(!openWindow)kit.box(wx,wy,wz,side<2?1.25:.09,1.65,side<2?.09:1.25,c,0,c===0xd6bf84?6:5);
        else {
          const ix=wx-(side===2?.52:side===3?-.52:0),iz=wz-(front?.52:back?-.52:0);
          kit.box(ix,wy-.9,iz,side<2?1.55:.27,.16,side<2?.27:1.55,COLORS.cream);
          kit.box(side<2?wx:b.x+(side===2?1:-1)*b.w/2,wy,side<2?b.z+(front?1:-1)*b.d/2:wz,side<2?1.25:.12,.075,side<2?.12:1.25,COLORS.cream);
          kit.box(side<2?wx:b.x+(side===2?1:-1)*b.w/2,wy,side<2?b.z+(front?1:-1)*b.d/2:wz,.075,1.65,.075,COLORS.cream);
        }
        kit.box(wx,wy-.9,wz,side<2?1.55:.27,.16,side<2?.27:1.55,COLORS.cream);
        if(openWindow&&front&&floor===0&&(b.id==='arrival-house'||b.id==='lightkeeper')){
          // The structural cross is in the opening. Avoid a duplicate
          // mullion hanging outside the sill on these two frontages.
          for(const p of stormWindow(b.accent)){
            kit.box(wx+p.x,wy+p.y,wz-.06+p.d,p.w,p.h,p.depth,p.color,0,p.role);
          }
        }else if(b.district==='village'){kit.box(wx+(side<2?0:side===2?.06:-.06),wy,wz+(front?.06:back?-.06:0),side<2?.08:.08,1.65,side<2?.08:.08,COLORS.cream);for(const sign of [-1,1])kit.box(wx+(side<2?sign*.82:0),wy,wz+(side<2?0:sign*.82),side<2?.26:.12,1.7,side<2?.12:.26,b.accent);}
        if(b.district==='oldtown'&&floor===1&&bay%2===0&&!(front&&(FRONTAGES[b.id]||b.id==='building-79')))kit.box(wx,wy-.9,wz+(front?.55:back?-.55:0),side<2?2:.7,.18,side<2?.9:2,0x808c7a);
      }
    }
    kit.box(b.x,yy+tier.h+.05,b.z,tier.w+.65,.26,tier.d+.65,COLORS.cream);
    if(!b.enterable){
      for(const sign of [-1,1]){kit.box(b.x+sign*(tier.w/2-.35),yy+tier.h/2,b.z+tier.d/2+.12,.5,tier.h,.28,COLORS.cream);}
    }
  }
  if(b.roof==='gable')gable(kit,b,y+b.height);else if(b.roof==='sawtooth'){
    for(let j=0;j<3;j++){const q=new T.Quaternion().setFromEuler(new T.Euler(-.20,0,0));kit.add('box',b.x,y+b.height+1,b.z-b.d/2+(j+.5)*b.d/3,b.w+1,.3,b.d/3+.4,0x607b73,0,q);kit.box(b.x,y+b.height+.8,b.z-b.d/2+j*b.d/3,b.w,1.4,.16,0x657f79);}
  }else{
    const top=b.tiers.at(-1),topY=y+b.height,tw=top.w,td=top.d;
    kit.box(b.x,topY+.22,b.z,tw-.6,.12,td-.6,0x67776c,0,2);
    if(b.district!=='village'){
      kit.box(b.x,topY+.42,b.z+td/2-.18,tw,.48,.36,0x7b8378,0,1);
      kit.box(b.x,topY+.42,b.z-td/2+.18,tw,.48,.36,0x7b8378,0,1);
      kit.box(b.x-tw/2+.18,topY+.42,b.z,.36,.48,td,0x7b8378,0,1);
      kit.box(b.x+tw/2-.18,topY+.42,b.z,.36,.48,td,0x7b8378,0,1);
    }
    kit.box(b.x+3,topY+1,b.z-2,4,1.5,3,0x8b958b,0,0);
    if(b.seed%2===0&&tw>12&&td>12){
      kit.box(b.x-tw*.22,topY+.85,b.z+td*.16,2.4,1.1,2.1,0x62706b,0,0);
      kit.add('cylinder',b.x-tw*.22+1.6,topY+.95,b.z+td*.16,.28,1.3,.28,COLORS.metal,0,null,0);
    }
    if(b.seed%3===1&&tw>14&&td>14){
      kit.add('cylinder',b.x+tw*.24,topY+1.4,b.z+td*.20,1.05,2.2,1.05,0x5c6f68,0,null,0);
    }
    if(b.roof==='crown')towerCrown(kit,b,topY,top);
  }
  if(FRONTAGES[b.id]||b.id==='building-79'){kit.surface=0;return;}
  if(b.enterable){
    const cafe=isCoastalCafe(b),edge=b.z+b.d/2,cafeFinish=COASTAL_CAFE_FINISH;
    kit.box(b.x,y+2.85,edge+.85,b.cityInterior?5.4:4.3,b.cityInterior?.18:.25,2.2,cafe?cafeFinish.teal:b.accent);
    if(cafe){
      kit.box(b.x,y+2.91,edge+1.94,5.4,.065,.13,cafeFinish.frame,0,0);
      for(let bay=0;bay<9;bay++){
        const x=b.x+(bay-4)*.59,color=bay%2?cafeFinish.linen:cafeFinish.teal;
        kit.box(x,y+2.946,edge+.85,.589,.022,2.12,color,0,0);
        kit.box(x,y+2.80,edge+1.974,.587,.18,.05,color,0,0);
      }
    }
    for(const sign of [-1,1])kit.box(b.x+sign*(b.cityInterior?2.45:2),y+1.3,edge+1.5,b.cityInterior?.22:.16,2.6,b.cityInterior?.22:.16,b.cityInterior?COLORS.metal:COLORS.wood);
  }
  else{const color=[0x8b5945,0x536d65,0xb9a267][b.seed%3];kit.box(b.x,y+3,b.z+b.d/2+.8,b.w-2,.3,1.8,color);for(let k=0;k<3;k++)kit.box(b.x-6+k*6,y+1.5,b.z+b.d/2+.1,3.6,2.3,.13,0x3c5353,0,5);}kit.surface=0;
  if(b.id==='arrival-house'){
    // Mount the shelter name on the gable, above the porch roof.
    kit.box(b.x,y+4,b.entry.z+.19,6.5,1.22,.38,COLORS.darkwood);
    sign(kit.scene,'MARINER’S REST',b.x,y+4,b.entry.z+.39,6.5);
  }
  if(b.cityInterior&&!isCoastalCafe(b)){const identity=cityIdentity(b);kit.label({x:b.x,y:y+2.36,z:b.entry.z+1.97,w:4.9,h:.72,text:identity.name,subline:identity.room,colour:identity.colour});}
}
export function sign(scene,text,x,y,z,width=6,rotation=0,dark=false,posts=false){
  // R60 signboard reliability fix: render onto a 512x128 POT canvas and upload
  // via explicit DataTexture (no NPOT CanvasTexture completeness hazard under
  // SwiftShader) with a physical weathered-timber backing board behind it.
  const cw=512,ch=128,canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
  const c=canvas.getContext('2d'),bg=dark?'#cfc7a4':'#a6a588';
  c.fillStyle=bg;c.fillRect(0,0,cw,ch);
  c.strokeStyle=dark?'#4b6255':'#ddd7b8';c.lineWidth=4;c.strokeRect(9,9,cw-18,ch-18);
  c.fillStyle=dark?'#2f413b':'#2a332d';c.font=text.length<13?'bold 68px Arial':'700 44px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,cw/2,ch/2,cw-42);
  const seed=[...text].reduce((s,ch)=>s+ch.charCodeAt(0),0)+7;
  weatherBoard(c,0,0,cw,ch,seed,bg);
  if(posts)saltBoard(c,cw,ch,seed);
  const img=c.getImageData(0,0,cw,ch);
  const texture=new T.DataTexture(new Uint8Array(img.data.buffer),cw,ch,T.RGBAFormat);
  texture.flipY=true;texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;
  const boardH=width*96/512;
  const frontMat=new T.MeshLambertMaterial({map:texture,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:posts?.18:.38,side:T.FrontSide});
  const m=new T.Mesh(new T.PlaneGeometry(width,boardH),frontMat);
  m.position.set(x,y,z);m.rotation.y=rotation;m.receiveShadow=posts;scene.add(m);
  const backMat=new T.MeshStandardMaterial({color:dark?0xb8b08e:0x554a38,roughness:.88,metalness:.02});
  const backing=new T.Mesh(new T.BoxGeometry(width+.12,boardH+.10,.08),backMat);
  backing.position.set(x-Math.sin(rotation)*.048,y,z-Math.cos(rotation)*.048);backing.rotation.y=rotation;backing.castShadow=true;backing.receiveShadow=true;scene.add(backing);
  // Free-standing road signs need their own supports; building-mounted signs do
  // not. Posts land on the actual ground and stop just under the board so the
  // sign never reads as a floating slab.
  if(posts){
    const h=width*96/512,postMaterial=new T.MeshStandardMaterial({color:0x4a5d53,flatShading:true,roughness:.78,metalness:.14});
    for(const side of [-1,1]){
      const lx=(width/2-.4)*side,wx=x+Math.cos(rotation)*lx,wz=z-Math.sin(rotation)*lx,gy=groundHeight(wx,wz),top=y-h/2,height=Math.max(.8,top-gy);
      const post=new T.Mesh(new T.BoxGeometry(.16,height,.16),postMaterial);
      post.position.set(wx,gy+height/2,wz);post.castShadow=true;post.receiveShadow=true;scene.add(post);
    }
  }
  return m;
}
function tree(kit,x,y,z,s=1,kind='pine',rotation=0){
  // Deterministic per-tree variation seeded by position: lean direction,
  // canopy asymmetry and layer spread, so no two trees share a silhouette.
  const h1=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1,h2=Math.abs(Math.sin(x*39.346+z*11.135)*24634.6345)%1,h3=Math.abs(Math.sin(x*7.177+z*53.731)*14023.8123)%1;
  const leanA=rotation+h1*2.1,lean=(.3+h2*.55)*s;
  const lx=Math.cos(leanA),lz=Math.sin(leanA);
  kit.surface=3;
  const bendX=lx*.35*s,bendZ=lz*.35*s;
  kit.add('trunk',x,y,z,s,s,s,h3>.48?0x78664e:0x675844,kind==='pine'?rotation:-leanA,null,3.25);
  if(kind==='pine'){
    const spread=(.85+h3*.35)*s;
    kit.add('pine',x,y,z,spread,s*(.90+h1*.18),spread*(.82+h2*.25),
      [0x456048,0x516945,0x50634a,0x5d714a][Math.floor(h2*4)],rotation,null,4.25);
    // The low sprays now originate inside the trunk. Separate radial
    // stubs cut through them and made detached ends under the canopy.
  }else{
    // Broadleaf: trunk splits into angled limbs, canopy is overlapping
    // asymmetric puffs — some drooping low, one satellite drifting outboard.
    // R69 storm vegetation palette: even autumn broadleaf crowns stay dark
    // olive/ochre under a marine cloud deck rather than glowing sunny yellow.
    const colors=rotation>3?[0x4f4a32,0x584b31,0x494f34,0x404832]:[0x35452e,0x404d34,0x4b4c33,0x4c442f];
    const limbs=3+(h1>.5?1:0);
    for(let i=0;i<limbs;i++){
      const a=rotation+i*(6.28/limbs)+h2;
      const dx=Math.cos(a)*(1.7+h3*.9)*s,dz=Math.sin(a)*(1.7+h1*.9)*s;
      const topY=y+(5.6+((i*.618+h1*13)%1)*1.8)*s;
      kit.rod([x+bendX*.6,y+4.6*s,z+bendZ*.6],[x+dx,topY,z+dz],.15*s,0x6b5c43);
      const puff=(1.94+((i*.382+h2*11)%1)*1.04)*s;
      kit.add('crown',x+dx,topY+.52*s,z+dz,puff,puff*(.78+h3*.27),puff*.89,colors[i%4],a,null,4.005);
      // Wind prunes the exposed landing crowns into staggered lateral fans.
      if(x< -645&&x> -835&&z>200&&z<350){
       for(let j=0;j<5;j++){
        const az=a+j*1.2566,r=puff*(.77+.12*Math.cos(j*4+i));
        kit.add('crown',x+dx+Math.cos(az)*r,topY+(.28+.79*Math.sin(j*4+i))*s,z+dz+Math.sin(az)*r,
          puff*.54,puff*.42,puff*.48,colors[(i+j)%4],az,null,4.005);
       }
      }
      // Split a smaller, brighter spray off each limb using the same crown batch.
      if(i<2){
        const reach=1.46,tipY=topY+(i?.96:-.34)*s;
        kit.rod([x+dx*.83,topY-.3*s,z+dz*.83],[x+dx*reach,tipY,z+dz*reach],.07*s,0x594733);
        kit.add('crown',x+dx*reach,tipY+.29*s,z+dz*reach,puff*.62,puff*.49,puff*.51,colors[(i+1)%4],a+.85,null,4.005);
      }
    }
    // Low droop puff and one outboard satellite break the symmetry.
    const da=rotation+h3*6.28;
    kit.add('crown',x+Math.cos(da)*1.3*s,y+4.9*s,z+Math.sin(da)*1.3*s,1.9*s,1.6*s,1.8*s,colors[0],da,null,4.005);
    kit.add('crown',x+lx*lean*2.4+Math.cos(da+2.)*2.6*s,y+(6.2+h1)*s,z+lz*lean*2.4+Math.sin(da+2.)*2.6*s,1.7*s,1.5*s,1.65*s,colors[2],da+2.,null,4.005);
  }
  if(kind==='orchard')for(let i=0;i<5;i++){const a=rotation+i*2.4;kit.add('rock',x+Math.sin(a)*1.8*s,y+(5.3+i%2)*s,z+Math.cos(a)*1.8*s,.16*s,.2*s,.16*s,0xb59a57,a,null,4);}
  kit.surface=0;
}
function buildBridge(scene,kit){
  const p=[];for(let x=70;x<=370;x+=5)p.push([x,bridgeHeight(x),0]);ribbon(scene,p,23,0x999689,.07,false,material=>paintBridge(material,'concrete'));
  ribbon(scene,p,16,0x696c67,.10,false,material=>paintBridge(material,'asphalt'));
  // Continue the deck edges below the pavement and seat each end in its bank.
  const shell=[];
  const quad=(a,b,c,d)=>shell.push(...a,...b,...c,...a,...c,...d);
  for(let i=1;i<p.length;i++){
    const [x0,h0]=p[i-1],[x1,h1]=p[i];
    for(const z of [-11.5,11.5])quad([x0,h0+.07,z],[x1,h1+.07,z],[x1,h1-.7,z],[x0,h0-.7,z]);
    quad([x0,h0-.7,-11.5],[x1,h1-.7,-11.5],[x1,h1-.7,11.5],[x0,h0-.7,11.5]);
  }
  const soffit=new T.Mesh(surface(shell),new T.MeshLambertMaterial({color:0x82877b,side:T.DoubleSide}));
  paintBridge(soffit.material,'concrete');
  soffit.castShadow=soffit.receiveShadow=true;scene.add(soffit);
  for(const {x,y,h,w,d} of bridgeAbutments)kit.box(x,y+h/2,0,w,h,d,0x8d8a78,0,1);
  // Guardrails follow the grade on each bay. The existing collision and road
  // widths stay fixed, with faded edge lines to mark the pedestrian margin.
  for(let x=70;x<370;x+=5){
    const y=bridgeHeight(x),next=bridgeHeight(x+5);
    if(x%10===0)kit.box(x+2.5,bridgeHeight(x+2.5)+.13,0,3,.02,.14,0xb8a473);
    for(const z of [-9.7,9.7]){
      kit.box(x,y+.51,z,.18,.98,.18,0x565d57);
      for(const [h,r] of [[.96,.08],[.48,.043]])kit.rod([x,y+h,z],[x+5,next+h,z],r,0x48524e);
      kit.box(x+2.5,bridgeHeight(x+2.5)+.13,Math.sign(z)*7.3,2.8,.018,.1,0xa4a194);
    }
  }
  for(const x of [120,320]){
    for(const z of [-10.5,10.5]){
      kit.box(x,34,z,3,84,3,0x9d9b88,0,1);
      kit.box(x,76,z,3.64,.58,3.64,0x434944);
      kit.box(x,76.67,z,.68,1,.68,0x372d26);
      for(const side of [-1,1])kit.box(x+side*1.48,48,z,.28,54,2.22,0x59605a,0,1);
      const beacon=new T.Mesh(new T.SphereGeometry(.48,8,6),new T.MeshBasicMaterial({color:0xff4c22,toneMapped:false}));
      beacon.position.set(x,77.38,z);scene.add(beacon);
      kit.box(x,2,z,8,10,7,0x858477,0,1);
      for(const y of [43,69])kit.box(x,y,z,3.4,2.65,3.4,0x838577,0,1);
    }
    for(const y of [43,69]){
      for(const side of [-1,1]){
        kit.rod([x,y-7,side*10],[x,y,side*4.4],.54,0x59605a);
      }
      kit.box(x,y+1.3,0,3.36,.41,21.5,0x454b49);
    }
    kit.box(x,69,0,3,2,20.8,0xada692,0,1);
    kit.box(x,43,0,3,2,20.8,0xada692,0,1);
  }
  for(const z of [-10.5,10.5]){let prev=null;for(let x=70;x<=370;x+=5){const y=x<120?16+(x-70)*1.12:x>320?72-(x-320)*1.12:29+43*((x-220)/100)**2;if(prev)kit.rod(prev,[x,y,z],.16,0x495f59);if(x%10===0)kit.rod([x,bridgeHeight(x)+1,z],[x,y,z],.055,0x5e7469);prev=[x,y,z];}}
  sign(scene,'SAINT ORIN',65,22,0,10,Math.PI/2,false,true);
}
function buildLandmarks(scene,kit){
  const y=terrainHeight(-820,-260),lx=-820,lz=-260;
  kit.box(lx,y+.45,lz,6.9,.9,6.9,0x7f8676);
  kit.box(lx,y+1.3,lz,6.35,1,6.35,0x9aa08d);
  kit.add('cylinder',lx,y+7.5,lz,3.48,11.4,3.48,0xe1d8b7);
  kit.add('cylinder',lx,y+16.2,lz,3.35,6.4,3.35,0xe1d8b7);
  kit.add('cylinder',lx,y+22.8,lz,3.15,7,3.15,0xe1d8b7);
  kit.add('cylinder',lx,y+15.9,lz,3.39,2.8,3.39,0x9b6f53);
  for(const [ringY,ringR] of [[5.2,3.5],[13.2,3.38],[20.2,3.24],[26,3.16]])kit.add('cylinder',lx,y+ringY,lz,ringR,.32,ringR,0x516d65);
  const doorA=Math.atan2(25,-20),doorX=lx+Math.sin(doorA)*3.54,doorZ=lz+Math.cos(doorA)*3.54;
  kit.box(doorX,y+2.25,doorZ,1.05,2.25,.18,0x4d4436,doorA);
  kit.box(doorX,y+3.48,doorZ,1.35,.22,.24,COLORS.cream,doorA);
  for(const [winY,winA,winR] of [[9.6,doorA,3.5],[18.2,doorA,3.31],[12.4,doorA+2.1,3.42],[21.8,doorA-2.1,3.2]]){
    const wx=lx+Math.sin(winA)*winR,wz=lz+Math.cos(winA)*winR;
    kit.box(wx,y+winY,wz,.62,.9,.12,0x324846,winA);
    kit.box(wx,y+winY-.55,wz,.82,.14,.16,COLORS.cream,winA);
  }
  kit.add('cylinder',lx,y+26.55,lz,4.75,.45,4.75,0x516d65);
  kit.add('cylinder',lx,y+26.95,lz,3.2,.28,3.2,0x405a55);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2,b=(i+1)/12*Math.PI*2,r=4.42;
    const x1=lx+Math.cos(a)*r,z1=lz+Math.sin(a)*r,x2=lx+Math.cos(b)*r,z2=lz+Math.sin(b)*r;
    kit.box(x1,y+27.75,z1,.11,1.65,.11,COLORS.metal);
    kit.rod([x1,y+28.35,z1],[x2,y+28.35,z2],.045,COLORS.metal);
    kit.rod([x1,y+27.82,z1],[x2,y+27.82,z2],.032,COLORS.metal);
  }
  kit.add('cylinder',lx,y+28.85,lz,2.72,3.5,2.72,0xd1bd78);
  kit.add('cylinder',lx,y+27.18,lz,2.92,.24,2.92,COLORS.metal);
  kit.add('cylinder',lx,y+30.62,lz,2.92,.24,2.92,COLORS.metal);
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;kit.box(lx+Math.cos(a)*2.78,y+28.85,lz+Math.sin(a)*2.78,.13,3.55,.13,COLORS.metal);}
  kit.add('cone',lx,y+31.7,lz,3.75,2.2,3.75,0x506d66);
  kit.rod([lx,y+32.55,lz],[lx,y+33.55,lz],.07,COLORS.metal);
  kit.add('sphere',lx,y+33.58,lz,.22,.22,.22,0xd1bd78);
  const hill=terrainHeight(-420,-280);for(const dx of [-3,3])for(const dz of [-3,3])kit.rod([-420+dx,hill,-280+dz],[-420+dx*.2,hill+31,-280+dz*.2],.2,COLORS.metal);
  for(let i=0;i<6;i++){const h=hill+i*5,w=3-i*.4;kit.rod([-420-w,h,-280-w],[-420+w-.4,h+5,-280-w+.4],.08,COLORS.metal);kit.box(-420,h,-280,2*w,.15,2*w,COLORS.metal);}kit.rod([-420,hill+30,-280],[-420,hill+39,-280],.16,0x86604a);
  // Civic garden: formal paths and a visible clock tower rather than another block.
  kit.box(734,14.235,0,114,.48,130,0x7c925c,0,13);kit.box(734,14.52,0,8,.08,130,0xc4bb93,0,14);kit.box(734,14.52,0,114,.08,8,0xc4bb93,0,14);
  kit.add('cylinder',734,15,0,9,1.4,9,0xc2bca1);kit.add('cylinder',734,15.7,0,7,.2,7,0x719c99);kit.box(734,27,0,7,24,7,0xc9c1a2);kit.box(734,39.5,0,9,2,9,0xe0d7b2);kit.add('cone',734,45,0,7,10,7,0x53756c,Math.PI/4);
  for(const x of [690,778])for(let z=-54;z<=54;z+=27)tree(kit,x,14.4,z,.9,'broad');
  for(const side of [-1,1])sign(scene,'SAINT ORIN · 1894',734,18,side*3.55,6,side>0?0:Math.PI,true);
  const face=document.createElement('canvas');face.width=face.height=512;const fc=face.getContext('2d');fc.scale(4,4);fc.fillStyle='#d6cfaa';fc.beginPath();fc.arc(64,64,61,0,Math.PI*2);fc.fill();fc.strokeStyle='#445d50';fc.lineWidth=5;fc.stroke();for(let i=0;i<12;i++){const a=i/12*Math.PI*2;fc.beginPath();fc.moveTo(64+Math.sin(a)*49,64-Math.cos(a)*49);fc.lineTo(64+Math.sin(a)*55,64-Math.cos(a)*55);fc.stroke();}fc.lineWidth=4;fc.beginPath();fc.moveTo(64,64);fc.lineTo(37,45);fc.moveTo(64,64);fc.lineTo(103,76);fc.stroke();
  const clockTexture=new T.CanvasTexture(face);clockTexture.magFilter=T.LinearFilter;clockTexture.colorSpace=T.SRGBColorSpace;
  for(let i=0;i<4;i++){const a=i*Math.PI/2,m=new T.Mesh(new T.PlaneGeometry(4.5,4.5),new T.MeshLambertMaterial({map:clockTexture,transparent:true}));m.position.set(734+Math.sin(a)*3.56,35,Math.cos(a)*3.56);m.rotation.y=a;scene.add(m);}
  // A canopy fascia carries the hospital name clear of the window bays.
  kit.box(970,18.4,-319.02,13,1.60,.22,COLORS.metal);
  kit.label({x:970,y:18.4,z:-318.90,w:12.7,h:1.40,text:'NORTHPOINT HOSPITAL',subline:'EMERGENCY / WARD & ADMISSIONS',colour:COLORS.metal});
  // East ferry: pier, mooring posts, hull, cabins, and gangway.
  kit.box(1211,13,300,86,2,24,0x9e9e82,0,14);for(let x=1174;x<1250;x+=8)kit.box(x,14.08,300,.15,.04,24,0x6b7465);
  {
    ferryPier(kit);
    const x=berthFerry(kit,T),cabin=0xd6d0b0,housing=0xd7d0af,green=0x647f77,steel=0x405853,glass=0x263f46;
    kit.box(x,15,298,18,5,31,cabin);
    kit.box(x,18.1,298,20,1,34,green);
    for(const side of [-1,1]){
      const deckSide=x+side*9;
      kit.box(deckSide+side*.05,16.27,298,.09,1.76,27.6,steel);
      for(const z of [286,290,294,298,302,306,310]){
        kit.box(deckSide+side*.11,16.29,z,.05,1.42,3.38,glass);
        kit.box(deckSide+side*.15,15.52,z,.08,.12,3.47,0x91a299);
      }
      // The rail leaves a clear service bay beside the landing.
      const serviceSide=x+side*9.85;
      for(const [from,to] of [[278,284],[311,321]]){
        for(const z of [from,(from+to)/2,to]){
          kit.box(serviceSide,13.15,z,.16,1.22,.16,steel);
        }
        kit.box(serviceSide,13.74,(from+to)/2,.13,.13,to-from,green);
      }
      // Roof deck safety rail and a cradled liferaft canister.
      const roofSide=x+side*9.1;
      for(const z of [301,305,309,313]){
        kit.box(roofSide,19.28,z,.17,1.25,.17,steel);
      }
      kit.box(roofSide,19.9,307,.14,.15,12,green);
      kit.box(x+side*7.35,18.77,305,1.32,.31,2.85,steel);
      kit.rod([x+side*7.35,19.28,303.65],[x+side*7.35,19.28,306.35],.55,0xcdc8b3);
      for(const z of [304.05,305.95]){
        kit.box(x+side*7.35,19.3,z,1.15,.115,.19,steel);
      }
    }
    // Forward wheelhouse with a deep brow and glass visible from the pier.
    kit.box(x,21,289,12.6,4.4,10.6,housing);
    kit.box(x,23.26,288.85,13.7,.48,11.85,green);
    kit.box(x,21.72,283.66,10.95,1.97,.09,steel);
    for(const offset of [-4.15,-1.39,1.39,4.15]){
      kit.box(x+offset,21.74,283.59,2.52,1.61,.06,glass);
    }
    for(const side of [-1,1]){
      kit.box(x+side*6.36,21.76,288.05,.085,2.03,8.55,steel);
      for(const z of [284.96,287.95,290.94]){
        kit.box(x+side*6.42,21.77,z,.055,1.66,2.75,glass);
      }
      kit.box(x+side*6.48,20.69,288.05,.17,.18,8.63,green);
    }
    ferryTopside(kit,x);
  }
  const board={x:1180,y:19,z:292,width:9,rotation:-Math.PI/4};
  sign(scene,'LAST FERRY',board.x,board.y,board.z,board.width,board.rotation);
  // Like the other dock signs, these thin posts are visual scenery.
  const top=board.y-board.width*96/512/2;
  for(const side of [-1,1]){
    const offset=(board.width/2-.4)*side;
    const x=board.x+Math.cos(board.rotation)*offset,z=board.z-Math.sin(board.rotation)*offset;
    const floor=groundHeight(x,z),height=Math.max(.8,top-floor);
    kit.box(x,floor+height/2,z,.16,height,.16,0x4a5d53);
  }
  for(const p of LANDMARKS){if(p.type==='relay'){const pos=stationPosition(p),gy=groundHeight(pos.x,pos.z);kit.box(pos.x,gy+1.05,pos.z,1.2,2.1,.8,0x5b736c);kit.box(pos.x,gy+1.5,pos.z+.43,.65,.5,.07,0xc69b61);kit.rod([pos.x,gy+2,pos.z],[pos.x,gy+5,pos.z],.045,COLORS.metal);}
    if(p.type==='camp'){const gy=groundHeight(p.x,p.z);kit.add('cylinder',p.x,gy+.1,p.z,1.4,.2,1.4,0x686a57);for(let i=0;i<5;i++)kit.box(p.x+Math.cos(i*1.25)*.5,gy+.3,p.z+Math.sin(i*1.25)*.5,.3,.3,1.3,0x5a4a35,i);}
  }
}
function streetDetails(scene,kit,data,lampSpots){
  const rng=random(843);
  const hasLamp=(col,row)=>col>=0&&col<10&&row>=0&&row<12&&!(Math.abs(400+col*76-740)<65&&Math.abs(-448+row*76)<90);
  const sagWire=(ax,az,bx,bz)=>{
    const segs=3;let px=ax,py=20.6,pz=az;
    for(let s=1;s<=segs;s++){
      const t=s/segs,nx=ax+(bx-ax)*t,nz=az+(bz-az)*t,ny=20.6-Math.sin(t*Math.PI)*1.25;
      kit.rod([px,py,pz],[nx,ny,nz],.012,0x252d2b);px=nx;py=ny;pz=nz;
    }
  };
  for(let col=0;col<10;col++)for(let row=0;row<12;row++){
    if(!hasLamp(col,row))continue;
    const x=400+col*76,z=-448+row*76;
    kit.add('cylinder',x,17.4,z,.12,6.6,.12,COLORS.metal);kit.box(x+1,20.65,z,2.4,.17,.2,COLORS.metal);kit.box(x+2,20.5,z,.8,.18,.5,0xead5a2,0,6);
    lampSpots.push([x+2,20.4,z,6.1]);
    if((col+row)%2===0&&hasLamp(col+1,row))sagWire(x,z,x+76,z);
    if((col+row)%2===1&&hasLamp(col,row+1))sagWire(x,z,x,z+76);
    kit.box(x+9,14.8,z+2,1.1,1.5,1.1,0x5f776b);kit.box(x+13,14.7,z+2,3,.14,.9,0x876e4a);kit.box(x+13,15.1,z+2.4,3,.7,.12,0x876e4a);
    if(rng()>.6){kit.box(x+3,14.6,z+17,1.6,1,1.3,0xad9b73);kit.box(x+4.5,14.4,z+18,1,.7,1,0x9c8a65);}
  }
  const names=['ALDER GENERAL STORE','THE MARINER','POST OFFICE','FIELD SUPPLIES'];let i=0;
  for(const b of data.buildings.filter(b=>b.district==='village').slice(0,8)){
    for(const side of [-1,1]){
      kit.box(b.x+side*1.9,b.baseY+3.51,b.z+b.d/2+.5,.13,.18,1,0x4f473c);
    }
    sign(scene,names[i++%names.length],b.x,b.baseY+3.68,b.z+b.d/2+1.03,Math.min(5.4,b.w*.43));
  }
  const shops=['ORIN PROVISIONS','THE RECORD ROOM','NORTH STAR PHARMACY','MORROW & SONS','ALDER BOOKSHOP','COASTAL HARDWARE','LAST LIGHT CAFÉ','SAINT ORIN POST'];i=0;
  // Repeated shop fronts share one full-resolution lettering texture per name.
  const fronts=new Map(),boards=[];
  for(const b of data.buildings.filter(b=>b.district==='oldtown'&&b.enterable)){
    const fallback=shops[i++%shops.length],cafe=isCoastalCafe(b);
    const name=cafe||b.id==='building-79'?cityIdentity(b).name:b.id==='building-87'?'MORROW MARITIME':fallback;
    if(FRONTAGES[b.id])continue;
    const w=Math.min(b.w-2,cafe||b.id==='building-79'?10:15),z=b.z+b.d/2+.22;
    if(!fronts.has(name))fronts.set(name,[]);
    fronts.get(name).push({x:b.x,z,w});boards.push({x:b.x,z,w});
  }
  const tmp=new T.Group(),matrix=new T.Matrix4();
  for(const [name,items] of fronts){
    const face=sign(tmp,name,0,0,0,1);
    const batch=new T.InstancedMesh(face.geometry,face.material,items.length);
    items.forEach(({x,z,w},i)=>batch.setMatrixAt(i,matrix.makeScale(w,w,1).setPosition(x,18,z)));
    scene.add(batch);
  }
  if(boards.length){
    const backs=new T.InstancedMesh(new T.BoxGeometry(),tmp.children[1].material,boards.length);
    boards.forEach(({x,z,w},i)=>backs.setMatrixAt(i,matrix.makeScale(w+.12,w*96/512+.10,.08).setPosition(x,18,z-.048)));
    backs.castShadow=backs.receiveShadow=true;scene.add(backs);
  }
  for(const [x,z,label] of [[-690,264,'ALDER  →'],[-470,55,'←  WESTLIGHT'],[-353,-215,'SIGNAL HILL'],[-240,54,'SAINT ORIN  →']]){const y=terrainHeight(x,z);kit.box(x+6,y+1.5,z,.15,3,.15,COLORS.wood);sign(scene,label,x+6,y+2.6,z,4);}
  // Inland ruins provide a destination and a different silhouette.
  for(let i=0;i<9;i++){const x=-790+i*5,z=12;kit.box(x,terrainHeight(x,z)+1.7,z,3.4,3.4,1.2,0xa1a28a);}for(let i=0;i<5;i++){const x=-790,z=12+i*5;kit.box(x,terrainHeight(x,z)+1.3,z,1.2,2.6,3.7,0xa1a28a);}
  // The canonical orchard in data.trees owns the planted rows and reserves
  // house footprints and access paths. A second scenery grid grew into homes.
}
function createSky(scene){
  const uniforms={time:{value:0},sun:{value:new T.Vector3(-115,135,72).normalize()},top:{value:new T.Color(0x101928)},bottom:{value:new T.Color(0x486684)},cloudLight:{value:new T.Color(0x96b5d1)},cloudShade:{value:new T.Color(0x23364a)}};
  const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
   varying vec3 vDir;uniform float time;uniform vec3 sun,top,bottom,cloudLight,cloudShade;
   ${skyNoise}
   float fbm5(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*artNoise(p);p=p*2.04+vec2(7.3,-5.1);a*=.5;}return s;}
   void main(){vec3 d=normalize(vDir);float h=pow(max(d.y,0.),.55),s=max(dot(d,sun),0.);
    vec3 c=mix(bottom,top,h);
    c+=vec3(.09,.13,.18)*pow(s,6.)+vec3(.14,.17,.22)*pow(s,32.);
    // R64 marine storm-sky refinement: preserve the heavy coverage and
    // horizon depth of the original storm while replacing hard noise-marble
    // shading with softer domain-warped stratus masses. Detail stays low
    // frequency; the clouds should feel waterlogged, not graphic-novel black.
    vec2 p=d.xz/max(.20,d.y+.26)*1.02+vec2(time*.0010,0.);
    vec2 warp=(vec2(fbm5(p*.53+vec2(4.7,1.2)),fbm5(p*.53+vec2(-2.4,6.8)))-.5)*.30;
    vec2 pw=p+warp;
    float field=fbm5(pw),ridge=fbm5(pw*1.58+vec2(3.1,-2.7));
    float density=field*.70+ridge*.30;
    float coverage=smoothstep(.30,.70,density)*smoothstep(.00,.16,d.y);
    float thickness=smoothstep(.42,.90,density)*coverage;
    // Look sunward through the same storm field. An opening lights the
    // near edge of a cloud, while a denser neighbour shades the underside.
    float upSun=fbm5(pw+sun.xz*.16);
    float slope=field-upSun;
    float lit=clamp(.38+slope*1.52+d.y*.20-thickness*.28,0.,1.);
    vec3 cloud=mix(cloudShade,cloudLight,lit);
    float thin=1.-smoothstep(.43,.76,density);
    float scatter=s*s;scatter*=scatter;scatter*=scatter;
    float rim=thin*smoothstep(-.025,.135,slope+.08*(ridge-field));
    cloud+=vec3(.38,.35,.31)*rim*(.24+1.5*scatter);
    cloud+=vec3(.156,.138,.115)*scatter*thin;
    float shelfY=smoothstep(.00,.14,d.y)*(1.-smoothstep(.20,.46,d.y));
    float shelf=shelfY*smoothstep(.40,.74,fbm5(d.xz/max(.30,d.y+.38)*1.72+vec2(-time*.00055,time*.00035))*.76+field*.24);
    c=mix(c,cloud,coverage*.90);
    c=mix(c,mix(cloudShade*.81,cloudLight,.28+.34*lit),shelf*.63);
    // Preserve the HDR headroom of the solar disc. Let the same cloud
    // thickness attenuate the tight forward lobe and its broader halo.
    float transmission=1.-coverage*(.56+.43*(1.-thin));
    float aureole=scatter*scatter;
    aureole*=aureole;
    c+=vec3(.55,.46,.33)*transmission*aureole*(.24+1.65*aureole*aureole);
    c+=vec3(3.6,3.35,2.93)*smoothstep(.99983,.99994,s)*transmission;
    // Cool rain curtains against a broken amber horizon. Keep them broad and
    // translucent so they read as distant precipitation rather than stripes.
    float curtain=smoothstep(.42,.78,ridge)*(1.-smoothstep(.02,.38,d.y));
    c=mix(c,vec3(.18,.235,.275),curtain*.31);
    float slit=smoothstep(.005,.075,d.y)*(1.-smoothstep(.10,.245,d.y));
    c+=vec3(.085,.145,.215)*slit*(1.-smoothstep(.35,.68,density));
    c=mix(mix(bottom,vec3(.14,.23,.34),.46),c,smoothstep(-.025,.115,d.y));
    // A band of silver daylight below the storm shelf.
    float opening=1.-smoothstep(.055,.55,abs(d.y-.115));
    // Backlit break under a cool rain shelf. Keep a dark upper silhouette.
    float gap=opening*(.46-.39*coverage);
    float sheet=fbm5(vec2(d.x+d.z,d.y*3.6)*4.+vec2(time*.0017,0.));
    c=mix(c,vec3(.48,.61,.72),gap*(.65+.60*sheet));
    c*=1.-.34*smoothstep(.12,.47,d.y)*smoothstep(.21,.63,ridge);
    float curtainLight=smoothstep(.38,.66,sheet-.18*ridge+.10*(1.-shelf));
    c+=vec3(.134,.141,.15)*slit*curtainLight*(1.-.82*coverage);
    c*=1.-.24*curtain*smoothstep(.035,.265,d.y);
    gl_FragColor=vec4(c,1.);
   }`});
  const sky=new T.Mesh(new T.SphereGeometry(4200,24,12),material);sky.frustumCulled=false;sky.renderOrder=10;scene.add(sky);return {sky,uniforms};
}
function createStormClouds(scene){
  const rng=random(991),lobes=[[-.56,.03,-.06,.74,.58,.62],[0,.30,.02,.92,.78,.74],[.54,.04,-.04,.72,.58,.60],[.14,-.05,.38,.66,.52,.56],[-.26,-.06,-.36,.62,.48,.52],[.32,.14,.32,.56,.46,.50]];
  const verts=[],cols=[],topCol=new T.Color(0x9aaab2),botCol=new T.Color(0x3a4852),col=new T.Color();
  for(const [ox,oy,oz,sx,sy,sz] of lobes){
    const g=new T.IcosahedronGeometry(1,1).toNonIndexed();
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const vx=pos.getX(i)*sx+ox,vy=pos.getY(i)*sy+oy,vz=pos.getZ(i)*sz+oz;
      verts.push(vx,vy,vz);
      const t=clamp((vy+.55)/1.25,0,1);
      col.copy(botCol).lerp(topCol,t);
      cols.push(col.r,col.g,col.b);
    }
    g.dispose();
  }
  const geo=surface(verts,cols),count=16;
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.99,metalness:0,flatShading:true,envMapIntensity:.45,emissive:0x2b363e,emissiveIntensity:.25});
  const mesh=new T.InstancedMesh(geo,mat,count);
  let placed=0;
  while(placed<count){
    const x=-950+rng()*2350,z=-700+rng()*1400,y=258+rng()*75;
    const w=85+rng()*55,h=16+rng()*12,d=70+rng()*45;
    if(Math.hypot(x+900,z-520)<280)continue;
    dummy.position.set(x,y,z);dummy.rotation.set(0,rng()*Math.PI*2,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
    mesh.setMatrixAt(placed++,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);
  return {mesh,update(time){mesh.position.x=Math.sin(time*.014)*34;mesh.position.z=Math.cos(time*.011)*22;}};
}
function createCoastalRain(scene){
  const count=5100,base=new T.PlaneGeometry(1,1);base.translate(0,.5,0);
  const geo=new T.InstancedBufferGeometry();geo.index=base.index;geo.attributes.position=base.attributes.position;geo.attributes.uv=base.attributes.uv;
  const off=new Float32Array(count*3),seed=new Float32Array(count),rng=random(409);
  for(let i=0;i<count;i++){off[i*3]=(rng()-.5)*44;off[i*3+1]=rng()*28;off[i*3+2]=(rng()-.5)*44;seed[i]=rng();}
  geo.setAttribute('aOff',new T.InstancedBufferAttribute(off,3));
  geo.setAttribute('aSeed',new T.InstancedBufferAttribute(seed,1));
  geo.instanceCount=count;
  const uniforms={...roomLight,uTime:{value:0},uBox:{value:new T.Vector3(44,28,44)}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`attribute vec3 aOff;attribute float aSeed;uniform float uTime;uniform vec3 uBox;uniform vec4 uRoomBox,uRoomHeight;varying float vA;varying float vT;
    void main(){
     float sp=18.+aSeed*8.;
     vec3 p=vec3(aOff.x+uTime*1.8,aOff.y-uTime*sp,aOff.z+uTime*.7);
     p=mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition;
     // Reject the whole drop below a roof, leaving rain outside the windows.
     if(uRoomHeight.y>0. && p.y<uRoomHeight.x+uRoomHeight.y+.32 &&
        all(lessThan(abs(p.xz-uRoomBox.xy),uRoomBox.zw+.16))){
       gl_Position=vec4(2.,2.,2.,1.);vA=0.;vT=0.;return;
     }
     vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
     vec3 dir=normalize(vec3(.14,-1.,.17));
     float len=.14+.22*aSeed;
     vec3 wp=p+right*(position.x*(.012+.011*aSeed))+dir*(position.y*len);
     float d=length(wp.xz-cameraPosition.xz);
     float altFade=1.-smoothstep(45.,85.,cameraPosition.y);
     // Drops centimetres from the lens otherwise fill the frame as bright
     // vertical bars — fade them out inside two metres.
     float nearFade=smoothstep(1.35,3.6,length(wp-cameraPosition));
     vA=(1.-smoothstep(10.,22.,d))*(.35+.65*aSeed)*altFade*nearFade;vT=position.y;
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
   fragmentShader:`varying float vA;varying float vT;void main(){float head=pow(clamp(vT,0.,1.),1.3);gl_FragColor=vec4(vec3(.67,.80,.92)*(.23*vA*head),1.);}`});
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);base.dispose();
  return {mesh,update(t){uniforms.uTime.value=t;}};
}
// R41 lamp uniform packing: nearest-12 by camera distance with hysteresis —
// re-sort only when the camera has moved meaningfully, so lamps do not pop
// at the selection boundary.
export const worldLampData={lamps:[],lastSort:{x:1e9,y:0,z:0}};
export function updateLampUniforms(lamps,camPos,force=false){
 const src=lamps||worldLampData.lamps;
 if(!src.length)return;
 const ls=worldLampData.lastSort;
 const dx=camPos.x-ls.x,dy=(camPos.y||0)-ls.y,dz=camPos.z-ls.z;
 if(!force&&dx*dx+dy*dy+dz*dz<16)return;
 ls.x=camPos.x;ls.y=camPos.y||0;ls.z=camPos.z;
 const sorted=[...src].sort((a,b)=>{
  const da=(a.x-camPos.x)**2+(a.z-camPos.z)**2,db=(b.x-camPos.x)**2+(b.z-camPos.z)**2;
  return da-db;
 }).slice(0,12);
 for(let i=0;i<12;i++){
  const u=lampUniforms.posRad.value[i],c=lampUniforms.colorInt.value[i];
  if(i<sorted.length){
   const l=sorted[i];
   u.x=l.x;u.y=l.y;u.z=l.z;u.w=l.radius;
   const intensity=21.;
   c.x=l.color[0]*intensity;c.y=l.color[1]*intensity;c.z=l.color[2]*intensity;
  }else{
   u.y=-999;c.x=c.y=c.z=0;
  }
 }
 lampUniforms.count.value=Math.min(sorted.length,12);
}
function createLampCones(scene,spots){
  if(!spots.length)return null;
  const geo=new T.ConeGeometry(2.7,1,14,1,true).translate(0,-.5,0);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`varying vec3 vWorld;varying vec3 vN;varying float vH;
    void main(){
     mat4 m=modelMatrix;
     #ifdef USE_INSTANCING
      m=modelMatrix*instanceMatrix;
     #endif
     vec4 wp=m*vec4(position,1.);vWorld=wp.xyz;vN=normalize(mat3(m)*normal);vH=uv.y;
     gl_Position=projectionMatrix*viewMatrix*wp;
    }`,
   fragmentShader:`varying vec3 vWorld;varying vec3 vN;varying float vH;
    void main(){
     vec3 V=normalize(cameraPosition-vWorld);
     // R67 physically plausible mist scattering: the beam is only visible
     // when looking across its surface, hugs the lamp, and dissolves well
     // before the ground instead of reading as a solid translucent triangle.
     float body=pow(abs(dot(normalize(vN),V)),7.0);
     float yFade=pow(clamp(vH,0.,1.),1.65)*(1.-smoothstep(.76,1.,vH));
     float dFade=1.-smoothstep(24.,78.,distance(cameraPosition,vWorld));
     float a=body*yFade*dFade*.018;
     gl_FragColor=vec4(vec3(1.0,.72,.38)*a,1.);
    }`});
  const mesh=new T.InstancedMesh(geo,mat,spots.length);
  spots.forEach(([x,y,z,h],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(1,h,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.renderOrder=2;scene.add(mesh);
  return mesh;
}
// Warm pools of lamplight on the wet pavement: one instanced decal per lamp,
// broken up painterly so no two read as the same painted ellipse. Cheap: a
// single instanced draw, no per-pixel work on the road shader itself.
function createLampPools(scene,spots){
  if(!spots.length)return null;
  // Painterly lamplight decals on the wet pavement. Uses the exact recipe the
  // codebase's contact shadows prove on these roads: MeshBasicMaterial,
  // canvas texture, polygonOffset, no depth write. The warm pool is baked
  // into the texture with noise broken edges so no two read as one ellipse.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  const g=c.createRadialGradient(64,64,3,64,64,64);
  g.addColorStop(0,'rgba(255,196,110,.95)');
  g.addColorStop(.28,'rgba(255,164,72,.55)');
  g.addColorStop(.62,'rgba(230,128,44,.20)');
  g.addColorStop(1,'rgba(210,110,36,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  // Painterly breakup: erase drifting holes and streaks so the pool edge is
  // ragged like light on wet aggregate rather than a vector ellipse.
  c.globalCompositeOperation='destination-out';
  for(let i=0;i<46;i++){
    const a=Math.random()*Math.PI*2,r=22+Math.random()*42,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;
    const rad=2+Math.random()*8;
    const hole=c.createRadialGradient(x,y,0,x,y,rad);
    hole.addColorStop(0,'rgba(0,0,0,'+(.25+Math.random()*.5)+')');
    hole.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=hole;c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fill();
  }
  c.globalCompositeOperation='source-over';
  const texture=new T.CanvasTexture(canvas);
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2});
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const mesh=new T.InstancedMesh(geo,mat,spots.length);
  const poolY=CITY_GROUND.roadY+.06;
  spots.forEach(([x,,z],i)=>{
    const seed=fract(Math.sin(i*12.9898)*43758.5453);
    const radius=9.5+seed*3.5;
    dummy.position.set(x,poolY,z);dummy.quaternion.identity();dummy.rotation.set(0,seed*Math.PI*2,0);dummy.scale.set(radius,1,radius*(0.8+seed*0.3));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.renderOrder=2;mesh.userData.lampPools=true;scene.add(mesh);
  return mesh;
}
function fract(x){return x-Math.floor(x);}
function createWater(scene){
  // R60: 512x512 heightfield DataTexture (~5.7m/texel vs old 11.5m/texel)
  // sharpens shore depth masks while keeping startup & SwiftShader load fast.
  const n=512,pixels=new Uint8Array(n*n);for(let z=0;z<n;z++)for(let x=0;x<n;x++)pixels[z*n+x]=Math.round(clamp((baseHeight(TERRAIN.minX+x/(n-1)*2950,TERRAIN.minZ+z/(n-1)*2000)+8)/32,0,1)*255);
  const depths=new T.DataTexture(pixels,n,n,T.RedFormat);depths.minFilter=depths.magFilter=T.LinearFilter;depths.needsUpdate=true;
  const uniforms={time:{value:0}},material=new T.MeshStandardMaterial({color:0x0b2229,roughness:.27,metalness:.04,envMapIntensity:.55});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=uniforms.time;shader.uniforms.uCoast={value:depths};
    shader.uniforms.tRefl=planarReflUniforms.tRefl;shader.uniforms.tReflBlur=planarReflUniforms.tReflBlur;shader.uniforms.uReflMatrix=planarReflUniforms.uReflMatrix;shader.uniforms.uReflEnabled=planarReflUniforms.uReflEnabled;
    shader.uniforms.uReflPlane=planarReflUniforms.uReflPlane;
    shader.vertexShader='uniform float uTime;uniform mat4 uReflMatrix;varying vec3 vWater;varying vec4 vWaterRefl;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(vec3(-cos(position.x*.022+uTime*.55)*.0040,-cos(position.y*.034-uTime*.4)*.0041,1.));');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=sin(position.x*.022+uTime*.55)*.18+sin(position.y*.034-uTime*.4)*.12;vec4 wWp=modelMatrix*vec4(transformed,1.);vWater=wWp.xyz;vWaterRefl=uReflMatrix*wWp;');
    shader.fragmentShader='uniform float uTime,uReflEnabled,uReflPlane;uniform sampler2D uCoast,tRefl,tReflBlur;varying vec3 vWater;varying vec4 vWaterRefl;\n'+skyNoise+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 coastUv=(vWater.xz-vec2(-1400.,-1000.))/vec2(2950.,2000.);
     float ground=texture2D(uCoast,coastUv).r*32.-8.;float depth=max(0.,vWater.y-ground);
     float swell=artField(vWater.xz*.016+vec2(uTime*.006,0.));
     // R60 brooding coastal storm water: dark slate-teal Beer-Lambert body at
     // all depths (eliminating the muddy brown siltBody carpet), with foam
     // strictly gated to the actual 0.03-0.42m shoreline band.
     vec3 absorb=exp(-depth*vec3(1.10,.62,.44));
     vec3 shallowBody=vec3(.018,.044,.048);
     vec3 deepBody=vec3(.007,.020,.029);
     vec3 waterBody=mix(deepBody,shallowBody,absorb)*(.88+swell*.22);
     diffuseColor.rgb=mix(waterBody,diffuseColor.rgb,.22);
     float shoreBand=smoothstep(.03,.10,depth)*(1.-smoothstep(.16,.42,depth));
     float wash=sin(depth*18.-uTime*1.6+artField(vWater.xz*.12)*2.4)*.5+.5;
     float foamField=artField(vWater.xz*.35+vec2(uTime*.04,0.));
     float foam=smoothstep(.46,.82,shoreBand*(.48+.36*wash+.44*foamField));
     float foamFade=1.-smoothstep(55.,145.,length(cameraPosition-vWater));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.40,.38),foam*.52*foamFade);
     vec3 toEye=normalize(cameraPosition-vWater);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec2 wpW=vWater.xz;
     float wDist=length(cameraPosition-vWater);
     float wAtt=mix(1.,.26,smoothstep(45.,320.,wDist));
     // Rotated multi-octave wave slopes + smooth FBM break up repetitive bars
     // and eliminate shallow gravel stipple under antialias:false.
     float w1=cos(wpW.x*.24+wpW.y*.17+uTime*.85)*.048*wAtt;
     float w2=cos(wpW.x*-.18+wpW.y*.31-uTime*1.05)*.040*wAtt;
     float w3=cos(wpW.x*.46+wpW.y*-.38+uTime*1.35)*.018*wAtt;
     vec2 rp=wpW*.34+vec2(uTime*.14,-uTime*.11);
     float rxW=(artField(rp+vec2(.15,0.))-artField(rp-vec2(.15,0.)))*.14*wAtt;
     float rzW=(artField(rp+vec2(0.,.15))-artField(rp-vec2(0.,.15)))*.14*wAtt;
     vec3 wNorm=normalize(vec3(-(w1+w2+rxW),1.,-(w2+w3+rzW)));
     normal=normalize((viewMatrix*vec4(wNorm,0.)).xyz);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     // R60 soft-compress & warm directional sun specular column so stormy sea
     // shimmers broken bronze-amber instead of clipping to a solid white bar.
     vec3 wSpec=reflectedLight.directSpecular;
     float wSpecMax=max(max(wSpec.r,wSpec.g),wSpec.b);
     reflectedLight.directSpecular=(wSpec/(1.+wSpecMax*1.95))*vec3(1.,.78,.50);
     vec3 wIndS=reflectedLight.indirectSpecular;
     float wIndMax=max(max(wIndS.r,wIndS.g),wIndS.b);
     reflectedLight.indirectSpecular=(wIndS/(1.+wIndMax*1.35))*vec3(.92,.82,.72);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     {
      vec3 rDir=reflect(-toEye,wNorm);
      float fres=0.16+0.78*pow(1.-clamp(dot(toEye,wNorm),0.,1.),3.8);
      vec3 stormSky=mix(vec3(.028,.034,.038),vec3(.095,.066,.046),smoothstep(-.05,.45,rDir.y));
      // Capillary waves break up hard mirror pixels at grazing angles.
      // Fade independent wavelengths as the projected footprint widens.
      float footprint=max(length(dFdx(wpW)),length(dFdy(wpW)));
      vec2 drift=vec2(rxW,rzW)*13.+vec2(.37,-.53)*uTime;
      float chop=sin(dot(wpW,vec2(1.2,5.1))+uTime*2.6+foamField*17.+rxW*39.)
        *(1.-smoothstep(.16,.62,footprint));
      float ruffle=2.*artNoise(wpW*vec2(1.6,4.2)+drift+foamField*5.)-1.;
      float breaker=(chop*.37+ruffle*.85)*(1.-smoothstep(.13,.53,footprint));
      float hullWash=0.,hullShade=0.;
      vec2 ship=abs(vec2(vWater.x-${EAST_FERRY_X.toFixed(1)},vWater.z-300.));
      if(ship.x<17.&&ship.y<36.&&wDist<145.){
       float t=clamp((vWater.y+1.5)/2.35,0.,1.);
       vec2 section=vec2(ship.x,vWater.z-300.)/mix(vec2(9.2,.858),vec2(11.25,.92),t);
       float hullGap=-32.;
       ${hullDistanceGLSL}
       float poolEdge=hullGap+.14*breaker+.38*(foamField-.5);
       hullShade=(1.-smoothstep(.0,2.15,poolEdge))*foamFade;
       float lace=.29+.36*breaker+.24*sin(4.7*hullGap-uTime*1.26+foamField*21.)+.17*foamField;
       hullWash=(1.-smoothstep(.04,.62,poolEdge))*smoothstep(.33,.94,lace)*foamFade;
      }
      vec3 wRefl=stormSky;
      if(uReflPlane<1.&&uReflEnabled>.5&&vWaterRefl.w>0.){
       vec2 ruv=vWaterRefl.xy/max(vWaterRefl.w,1e-4);
       vec2 wave=wNorm.xz+vec2(chop,breaker)*.044;
       vec2 jit=wave*vec2(.063,.147)*(.5+.5*fres);
       vec3 rSharp=texture2D(tRefl,clamp(ruv+jit,0.002,0.998)).rgb;
       vec3 rBlur=texture2D(tReflBlur,clamp(ruv+jit*0.5,0.002,0.998)).rgb;
       vec3 pRefl=mix(rSharp,rBlur,smoothstep(35.,200.,wDist)*.65)*vec3(.94,.86,.76);
       float pPeak=max(max(pRefl.r,pRefl.g),pRefl.b);
       pRefl=pRefl/(1.+pPeak*.75);
       vec2 edge=min(ruv,1.-ruv);
       float inBounds=smoothstep(0.,.056,min(edge.x,edge.y));
       wRefl=mix(stormSky,pRefl,inBounds*(1.-smoothstep(180.,600.,wDist)));
      }
      float rAmt=fres*.82*(1.-foam*.65);
      outgoingLight=outgoingLight*(1.-rAmt*.55)+wRefl*rAmt;
      outgoingLight*=(1.-.32*hullShade)*(1.+breaker*.17);
      outgoingLight+=vec3(.048,.068,.079)*smoothstep(.35,.96,breaker)*fres;
      outgoingLight=mix(outgoingLight,vec3(.32,.39,.41),hullWash*.56);
     }
     #include <opaque_fragment>
    `);
  };
  const water=new T.Mesh(new T.PlaneGeometry(8000,8000,200,200),material);water.rotation.x=-Math.PI/2;water.position.y=.2;water.renderOrder=1;scene.add(water);return {water,uniforms};
}
export function createWorld(scene,data,{arrivalTreads=false}={}){
  scene.background=new T.Color(0x486684);scene.fog=new T.Fog(0x486684,95,820);
  const sky=createSky(scene),rain=createCoastalRain(scene),water=createWater(scene),kit=new Kit(scene,data.buildings),lampSpots=[];
  const hemi=new T.HemisphereLight(0xa8c6e2,0x645244,.86);scene.add(hemi);const lighting={key:1.10,fill:1.0};
  const sun=new T.DirectionalLight(0xffecd1,1.5);sun.position.set(-700,850,250);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-56,right:56,top:56,bottom:-56,near:24,far:300});sun.shadow.bias=-.00025;sun.shadow.normalBias=.06;sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;scene.add(sun,sun.target);const fill=new T.DirectionalLight(0x849bb5,.34);fill.position.set(620,210,-480);scene.add(fill);const sunDir=new T.Vector3(-115,135,72).normalize(),sunRot=new T.Matrix4().lookAt(new T.Vector3(),sunDir.clone().negate(),new T.Vector3(0,1,0)),sunInv=sunRot.clone().invert(),sunPoint=new T.Vector3(),sunTexel=112/1536;let shadowAt=-Infinity,shadowX=NaN,shadowZ=NaN;
  const terrainMesh=buildTerrain(scene,data.trees);const accessVertices=accessSurface(data.accessPaths,terrainHeight,TERRAIN),accessGeometry=surface(accessVertices),accessUV=[];for(let i=0;i<accessVertices.length;i+=3)accessUV.push(accessVertices[i]/2,accessVertices[i+2]/2);accessGeometry.setAttribute('uv',new T.Float32BufferAttribute(accessUV,2));const accessMesh=new T.Mesh(accessGeometry,new T.MeshStandardMaterial({color:0xb0a17a,map:grain,flatShading:true,roughness:.88,metalness:.02}));accessMesh.receiveShadow=true;scene.add(accessMesh);const wetCityGroup=buildRoads(scene,kit);for(const b of data.buildings){compileBuilding(kit,b,arrivalTreads);compilePieces(kit,cityForecourtPlan(b,groundHeight).pieces);}
  kit.geometries.trunk=coastalTrunk();kit.geometries.pine=shorePine();kit.geometries.crown=broadCrown();
  for(const t of data.trees)tree(kit,t.x,t.y,t.z,t.scale,t.kind,t.rotation);
  for(const r of data.rocks)kit.add('granite',r.x,r.y+r.s*.35,r.z,r.s,r.s*.7,r.s*.8,0x75796e,r.r,null,.25);
  coastLine(kit,coastPoles);
  buildBridge(scene,kit);buildLandmarks(scene,kit);compilePieces(kit,civicCraftPlan().pieces);streetDetails(scene,kit,data,lampSpots);authoredDetails(scene,kit,data,sign);placeDetails(scene,kit,data,sign);streetCraft(kit,data);const botany=coastalBotany(kit,data);
  for(const z of [222,196,172])lampSpots.push([1171.95,19.45,z,5.4]);
  lampSpots.push([HOSPITAL_GENERATOR.x,17.85,HOSPITAL_GENERATOR.z-3,3.8]);
  // Bent-arm lamps along the curb, out of the road and the doorway.
  for(const x of [587.25,615]){
    const z=-8.45;
    kit.add('cylinder',x,16.89,z,.075,5.46,.075,COLORS.metal);
    kit.add('cylinder',x,14.56,z,.15,.8,.15,COLORS.metal);
    kit.rod([x,19.44,z],[x,19.44,z+1.78],.055,COLORS.metal);
    kit.rod([x,18.56,z],[x,19.44,z+1.32],.036,COLORS.metal);
    kit.add('cylinder',x,19.32,z+1.6,.34,.18,.34,COLORS.metal);
    kit.box(x,19.2,z+1.6,.39,.10,.39,0xffdb94,0,6);
    lampSpots.push([x,19.14,z+1.6,5.05,.49]);
  }
  const office=data.buildings.find(b=>b.id==='building-79');
  for(const side of [-1,1]){
    const x=office.x+side*(office.w/4+.75),width=office.w/2-1.5;
    kit.box(x,14.46,office.entry.z+.22,width,.60,.12,0x48564e,0,1);
    kit.box(x,14.79,office.entry.z+.26,width,.09,.20,0x273e3c,0,0);
    kit.box(office.x+side*1.58,15.45,office.entry.z+.24,.16,2.8,.16,0x33403c,0,0);
  }
  const ferry=ferryQueue(scene,true);
  ferry.set({finalist:true});
  for(const x of [596,602]){
    kit.box(x,16.43,-13.92,1.28,.11,.22,0x383533);
    kit.box(x,16.36,-13.92,1.16,.056,.16,0xffbf72,0,6);
    lampSpots.push([x,16.34,-13.92,2.28]);
  }
  createLampCones(scene,lampSpots);
  const lampCones=scene.children.at(-1);
  // R41: additive pool decals retired — the analytic lamp term in the ground
  // shader produces both the diffuse pool and the wet specular streak, which
  // a decal physically cannot. createLampPools remains for reference.
  const lampPools=null;
  // R41: pack lamp positions into the shared terrain uniforms. Lamp heads sit
  // ~19-20m up; the pool radius scales with height. Color is the warm sodium
  // amber of the cones, dimmed to a painterly intensity. Lamps are static, so
  // only the nearest-12 selection changes as the camera moves.
  const lampWorld=lampSpots.map(([x,y,z,,power=1])=>({x,y,z,radius:32,color:[power,.62*power,.30*power]}));
  updateLampUniforms(lampWorld,{x:0,y:0,z:0},true);
  worldLampData.lamps=lampWorld;
  const routes=routeCraft(kit,data);
  compilePieces(kit,domesticExteriorPlan(data,terrainHeight).pieces);
  const settlement=buildSettlement(scene,kit,data,sign);
  outerCoast(scene);
  // Broken coastline is framed by offshore rock stacks and distant silhouettes.
  const rng=random(6);for(let i=0;i<50;i++){const a=i/50*Math.PI*2,x=-490+Math.cos(a)*700,z=Math.sin(a)*600;if(x>20&&Math.abs(z)<220)continue;
    // Offshore rocks read as sea stacks: tall and narrow enough to break the
    // surface as vertical stone, not submerged pancakes. One in four becomes
    // a low reef shelf instead, so the ring has rhythm rather than uniformity.
    const reef=i%4===0,sx=reef?10+rng()*14:6+rng()*8,sy=reef?4+rng()*4:14+rng()*20,sz=reef?10+rng()*14:6+rng()*9;
    kit.add('headland',x,-3+sy*.22,z,sx,sy,sz,reef?0x74857a:0x6b7d70,rng()*6,null,.25);}
  for(let i=0;i<12;i++)kit.add('headland',-1600+i*280,-25,-1600,250+rng()*180,90+rng()*70,220,0x91afa7,rng()*6,null,.25);
  // Grass patches and low coastal scrub share the same seed as the terrain.
  const arrivalHouse=data.buildings.find(b=>b.id==='arrival-house');
  for(let i=0;i<4600;i++){
    const x=-1030+rng()*1100,z=-440+rng()*850,y=terrainHeight(x,z),r=roadAt(x,z);
    // R50: reject steep banks — the terrain shader paints those as exposed
    // rock/mud, and isolated tufts on the barren splat read as floating
    // spiders. Finite-difference slope approximates the shader's mask.
    const slopeT=Math.hypot(terrainHeight(x+1.2,z)-terrainHeight(x-1.2,z),terrainHeight(x,z+1.2)-terrainHeight(x,z-1.2))/2.4;
    if(y<5||slopeT>.22||reservedPlace(x,z,.9)||settlementReserved(x,z,1.5)||accessReserved(data.accessPaths,x,z,1.3)||r.distance<r.width*.5+3.2||data.buildings.some(b=>Math.abs(x-b.x)<b.w*.5+3&&Math.abs(z-b.z)<b.d*.5+3))continue;
    const s=.40+rng()*.38;
    for(let j=0;j<3;j++){
      const a=j*2.4,x1=x+Math.cos(a)*.52,z1=z+Math.sin(a)*.52;
      const rotation=rng()*6;
      if(arrivalHouse&&entranceHeight(arrivalHouse,x1,z1)!==null)continue;
      kit.add('tuft',x1,terrainHeight(x1,z1)-.02,z1,s,s,s,i%3?0x4d5d38:0x616b3f,rotation,null,4);
    }
    if(i%5===0&&(!arrivalHouse||entranceHeight(arrivalHouse,x,z)===null))kit.add('shingle',x,y+.22,z,.6,.38,.6,0x738657,0,null,.25);
  }
  const stats=kit.finish();stats.botany=botany;stats.routes=routes;const contactShadows=addContactShadows(scene,data,kit.quayContacts);const movingRoots=new Set([sky.sky,rain.mesh,sun,sun.target,settlement.boat]);for(const root of scene.children)if(!root.isCamera&&!movingRoots.has(root))freezeLocalTransforms(root);const coastalMotion=createCoastalMotion(scene),life=createSettlementLife(scene,data);
  const birds=new T.Group();const birdMat=new T.MeshBasicMaterial({color:0x3e5754});for(let i=0;i<12;i++){const geo=surface([-1,0,0,0,.25,0,0,0,.3,0,.25,0,1,0,0,0,0,.3]);const bird=new T.Mesh(geo,birdMat);bird.userData.phase=i*.52;birds.add(bird);}scene.add(birds);
  const reflHide=[{obj:water.water},{obj:rain.mesh},{obj:lampCones},{obj:lampPools},{obj:birds},{obj:wetCityGroup},{obj:terrainMesh,cityOnly:true},{obj:accessMesh,cityOnly:true},...contactShadows.map(obj=>({obj})),...stats.detailRoots.map(obj=>({obj}))].filter(e=>e.obj);
  const updateRoomLight=createRoomLight(data.buildings);
  const worldObj={stats,sun,hemi,lighting,fill,water:water.uniforms,sky,reflHide,shadowUpdated:false,coastalMotion,life,settlement,update(time,player,day=.68,relays=[],fov=60,view=null){ferry.update(time,player);updateRoomLight(player);updateLampUniforms(null,player);const roomScale=Math.max(1,Math.min(2.4,Math.tan(Math.PI/6)/Math.tan(fov*Math.PI/360)));stats.update(player,roomScale,view);kit.material.userData.wind.value=time;life.update(time,player);settlement.update(time,player);water.uniforms.time.value=time;sky.uniforms.time.value=time;sky.sky.position.copy(player);rain.update(time);coastalMotion.update(time,relays);const light=.55+.45*Math.max(0,Math.sin(day*Math.PI));sun.intensity=1.51*light*lighting.key;hemi.intensity=(.78+.20*light)*lighting.fill;const sx=Math.round(player.x),sz=Math.round(player.z),sy=groundHeight(sx,sz);sunPoint.set(sx,sy,sz).applyMatrix4(sunInv);sunPoint.x=Math.round(sunPoint.x/sunTexel)*sunTexel;sunPoint.y=Math.round(sunPoint.y/sunTexel)*sunTexel;sunPoint.z=Math.round(sunPoint.z/sunTexel)*sunTexel;sunPoint.applyMatrix4(sunRot);sun.target.position.copy(sunPoint);sun.position.copy(sunPoint).addScaledVector(sunDir,220);sun.target.updateMatrixWorld();// Keep the 1536px shadow pass at 17Hz; lighting and colour still draw every frame.
    // Teleports invalidate immediately; the cached map stays world anchored
    // between updates under the fixed sun direction.
    const shadowNow=performance.now();const didShadow=shadowNow-shadowAt>=59||!Number.isFinite(shadowX)||Math.hypot(sx-shadowX,sz-shadowZ)>12;if(didShadow){sun.shadow.needsUpdate=true;shadowAt=shadowNow;shadowX=sx;shadowZ=sz;}worldObj.shadowUpdated=didShadow;for(let i=0;i<birds.children.length;i++){const b=birds.children[i],a=time*.06+i*.52;b.position.set(-490+Math.cos(a)*330,95+Math.sin(a*3)*12,30+Math.sin(a)*230);b.rotation.y=-a;b.scale.y=.6+Math.sin(time*3+i)*.4;}}};
  return worldObj;
}

function addContactShadows(scene,data,quayContacts){
  const shadows=[];
  if(quayContacts?.length){
    const freight=quayShadowMesh(quayContacts);
    scene.add(freight);
    shadows.push(freight);
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d'),gradient=c.createRadialGradient(32,32,2,32,32,32);gradient.addColorStop(0,'rgba(24,34,26,.36)');gradient.addColorStop(.45,'rgba(24,34,26,.18)');gradient.addColorStop(1,'rgba(24,34,26,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);const texture=new T.CanvasTexture(canvas),material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const urbanTrees=data.trees.filter(t=>t.urban);
  if(urbanTrees.length){
   const geometry=new T.PlaneGeometry(2,2);geometry.rotateX(-Math.PI/2);const mesh=new T.InstancedMesh(geometry,material,urbanTrees.length);
   for(let i=0;i<urbanTrees.length;i++){const t=urbanTrees[i];dummy.position.set(t.x+.35,groundHeight(t.x,t.z)+.028,t.z);dummy.quaternion.identity();dummy.scale.set(t.scale*5,1,t.scale*4);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.computeBoundingSphere();scene.add(mesh);shadows.push(mesh);
  }
  // Building base ambient-occlusion aprons (city decks sit at groundHeight >= 14.16, above terrainHeight).
  const bc=document.createElement('canvas');bc.width=bc.height=64;const bx=bc.getContext('2d'),bg=bx.createRadialGradient(32,32,8,32,32,32);bg.addColorStop(0,'rgba(12,18,16,.52)');bg.addColorStop(.68,'rgba(12,18,16,.34)');bg.addColorStop(1,'rgba(12,18,16,0)');bx.fillStyle=bg;bx.fillRect(0,0,64,64);const bTex=new T.CanvasTexture(bc),bMat=new T.MeshBasicMaterial({map:bTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const cityBuildings=data.buildings.filter(b=>b.x>=355);
  if(cityBuildings.length){
   const bGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),bMesh=new T.InstancedMesh(bGeo,bMat,cityBuildings.length);
   for(let i=0;i<cityBuildings.length;i++){const b=cityBuildings[i],y=Math.max(b.baseY,groundHeight(b.x,b.z));dummy.position.set(b.x,y+.024,b.z);dummy.quaternion.identity();dummy.scale.set(b.w+2.0,1,b.d+2.0);dummy.updateMatrix();bMesh.setMatrixAt(i,dummy.matrix);}bMesh.computeBoundingSphere();scene.add(bMesh);shadows.push(bMesh);
  }
  // Natural trees span terrain folds; clip their decals to the same triangles
  // as the ground. One shared mesh/material replaces their tangent instances.
  const natural=treeContactShadowGeometry(data.trees,terrainHeight,TERRAIN);
  if(natural.positions.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(natural.positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(natural.uvs,2));geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,material);mesh.name='Natural tree contact shadows';scene.add(mesh);shadows.push(mesh);}
  // R42 rounded-rect aprons: rectangular props (crates, benches, planters,
  // containers) need a footprint-shaped falloff, not a radial blob. The canvas
  // shadowBlur gives a soft-edged rounded rectangle in one pass.
  const rc=document.createElement('canvas');rc.width=rc.height=64;const rx=rc.getContext('2d');
  // Small dense core, wide soft falloff: the blur carries the apron, so the
  // decal reads as a gradient rather than a slab. Alpha stays painterly-low.
  rx.fillStyle='rgba(10,16,14,0)';rx.fillRect(0,0,64,64);
  rx.shadowColor='rgba(10,16,14,.8)';rx.shadowBlur=22;rx.fillStyle='rgba(10,16,14,.34)';
  rx.beginPath();rx.roundRect(26,26,12,12,4);rx.fill();
  const rTex=new T.CanvasTexture(rc),rMat=new T.MeshBasicMaterial({map:rTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const solids=civicCraftPlan().solids.filter(s=>s.w>=.4&&s.d>=.4&&s.w<40&&s.d<40);
  if(solids.length){
   const rGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),rMesh=new T.InstancedMesh(rGeo,rMat,solids.length);
   for(let i=0;i<solids.length;i++){const s=solids[i];dummy.position.set(s.x,s.y+.035,s.z);dummy.quaternion.identity();dummy.rotation.set(0,0,0);dummy.scale.set((s.w+1.3)*2.6,1,(s.d+1.3)*2.6);dummy.updateMatrix();rMesh.setMatrixAt(i,dummy.matrix);}
   rMesh.instanceMatrix.needsUpdate=true;rMesh.computeBoundingSphere();rMesh.renderOrder=1;scene.add(rMesh);shadows.push(rMesh);
  }
  // R42 rocks: the sea stacks and boulders sat on the terrain ungrounded.
  // Decals only for small/medium boulders: sea-stack scale rocks span too
  // much terrain and overlapping aprons carpet the ground opaque. Cap both.
  const groundableRocks=data.rocks.filter(r=>r.s<5);
  if(groundableRocks.length){
   const kGeo=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),kMesh=new T.InstancedMesh(kGeo,material,groundableRocks.length);
   for(let i=0;i<groundableRocks.length;i++){const r=groundableRocks[i];dummy.position.set(r.x,groundHeight(r.x,r.z)+.03,r.z);dummy.quaternion.identity();dummy.rotation.set(0,0,0);dummy.scale.set(Math.min(r.s*1.2,5),1,Math.min(r.s*1.1,4.5));dummy.updateMatrix();kMesh.setMatrixAt(i,dummy.matrix);}
   kMesh.instanceMatrix.needsUpdate=true;kMesh.computeBoundingSphere();kMesh.renderOrder=1;scene.add(kMesh);shadows.push(kMesh);
  }
  return shadows;
}
