import * as T from '../vendor/three.module.js';

// One representative finish: broad worn steel, dark panels, narrow warm edges.
// Shared legacy textures remain owned by the other weapons that still use them.
export function finishExpeditionBreach(model){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#b6b9ab';ctx.fillRect(0,0,32,32);
 ctx.fillStyle='#a7ad9f';ctx.fillRect(0,8,32,6);ctx.fillStyle='#c1c4b6';ctx.fillRect(0,26,32,3);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const m=model.userData.breach.materials;
 for(const role of ['steel','panel','edge','brass']){m[role].map=role==='steel'?map:null;m[role].bumpMap=null;m[role].vertexColors=false;m[role].needsUpdate=true;}
 m.steel.color.setHex(0x738078);m.panel.color.setHex(0x445650);m.edge.color.setHex(0x9a9f84);m.brass.color.setHex(0xb39b68);
 model.userData.expeditionFinish={textureSize:32,roles:['steel','panel','edge','brass']};
}

export function breachGesture(shotAge,equipAge,aim=0,motion=true){
 const draw=1-T.MathUtils.smoothstep(equipAge,0,.28),time=Math.max(0,shotAge),weight=1-aim*.35;
 const kick=time<.4?Math.exp(-time*18):0;
 const settle=time>.09&&time<.34?Math.sin((time-.09)/.25*Math.PI)*.08:0;
 return {kick:(kick-settle)*weight,draw,roll:(motion?kick*.018:0)*weight-draw*.18};
}

const steelFinishCache = {maps:null};
const STEEL_FINISH_ROLES = {
  steel: {color:0x6e7c81,roughness:.50,metalness:.74,map:'steel',bump:.020},
  edge: {color:0xadb0a0,roughness:.34,metalness:.86,map:'edge',bump:.013},
  panel: {color:0x3b494b,roughness:.60,metalness:.54,map:'panel',bump:.018},
  wood: {color:0x70492f,roughness:.50,metalness:.03,map:'wood',bump:.026},
  brass: {color:0xa98a55,roughness:.42,metalness:.78,map:'brass',bump:.014},
  black: {color:0x14191b,roughness:.88,metalness:.10},
};

function createSteelFinishMaps(){
  if(steelFinishCache.maps)return steelFinishCache.maps;
  if(typeof document==='undefined')return (steelFinishCache.maps={});
  const size=256;
  const hash=(x,y,s)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1442695041);h=Math.imul(h^(h>>>15),2246822519);h=Math.imul(h^(h>>>13),3266489917);return ((h^(h>>>16))>>>0)/4294967295;};
  const noise=(x,y,period,seed)=>{
    const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
    const wrap=(a,b)=>hash(((a%period)+period)%period,((b%period)+period)%period,seed);
    const a=wrap(xi,yi),b=wrap(xi+1,yi),c=wrap(xi,yi+1),d=wrap(xi+1,yi+1);
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  };
  const fbm=(x,y,period,seed)=>noise(x,y,period,seed)*.56+noise(x*2,y*2,period*2,seed+7)*.28+noise(x*4,y*4,period*4,seed+13)*.16;
  const clamp01=v=>v<0?0:v>1?1:v;
  const layers={
    steel:(u,v)=>{
      const brush=fbm(u*2.5,v*26,16,11),cloud=fbm(u*3.5,v*3.5,8,23),streak=noise(u*5,v*90,32,31);
      const vein=Math.pow(1-Math.abs(fbm(u*5,v*5,16,41)*2-1),6),pit=Math.pow(noise(u*38,v*38,38,53),5);
      return {h:.5+(brush-.5)*.14+(cloud-.5)*.17+(streak-.5)*.06-pit*.22-vein*.07,r:.82+(cloud-.5)*.36+vein*.16-pit*.20+(streak-.5)*.08,a:.56+.24*cloud+.20*vein-pit*.22};
    },
    edge:(u,v)=>{
      const streak=noise(u*3,v*110,32,71),cloud=fbm(u*4,v*4,8,73),nick=Math.pow(noise(u*30,v*30,30,79),7);
      return {h:.5+(streak-.5)*.14+(cloud-.5)*.05-nick*.26,r:.88+(cloud-.5)*.22-nick*.32+(streak-.5)*.08,a:.78+.14*streak-nick*.3};
    },
    panel:(u,v)=>{
      const grain=noise(u*70,v*70,64,107)*.6+noise(u*31,v*31,32,109)*.4,cloud=fbm(u*5,v*5,8,113);
      return {h:.5+(grain-.5)*.24+(cloud-.5)*.09,r:.88+(grain-.5)*.18+(cloud-.5)*.16,a:.6+.22*cloud+.14*grain};
    },
    wood:(u,v)=>{
      const warp=fbm(u*3,v*3,8,83)*4.2,ring=Math.sin(u*46+warp)*.5+.5,grain=fbm(u*26,v*6,16,89),pore=Math.pow(noise(u*70,v*14,70,97),4);
      return {h:.5+(ring-.5)*.24+(grain-.5)*.14-pore*.20,r:.86+(pore-.5)*.22+(grain-.5)*.14,a:.74+.14*ring-pore*.12};
    },
    brass:(u,v)=>{
      const tarn=fbm(u*5,v*5,10,101),speck=Math.pow(noise(u*42,v*42,42,103),4);
      return {h:.5+(tarn-.5)*.10-speck*.16,r:.82+(tarn-.5)*.34+speck*.14,a:.66+.22*tarn-speck*.2};
    },
  };
  const maps={};
  for(const [name,fn] of Object.entries(layers)){
    const data=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const s=fn(x/size,y/size),i=(y*size+x)*4;
      data[i]=Math.round(clamp01(s.h)*255);data[i+1]=Math.round(clamp01(s.r)*255);data[i+2]=Math.round(clamp01(s.a)*255);data[i+3]=255;
    }
    const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
    texture.anisotropy=4;texture.colorSpace=T.NoColorSpace;
    texture.repeat.set(name==='edge'?4:name==='wood'?2.2:3,name==='edge'?4:name==='wood'?2.2:3);
    texture.needsUpdate=true;maps[name]=texture;
  }
  return (steelFinishCache.maps=maps);
}

