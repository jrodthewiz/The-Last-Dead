import * as T from '../vendor/three.module.js';
import {random} from './data.js';
import {canopyUV} from './forest-light.js';
import {SPRAY_RANGE,pineProfile} from './coastal-canopy.js';

// One reusable mesh per species. Positions are local to the existing tree,
// crown or fern, so the art layer never adds collision or placement state.
const outerRange={pine:392,crown:288};
const species={
  pine:{map:'pine',seed:13977,count:82,range:SPRAY_RANGE},
  crown:{map:'oak',seed:491,count:30,range:SPRAY_RANGE},
  fern:{seed:108,count:7,range:65},
  sedge:{range:62},
  thicket:{range:73}
};

// Draw once per grove. Alternating pinnae leave real gaps between the
// fronds at eye level without increasing the seven-quad instance budget.
// The source depicts one shoot. Build an entire bough from that shoot once
// when the image arrives. The same mip chain covers the two forest ranges.
export function needleBough(texture){
  const shoot=texture.image;
  if(!shoot?.width)return;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const brush=canvas.getContext('2d');
  if(!brush)return;
  const rng=random(6103);
  brush.lineCap='round';
  const trunk=t=>249+13*Math.sin(6*t)+7*t;
  for(let i=0;i<24;i++){
    const t=i/24,next=(i+1.1)/24;
    brush.beginPath();brush.moveTo(trunk(t),512-482*t);
    brush.lineTo(trunk(next),512-482*next);
    brush.strokeStyle='#473f2e';brush.lineWidth=10-8*t;brush.stroke();
  }
  for(let i=0;i<17;i++){
    const t=.068+i*.050,side=i%2?1:-1;
    const reach=(.59+.43*rng())*(1-.63*t);
    brush.save();
    brush.translate(trunk(t),512-445*t);
    brush.rotate(side*(1.22-.94*t+.56*(rng()-.5)));
    if(i%3===1)brush.scale(-1,1);
    const width=119*reach;
    brush.drawImage(shoot,-width*.48,-249*reach,width,256*reach);
    brush.restore();
  }
  brush.drawImage(shoot,199,2,108,155);
  texture.image=canvas;
  texture.needsUpdate=true;
}

function fernMap(){
  return new T.TextureLoader().load(new URL('../assets/pbr/forest-fronds.webp',import.meta.url).href);
}

