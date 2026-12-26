import * as T from '../vendor/three.module.js';
import {random} from './data.js';
import {SPRAY_RANGE,pineProfile} from './coastal-canopy.js';

// One reusable mesh per species. Positions are local to the existing tree,
// crown or fern, so the art layer never adds collision or placement state.
const outerRange={pine:392,crown:288};
const species={
  pine:{map:'pine',seed:13977,count:82,range:SPRAY_RANGE},
  crown:{map:'oak',seed:491,count:30,range:SPRAY_RANGE},
  fern:{seed:108,count:7,range:42}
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
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=512;
  const ctx=canvas.getContext('2d'),rng=random(728);
  const stem=t=>128+9*Math.sin(t*4.3);
  ctx.lineCap='round';
  for(let i=0;i<20;i++){
    const t=i/20;
    ctx.beginPath();ctx.moveTo(stem(t),512*(1-t));
    ctx.lineTo(stem(t+.05),512*(.95-t));
    ctx.lineWidth=6-4*t;ctx.strokeStyle='#b8b8b8';ctx.stroke();
  }
  for(let i=0;i<32;i++){
    const t=.065+i*.028,side=i%2?-1:1;
    const length=(31+82*Math.sin(Math.PI*t))*(.88+.12*rng());
    const rise=Math.min((1-t)*482,28+length*.24);
    ctx.save();ctx.translate(stem(t),512*(1-t));ctx.scale(side,1);
    ctx.beginPath();ctx.moveTo(-2,2);
    ctx.bezierCurveTo(length*.27,-rise*.11,length*.68,-rise*.25,length,-rise);
    ctx.quadraticCurveTo(length*.35,-rise*.78,-2,-3);
    const l=130+Math.round(54*t+22*rng());
    ctx.fillStyle='rgb('+l+','+l+','+l+')';ctx.fill();
    ctx.strokeStyle='rgba(236,242,201,.55)';ctx.lineWidth=1.7;
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(length*.49,-rise*.43,length,-rise);ctx.stroke();
    ctx.restore();
  }
  return new T.CanvasTexture(canvas);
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
      const v=(y?tip:base).clone().addScaledVector(side,(x-.5)*(y?1:shape==='pine'?.65:shape==='fern'?.38:1));
      positions.push(v.x,v.y,v.z);
      uv.push(x,y);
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
      const tip=radial.clone().multiplyScalar(low?.47+.22*rng():.22+.24*rng()).addScaledVector(up,low?.12+.16*rng():.38+.32*rng());
      side.applyAxisAngle(radial,(rng()-.5)*1.65);
      spray(new T.Vector3(),tip,side.multiplyScalar(.28+.11*rng()),low?.7+.18*rng():.87+.22*rng());
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

export function leafLayers(scene,wind){
  const templates=new Map(),tiles=[];
  const previous=new T.Vector3(Infinity,Infinity,Infinity);
  const instance=new T.Sphere(),matrix=new T.Matrix4();
  function template(shape,outer=false){
    const {map}=species[shape],range=outer?outerRange[shape]:species[shape].range;
    const texture=outer?templates.get(shape).material.map:shape==='fern'?fernMap():new T.TextureLoader().load(new URL('./ez-tree/'+map+'.png',import.meta.url).href,shape==='pine'?needleBough:undefined);
    texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture,vertexColors:true,alphaTest:outer ? .21 : shape==='pine' ? .29 : .34,side:T.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.uniforms.groveTime=wind;
      shader.vertexShader='uniform float groveTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 origin=instanceMatrix[3].xyz;
        float d=distance(cameraPosition,origin);
        float fade=1.-smoothstep(${(range*.55).toFixed(1)},${range.toFixed(1)},d);
        float gust=sin(groveTime*1.25+dot(origin.xz,vec2(.08,.06)));
        float flutter=sin(groveTime*3.6+position.y*4.+origin.z);
        vec3 transformed=position;
        vec2 pivot=${shape==='pine'?'vec2(.34*smoothstep(2.,6.8,position.y),0.)':'vec2(0.)'};
        transformed.xz=pivot+(position.xz-pivot)*fade;
        ${outer?'transformed.xz=pivot+(transformed.xz-pivot)*smoothstep(68.,108.,d)*1.13;':''}
        transformed.xz+=vec2(1.,.46)*uv.y*fade*(.059*gust+.018*flutter);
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
          : 'diffuseColor.rgb*=vec3(.86,1.,.97)*(.22+value*2.25);'}
        diffuseColor.a*=leaf.a;
      `);
    };
    material.customProgramCacheKey=()=>'coastal-sprays-'+shape+(outer?'-outer':'');
    const geometry=sprayGeometry(shape,outer);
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
      if(!outer&&shape!=='fern')return 1+this.add(shape,source,true);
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