function addSteelDetail(parent,material,geometry,position,rotation,name){
  if(!parent||!material||parent.getObjectByName(name))return;
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.position.set(...position);if(rotation)mesh.rotation.set(...rotation);
  mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.explodeWithParent=true;
  parent.add(mesh);
}

function detailOssuarySteel(model){
  const parts=model?.userData?.sculptRuntime?.parts,materials=model?.userData?.sculptRuntime?.materials;
  if(!parts||!materials)return;
  const {receiver,spine,barrel,cylinder}=parts;
  if(receiver)for(const side of [-1,1]){
    const s=side<0?'l':'r';
    addSteelDetail(receiver,materials.edge,new T.BoxGeometry(.008,.014,.125),[side*.171,.058,.14],null,`craft-receiver-rib-upper-${s}`);
    addSteelDetail(receiver,materials.steel,new T.BoxGeometry(.007,.010,.118),[side*.169,-.094,.14],null,`craft-receiver-rib-lower-${s}`);
    addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.011,.011,.012,10),[side*.174,-.07,.098],[0,0,Math.PI/2],`craft-receiver-screw-rear-${s}`);
    addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.011,.011,.012,10),[side*.174,-.07,.182],[0,0,Math.PI/2],`craft-receiver-screw-front-${s}`);
    addSteelDetail(receiver,materials.brass,new T.CylinderGeometry(.014,.014,.014,12),[side*.174,.036,.198],[0,0,Math.PI/2],`craft-receiver-latch-${s}`);
  }
  // A raised border catches the sky around the recessed lock plate. The
  // fasteners share the existing steel, oxide and brass sibling batches.
  if(receiver){
    const strip=(a,b,w,z,mat,name)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1];
      addSteelDetail(receiver,mat,new T.BoxGeometry(Math.hypot(dx,dy)+.001,w,.003),
        [(a[0]+b[0])*.5,(a[1]+b[1])*.5,z],[0,0,Math.atan2(dy,dx)],name);
    };
    const rim=[[-.102,-.113],[.102,-.113],[.116,-.043],[.106,.065],[.048,.105],[-.048,.105],[-.106,.065],[-.116,-.043]];
    rim.forEach((p,i)=>strip(p,rim[(i+1)%rim.length],.004,.303,materials.steel,'lock-border-'+i));
    const disc=(r,h,x,y,z,mat,id)=>addSteelDetail(receiver,mat,new T.CylinderGeometry(r,r*1.06,h,16),[x,y,z],[Math.PI/2,0,0],id);
    for(const [i,[x,y]] of [[-.075,.049],[.075,.049],[0,-.083]].entries()){
      disc(.020,.004,x,y,.304,materials.black,'lock-seat-'+i);
      disc(.015,.006,x,y,.307,materials.edge,'lock-head-'+i);
      addSteelDetail(receiver,materials.black,new T.BoxGeometry(.024,.004,.002),[x,y,.3105],[0,0,[.41,-.86,1.12][i]],'lock-slot-'+i);
    }
    for(const side of [-1,1]){
      const x=.065*side;
      disc(.012,.006,x,-.072,.306,materials.brass,'frame-pin-'+side);
      disc(.005,.002,x,-.072,.309,materials.panel,'pin-centre-'+side);
      strip([side*.036,.04],[side*.036,.102],.005,.304,materials.edge,'recess-lip-'+side);
    }
    // Machined thumb pad inside the hammer relief, below the sight picture.
    for(let i=0;i<4;i++)strip([-.024,.054+i*.013],[.024,.054+i*.013],.006,.309,materials.steel,'pad-ridge-'+i);
    disc(.041,.006,0,-.013,.305,materials.black,'pivot-shadow');
    disc(.035,.007,0,-.013,.309,materials.steel,'pivot-plate');
    disc(.025,.005,0,-.013,.313,materials.brass,'pivot-bushing');
    disc(.016,.004,0,-.013,.316,materials.panel,'pivot-core');
    strip([-.012,-.019],[.012,-.007],.004,.319,materials.black,'pivot-slot');
  }
  if(spine)for(const side of [-1,1]){
    addSteelDetail(spine,materials.edge,new T.CylinderGeometry(.008,.008,.004,12),[side*.04,.209,.233],[Math.PI/2,0,0],'notch-dot-'+side);
  }
  if(spine)for(let i=0;i<5;i++){
    addSteelDetail(spine,materials.edge,new T.BoxGeometry(.074,.006,.013),[0,.188,-.30+i*.046],null,`craft-spine-serrations-${i}`);
  }
  if(barrel)for(let i=0;i<3;i++){
    addSteelDetail(barrel,materials.edge,new T.TorusGeometry(.022,.005,6,14),[0,-.11,-.43-i*.17],null,`craft-ejector-collar-${i}`);
  }
  if(cylinder){
    addSteelDetail(cylinder,materials.edge,new T.TorusGeometry(.204,.006,8,36),[0,0,-.048],null,'craft-cylinder-front-band');
    addSteelDetail(cylinder,materials.brass,new T.TorusGeometry(.203,.005,8,36),[0,0,-.33],null,'craft-cylinder-rear-band');
  }
}