export function sprayGeometry(shape,distant=false){
  const {seed,count:fullCount}=species[shape],rng=random(seed);
  // Stagger distant boughs around the full circumference. A regular subset
  // of the near needles left holes when several selected sprays faced away.
  const farPine=distant&&shape==='pine',count=farPine?40:fullCount;
  const slots=Array.from({length:count},(_,i)=>i);
  for(let i=count-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [slots[i],slots[j]]=[slots[j],slots[i]];
  }
  const positions=[],uv=[],colors=[],indices=[];
  function spray(base,tip,side,light){
    const offset=positions.length/3;
    for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
      // Tuck the card heel into the leader instead of crossing nearby sprays.
      const v=(y?tip:base).clone().addScaledVector(side,(x-.5)*(y?1:shape==='pine'?.65:shape==='fern'?.61:1));
      positions.push(v.x,v.y,v.z);
      // Four shoots share a texture and a single draw. Reverse alternate
      // shoots about the rachis without moving their roots in the wind.
      if(shape==='fern'){
        const stem=offset/4;
        uv.push(((stem%4)+(stem>3?1-x:x))*.25,y);
      }else uv.push(x,y);
      const k=light*(y?1.2:.54);
      if(shape==='pine'){
        // Cool, sheltered inner needles give way to sunlit yellow-green
        // shoots. The two edges face different amounts of open sky.
        const sky=T.MathUtils.clamp(.5+side.y*(x-.5)*.36+(v.y-8)*.049,0,1);
        const tipLight=k*(.69+sky*.67)*(.93+.22*Math.sin(base.y*4.26+tip.x*3.1));
        colors.push(tipLight*(.74+y*.24+sky*.19),tipLight,tipLight*(1.14-.27*y-.14*sky));
      }else colors.push(k,k,k);
    }
    indices.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2);
  }
  for(let i=0;i<count;i++){
    const t=(i+rng())/count,a=farPine?i*2.39996+rng()*.45:2*Math.PI*(slots[i]+rng())/count;
    const radial=new T.Vector3(Math.cos(a),0,Math.sin(a));
    const side=new T.Vector3(-radial.z,0,radial.x);
    const up=new T.Vector3(0,1,0);
    if(shape==='pine'){
      const tier=(i%9)*.28;
      const height=13*(.221+.779*t)+.24*Math.sin(tier*4+i*.39);
      const length=(3.42-2.86*t)*(1+.235*(2*rng()-1));
      const root=new T.Vector3(.34*T.MathUtils.smoothstep(height,2,6.8),height,0);
      const tip=root.clone().addScaledVector(radial,length*1.18).addScaledVector(up,.76*t-.93+rng()*.88);
      // Follow the weight of the older lower branches. A little lift at
      // the leader leaves gaps for the sky between the upper whorls.
      const twist=Math.sin(i*2.39+2*a),whorl=Math.sin(height*3.1+a*.37);
      tip.y+=.57*t-.86*(1.-t)+.33*whorl;
      tip.addScaledVector(side,.16*length*twist);
      const width=(.68+length*.61)*(.93+.14*whorl);
      if(farPine){
        // Tilt alternating fans into view even from the valley floor.
        side.applyAxisAngle(radial,(i%2?1:-1)*(.67+rng()*.61));
        tip.y+=.58*(t-.46);
        spray(root,tip,side.multiplyScalar(width*1.45),.86+t*.50);
        continue;
      }
      // Offset the hanging fork from the main shoot. Avoid edge-on
      // horizontal cards when viewing the canopy from below a ridge.
      const bank=(i%2?1:-1)*(.54+.39*twist);
      const axis=side.clone().applyAxisAngle(radial,bank);
      const fork=tip.clone().lerp(root,.09+.1*whorl).addScaledVector(side,.26*width*twist);
      fork.y-=width*(.14+.16*(1.-t));
      spray(root,tip,axis.multiplyScalar(width),.81+t*.52);
      spray(root,fork,up.applyAxisAngle(radial,bank*.73).multiplyScalar(width*.79),.66+t*.49);
    }else if(shape==='crown'){
      const y=2*t-1;
      radial.multiplyScalar(Math.sqrt(1-y*y)).addScaledVector(up,y);
      const axis=side.applyAxisAngle(radial,rng()*Math.PI);
      const tangent=new T.Vector3().crossVectors(axis,radial);
      const root=radial.clone().multiplyScalar(.38);
      const tip=radial.clone().multiplyScalar(1.05+rng()*.36).addScaledVector(up,.12);
      spray(root,tip,axis.multiplyScalar(.88),1+y*.33);
      spray(root,tip,tangent.multiplyScalar(.76),.95+y*.32);
    }else{
      // Older, low, arching fronds break up the skirt under the upright shoots.
      const low=i%2===0;
      const tip=radial.clone().multiplyScalar(low?.56+.28*rng():.28+.28*rng()).addScaledVector(up,low?.12+.21*rng():.44+.37*rng());
      side.applyAxisAngle(radial,(rng()-.5)*1.65);
      spray(new T.Vector3(),tip,side.multiplyScalar(.20+.067*rng()),low?.7+.18*rng():.87+.22*rng());
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

// Root / tip extents in the 1K field scan. Avoid the two isolated seed
// stems on the right. Each group below mixes wide and upright leaves.
const grassUV=[
 [544,364,740,565],[47,424,195,562],[283,409,476,556],
 [709,677,891,1019],[430,698,635,1019],[232,641,399,1015],
 [792,325,964,567],[44,694,178,1016],[358,25,487,323]
];

// Six woody shoots with staggered leaves. Each shoot grows from a
// shared root, so a thicket keeps its depth as the player moves past it.
export function shrubSprays(){
  const p=[],uv=[],colors=[],indices=[],rng=random(77126);
  function strip(root,tip,lateral,colour,stem=false){
    const offset=p.length/3;
    for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
      const v=(y?tip:root).clone().addScaledVector(lateral,x-.5);
      p.push(v.x,v.y,v.z);
      if(stem)uv.push(.5,.51);
      else uv.push(x,y);
      const k=colour*(y?1.17:.66);
      if(stem)colors.push(k*1.04,k*.54,k*.35);
      else colors.push(k*(.79+.28*y),k,k*(1.13-.32*y));
    }
    indices.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2);
  }
  for(let i=0;i<6;i++){
    const a=i*2.39996,reach=.15+.087*i;
    const top=new T.Vector3(reach*Math.cos(a),.90-.087*i+.17*rng(),reach*Math.sin(a));
    strip(new T.Vector3(),top,new T.Vector3(-.018*Math.sin(a),0,.018*Math.cos(a)),.42,true);
    for(let j=0;j<9;j++){
      const t=.27+.09*j;
      const azimuth=j*2.65+a+rng()*.58;
      const n=new T.Vector3(Math.cos(azimuth),0,Math.sin(azimuth));
      const width=new T.Vector3(-n.z,0,n.x).applyAxisAngle(n,rng()*1.2-.56);
      const root=top.clone().multiplyScalar(t);
      const tip=root.clone().addScaledVector(n,.20+.16*rng());
      tip.y+=.27*t+.13*rng()-.16;
      strip(root,tip,width.multiplyScalar(.14+.15*rng()),(.45+.61*t)*(.69+.36*rng()));
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
}

export function sedgeSprays(){
  const p=[],uv=[],colors=[],indices=[],rng=random(40195);
  for(let i=0;i<11;i++){
    const bearing=2.4*i,reach=1.18*Math.sqrt(rng());
    const rx=reach*Math.cos(bearing),rz=reach*.62*Math.sin(bearing);
    const size=(.78+.47*rng())*(1.23-reach*.36);
    for(let j=0;j<2;j++){
      const a=bearing+j*1.53+.39*rng();
      const [l,t,r,b]=grassUV[j?(i+3)%6+3:i%3];
      const h=size*(j?.36+.31*rng():.21+.16*rng());
      const w=h*(r-l)/(b-t)*(j?1.33:1.45);
      const k=.74+.46*rng(),offset=p.length/3;
      for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]]){
        const radial=(x-.5)*w;
        p.push(rx+Math.cos(a)*radial+.19*h*y,h*y-.045,rz+Math.sin(a)*radial-.10*h*y);
        uv.push(((i%2?1-x:x)?r:l)/1024,1-(y?t:b)/1024);
        const exposure=(y?1.32:.32)*k;
        colors.push(exposure*(j?1:.84),exposure,exposure*(y?.87:1.23));
      }
      indices.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
}

export function leafLayers(scene,wind,forest){
  const templates=new Map(),tiles=[];
  const previous=new T.Vector3(Infinity,Infinity,Infinity);
  const instance=new T.Sphere(),matrix=new T.Matrix4();
  function template(shape,outer=false){
    const {map}=species[shape],range=outer?outerRange[shape]:species[shape].range;
    const texture=outer?templates.get(shape).material.map:shape==='fern'?fernMap():
      shape==='thicket'?new T.TextureLoader().load(new URL('../assets/pbr/salal-leaf.webp',import.meta.url).href):
      shape==='sedge'?new T.TextureLoader().load(new URL('../assets/pbr/wind-grass.webp',import.meta.url).href):
      new T.TextureLoader().load(new URL('./ez-tree/'+map+'.png',import.meta.url).href,shape==='pine'?needleBough:undefined);
    texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture,vertexColors:true,alphaTest:outer ? .21 : shape==='pine' ? .29 : shape==='sedge' ? .19 : .34,side:T.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.uniforms.groveTime=wind;
      shader.uniforms.uTreeCover={value:forest};
      shader.vertexShader='uniform sampler2D uTreeCover;uniform float groveTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 origin=instanceMatrix[3].xyz;
        vec3 limb=mat3(instanceMatrix)*position;
        // Shade each instance where it grows. Tops of mature trees emerge
        // into the light, and sheltered needles keep a cooler diffuse fill.
        vec2 loc=origin.xz+limb.xz;
        vec2 coverage=texture2D(uTreeCover,${canopyUV.replace('xz','loc')}).rg;
        float crown=${shape==='pine'?'smoothstep(3.,12.,position.y)':shape==='crown'?'.72':'0.'};
        float sideSun=dot(limb.xz,vec2(-.847,.531));
        float face=smoothstep(-1.25,1.23,sideSun);
        float key=1.-smoothstep(.09,.98,coverage.g+coverage.r*.41);
        float light=mix(key,.19+.81*face,crown);
        vColor.rgb*=mix(vec3(.60,.73,.89),vec3(1.54,1.33,1.06),light);
        vColor.rgb*=.82+.21*face+.12*crown;
        float d=distance(cameraPosition,origin);
        float fade=1.-smoothstep(${(range*.55).toFixed(1)},${range.toFixed(1)},d);
        float gust=sin(groveTime*1.25+dot(origin.xz,vec2(.08,.06)));
        float flutter=sin(groveTime*3.6+position.y*4.+origin.z);
        vec3 transformed=position;
        ${!Object.hasOwn(outerRange,shape)?'transformed.y*=fade;':''}
        vec2 pivot=${shape==='pine'?'vec2(.34*smoothstep(2.,6.8,position.y),0.)':'vec2(0.)'};
        transformed.xz=pivot+(position.xz-pivot)*fade;
        ${outer?'transformed.xz=pivot+(transformed.xz-pivot)*smoothstep(68.,108.,d)*1.13;':''}
        transformed.xz+=vec2(1.,.46)*${shape==='sedge'||shape==='thicket'?'smoothstep(0.,.72,position.y)':'uv.y'}*fade*(.059*gust+.018*flutter);
        ${shape==='pine'?`
          float bend=smoothstep(6.8,14.,position.y);
          float artHashSeed=fract(sin(dot(origin,vec3(12.9898,78.233,37.719)))*43758.5453);
          ${pineProfile}
          float rake=artHashSeed-.5;
          transformed.xz+=vec2(1.65,-.68)*rake*bend*bend*fade;
          transformed.xz+=vec2(.14*gust,.076*sin(groveTime*.9+origin.x*.09))*bend*fade;
          transformed.y+=.22*sin(position.y*2.1+artHashSeed*25.)*bend;
        `:''}
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec4 leaf=texture2D(map,vMapUv);
        float value=dot(leaf.rgb,vec3(.25,.65,.10));
        ${shape==='pine'
          ? 'diffuseColor.rgb*=vec3(.88,.98,1.04)*(.31+value*3.25);'
          : shape==='thicket'
          ? 'diffuseColor.rgb*=vec3(.13,.19,.14)+leaf.rgb*vec3(3.76,3.81,4.51);'
          : shape==='sedge'
          ? 'diffuseColor.rgb*=vec3(.16,.17,.15)+leaf.rgb*vec3(3.34,3.12,3.47);'
          : shape==='fern'
          ? 'diffuseColor.rgb*=(vec3(.14,.185,.12)+leaf.rgb*vec3(4.15,4.32,5.2));'
          : 'diffuseColor.rgb*=vec3(.86,1.,.97)*(.22+value*2.25);'}
        diffuseColor.a*=leaf.a;
      `);
    };
    material.customProgramCacheKey=()=>'coastal-sprays-'+shape+(outer?'-outer':'');
    const geometry=shape==='thicket'?shrubSprays():shape==='sedge'?sedgeSprays():sprayGeometry(shape,outer);
    if(outer&&shape==='crown'){
      // Sparse cross-sprays keep an irregular silhouette beyond the full
      // crown. Preserve the original distribution along the trunk.
      const indices=geometry.index.array,subset=[];
      const step=60;
      for(let i=0;i<indices.length;i+=step){
        const slot=i+(subset.length%12===0?0:6);
        for(let j=0;j<6;j++)subset.push(indices[slot+j]);
      }
      geometry.setIndex(subset);
    }
    return {geometry,material};
  }
  return {
    add(shape,source,outer=false){
      if(!Object.hasOwn(species,shape))return 0;
      const key=outer?shape+'-outer':shape;
      if(!templates.has(key))templates.set(key,template(shape,outer));
      const {geometry,material}=templates.get(key);
      const layer=new T.InstancedMesh(geometry,material,source.count);
      // Keep the source transforms untouched for the solid crowns and shadows.
      layer.instanceColor=new T.InstancedBufferAttribute(new Float32Array(source.count*3),3);
      layer.name='sprays-'+key;
      layer.userData.sprayLayer=true;

      const bounds=source.boundingSphere.clone();
      bounds.radius+=5;
      layer.boundingSphere=bounds.clone();
      if(!geometry.boundingSphere)geometry.computeBoundingSphere();
      scene.add(layer);
      tiles.push({layer,source,bounds,range:outer?outerRange[shape]:species[shape].range,outer});
      if(!outer&&Object.hasOwn(outerRange,shape))return 1+this.add(shape,source,true);
      return 1;
    },
    update(camera){
      // Sprays already taper to zero at range. Exclude collapsed instances
      // from the draw entirely, with a guard band between updates.
      if(previous.distanceToSquared(camera)<9)return;
      previous.copy(camera);
      for(const {layer,range,source,outer,bounds:b} of tiles){
        layer.visible=camera.distanceToSquared(b.center)<(range+4+b.radius)**2;
        if(!layer.visible)continue;
        const matrices=source.instanceMatrix.array,colors=source.instanceColor.array;
        // The source tile may span hundreds of metres. Cull against only
        // the live sprays, and keep the full bounds for later re-entry.
        let count=0;
        const live=layer.boundingSphere.makeEmpty();
        for(let i=0;i<source.count;i++){
          const j=i*16,dx=camera.x-matrices[j+12],dy=camera.y-matrices[j+13],dz=camera.z-matrices[j+14];
          const d2=dx*dx+dy*dy+dz*dz;
          if(d2>(range+4)**2||(outer&&d2<64*64))continue;
          matrix.fromArray(matrices,j);
          matrix.toArray(layer.instanceMatrix.array,count*16);
          instance.copy(layer.geometry.boundingSphere);
          instance.radius+=1.6; // maximum bend and wind in local space
          instance.applyMatrix4(matrix);
          live.union(instance);
          for(let k=0;k<3;k++)layer.instanceColor.array[count*3+k]=colors[i*3+k];
          count++;
        }
        layer.count=count;
        layer.visible=count>0;
        layer.instanceColor.needsUpdate=layer.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