function detailCarrionSteel(model){
  const parts=model?.userData?.rifle?.parts,materials=model?.userData?.rifle?.materials;
  if(!parts||!materials)return;
  const receiver=parts.receiver,shroud=parts['barrel-shroud'],muzzle=parts['muzzle-brake'],brace=parts['rear-brace'],handguard=parts['stamped-handguard'];
  const blade=parts.trigger?.getObjectByName('trigger-blade');
  if(blade){
    const spine=new T.QuadraticBezierCurve3(new T.Vector3(0,-.082,.087),new T.Vector3(0,-.151,.124),new T.Vector3(0,-.204,.086));
    blade.geometry.dispose();
    blade.geometry=new T.TubeGeometry(spine,12,.013,10,false);
    blade.position.set(0,0,0);
    blade.rotation.set(0,0,0);
  }
  const sights=parts['iron-sights'];
  if(sights){
    const enamel=new T.MeshStandardMaterial({color:0xffc459,emissive:0x633408,roughness:.56});
    addSteelDetail(sights,enamel,new T.BoxGeometry(.012,.014,.004),[0,.255,-.794],null,'carrion-post-inlay');
    // Fit the bevel around the elliptical opening, leaving the post and
    // original line of aim untouched. Ribs break up the broad rear plate.
    const collar=new T.TorusGeometry(.031,.0026,6,36);
    collar.scale(1,1.07,1);
    addSteelDetail(sights,materials.steel,collar,[0,.286,.268],null,'carrion-aperture-collar');
    for(const side of [-1,1]){
      for(let j=0;j<8;j++){
        const w=.017-Math.max(0,j-5)*.003;
        addSteelDetail(sights,materials.panel,new T.BoxGeometry(w,.003,.0026),
          [side*(.038+w*.5),.256+j*.007,.2686],null,'carrion-rib-'+side+'-'+j);
      }
      const x=.048*side;
      addSteelDetail(sights,materials.steel,new T.CylinderGeometry(.009,.010,.005,16),
        [x,.244,.270],[Math.PI/2,0,0],'carrion-adjuster-'+side);
      addSteelDetail(sights,materials.panel,new T.BoxGeometry(.014,.0026,.002),
        [x,.244,.273],[0,0,side*.64],'carrion-index-'+side);
    }
    for(let j=-4;j<=4;j++){
      const height=j===0?.010:j%2===0?.007:.004;
      addSteelDetail(sights,j===0?enamel:materials.steel,new T.BoxGeometry(.0025,height,.0018),
        [j*.010,.233-height*.5,.2819],null,'carrion-scale-'+j);
    }
  }
  if(receiver){
    for(const side of [-1,1]){
      const s=side<0?'l':'r';
      addSteelDetail(receiver,materials.edge,new T.BoxGeometry(.007,.014,.30),[side*.188,.006,-.015],null,`craft-receiver-rib-upper-${s}`);
      addSteelDetail(receiver,materials.steel,new T.BoxGeometry(.006,.010,.22),[side*.187,-.068,-.015],null,`craft-receiver-rib-lower-${s}`);
      addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.011,.011,.013,10),[side*.191,-.045,-.175],[0,0,Math.PI/2],`craft-receiver-screw-rear-${s}`);
      addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.011,.011,.013,10),[side*.191,-.045,.14],[0,0,Math.PI/2],`craft-receiver-screw-front-${s}`);
      addSteelDetail(receiver,materials.brass,new T.CylinderGeometry(.013,.013,.014,12),[side*.191,.002,.208],[0,0,Math.PI/2],`craft-receiver-pin-${s}`);
    }
    addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.009,.009,.27,10),[0,.204,-.284],[0,0,Math.PI/2],'craft-cover-hinge-rear');
    addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.009,.009,.27,10),[0,.204,.246],[0,0,Math.PI/2],'craft-cover-hinge-front');
    for(let i=0;i<3;i++)addSteelDetail(receiver,materials.steel,new T.BoxGeometry(.217,.011,.014),[0,.214,-.198+i*.065],null,`craft-cover-press-rib-${i}`);
    const shell=receiver.getObjectByName('receiver-stamped-face');
    if(shell)shell.material=materials.steel;
    for(const side of [-1,1]){
      addSteelDetail(receiver,materials.black,new T.BoxGeometry(.016,.014,.31),[side*.116,.202,-.026],null,'craft-guide-seat-'+side);
      addSteelDetail(receiver,materials.panel,new T.BoxGeometry(.019,.024,.136),[side*.179,.087,-.126],null,'craft-side-recess-'+side);
      addSteelDetail(receiver,materials.edge,new T.CylinderGeometry(.011,.011,.01,12),[side*.088,.06,.315],[Math.PI/2,0,0],'craft-face-pin-'+side);
    }
  }
  if(shroud){
    addSteelDetail(shroud,materials.edge,new T.TorusGeometry(.078,.007,8,20),[0,.04,-.762],null,'craft-barrel-collar-rear');
    addSteelDetail(shroud,materials.edge,new T.TorusGeometry(.076,.007,8,20),[0,.04,-.808],null,'craft-barrel-collar-front');
    addSteelDetail(shroud,materials.steel,new T.TorusGeometry(.031,.007,8,16),[0,.132,-.782],null,'craft-gas-tube-collar');
  }
  if(muzzle){
    addSteelDetail(muzzle,materials.edge,new T.TorusGeometry(.085,.007,8,20),[0,.04,-1.075],null,'craft-brake-crown-ring');
    addSteelDetail(muzzle,materials.steel,new T.TorusGeometry(.094,.006,8,20),[0,.04,-.952],null,'craft-brake-mid-ring');
  }
  if(brace){
    for(const x of [-.07,.07]){
      const s=x<0?'l':'r';
      addSteelDetail(brace,materials.brass,new T.SphereGeometry(.012,8,6),[x,-.09,.596],[0,0,0],`craft-butt-screw-low-${s}`);
      addSteelDetail(brace,materials.brass,new T.SphereGeometry(.012,8,6),[x,.03,.596],[0,0,0],`craft-butt-screw-high-${s}`);
    }
  }
  if(handguard)for(const side of [-1,1]){
    const s=side<0?'l':'r';
    addSteelDetail(handguard,materials.edge,new T.CylinderGeometry(.011,.011,.010,10),[side*.153,-.046,-.698],[0,0,Math.PI/2],`craft-handguard-pin-front-${s}`);
    addSteelDetail(handguard,materials.edge,new T.CylinderGeometry(.011,.011,.010,10),[side*.153,-.046,-.336],[0,0,Math.PI/2],`craft-handguard-pin-rear-${s}`);
  }
}

export function finishExpeditionSteel(models){
  const maps=createSteelFinishMaps();
  for(const [index,family]of [[0,'ossuary'],[4,'rifle']]){
    const materials=models[index]?.userData?.[family]?.materials;
    if(!materials)continue;
    for(const [role,spec]of Object.entries(STEEL_FINISH_ROLES)){
      const m=materials[role];if(!m)continue;
      const texture=spec.map?maps[spec.map]:null;
      m.map=null;m.normalMap=null;m.vertexColors=false;
      m.color.setHex(spec.color);m.roughness=spec.roughness;m.metalness=spec.metalness;
      m.roughnessMap=texture;m.bumpMap=texture;m.bumpScale=spec.bump??.016;
      m.needsUpdate=true;
    }
  }
  detailOssuarySteel(models[0]);
  detailCarrionSteel(models[4]);
}
