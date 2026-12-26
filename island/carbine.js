import * as T from '../vendor/three.module.js';
import {batchFieldWeapon} from './field-weapon-batches.js';
import {walnutStock,carveStock} from './walnut-stock.js';
import {rolledBox} from './prop-finish.js';
import {gaitLift,shoulderSwing} from './first-person-motion.js';
import {weaponResponse,weaponDraw,reloadWeight} from './weapon-response.js';
import {createLookSway} from './look-sway.js';
import {consoleMaterial} from './retro-materials.js';
import {paintWeaponHero,paintViewmodelWeathering,bakeWeaponVertexMeta} from './detail-materials.js';
import {createMuzzleFlare} from './muzzle-flare.js';

// A small authored viewmodel: the wooden furniture has a continuous profile,
// the action has a separate moving bolt, and the support hand owns the magazine.
export function makeRifle(camera){
  const root=new T.Group(),gun=new T.Group();root.add(gun);camera.add(root);
  const material=(color)=>new T.MeshLambertMaterial({color,flatShading:false});
  const m={steel:material(0x4e5c55),edge:material(0x778379),wood:material(0x8e5d36),end:material(0x423e30),skin:material(0xc59a72),glove:material(0x57604a),cloth:material(0x7a8060),seam:material(0x464f3c)};
  // Preserve the small enamel map. The stock uses continuous filtered UVs.
  m.wood.map=walnutStock();
  {
    const c=document.createElement('canvas');c.width=c.height=32;
    const ctx=c.getContext('2d');ctx.fillStyle='#b6bcb9';ctx.fillRect(0,0,32,32);
    for(let i=0;i<18;i++){ctx.strokeStyle='rgba(244,243,221,.12)';ctx.beginPath();const y=(i*13)%32;ctx.moveTo(0,y);ctx.lineTo(16,y+Math.sin(i)*2);ctx.lineTo(32,y+Math.cos(i)*2);ctx.stroke();}
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;m.steel.map=map;consoleMaterial(m.steel,{textureSize:32});
  }
  // The oilskin's stitched panels and rescue chevrons follow the sleeve UVs.
  const oilskin=document.createElement('canvas');
  oilskin.width=oilskin.height=256;
  const cloth=oilskin.getContext('2d');
  cloth.fillStyle='#b4b9b5';cloth.fillRect(0,0,256,256);
  for(let x=0;x<256;x+=64){
    cloth.fillStyle='#6a7774';cloth.fillRect(x,0,6,256);
    cloth.fillStyle='#ece0ba';
    for(let y=0;y<256;y+=7)cloth.fillRect(x+1,y,2,4);
    cloth.fillStyle='#697a79';cloth.fillRect(x+10,120,50,51);
    for(const y of [129,142]){
      cloth.beginPath();cloth.moveTo(x+16,y+10);cloth.lineTo(x+35,y);cloth.lineTo(x+54,y+10);
      cloth.lineWidth=6;cloth.strokeStyle='#fff1c2';cloth.stroke();
    }
  }
  for(let i=0;i<256;i++){
    cloth.fillStyle='rgba(24,36,43,.14)';
    cloth.fillRect(i*19%256,i*i*13%251,1+i%8,1);
  }
  // Broken salt lines gather just inside the stitched panel. The weave
  // and chalking live on the sleeve map, so they travel with the wrist.
  for(let row=0;row<256;row++){
    cloth.fillStyle=row%2?'rgba(39,45,46,.08)':'rgba(240,228,199,.058)';
    cloth.fillRect(0,row,256,1);
    for(let col=0;col<256;col+=64){
      const grain=(row*13+col*7)%29;
      cloth.fillStyle='rgba(37,44,39,.28)';
      cloth.fillRect(col+6,row,2+grain*.18,1);
      if(grain>12){
        cloth.fillStyle='rgba(221,210,177,.21)';
        cloth.fillRect(col+9+grain*.1,row,grain*.25,1);
      }
    }
  }
  m.cloth.map=new T.CanvasTexture(oilskin);m.cloth.map.colorSpace=T.SRGBColorSpace;
  consoleMaterial(m.cloth,{textureSize:256});
  m.cloth.map.magFilter=T.LinearFilter;
  m.cloth.map.anisotropy=4;
  m.wood.color.setHex(0x9f917e);m.cloth.color.setHex(0x77939c);m.glove.color.setHex(0x60503a);
  // Worn blue enamel with pale salt scratches, painted into the shared map.
  const enamel=m.steel.map.image.getContext('2d');
  for(let i=0;i<44;i++){
    const x=i*17%32,y=i*11%31;
    enamel.fillStyle=i%3?'rgba(255,237,194,.23)':'rgba(32,44,53,.38)';
    enamel.fillRect(x,y,1+i%4,.65);
  }
  m.steel.color.setHex(0x39484b);m.edge.color.setHex(0x929c96);
  m.steel.map.needsUpdate=true;
  m.glove.userData.surfaceRole='authored-glove';
  // Gouraud cloth shading keeps the low-sided silhouette without turning
  // the long forearm into a single hard planar blade.
  for(const k of ["wood","steel","glove","edge","seam"])m[k].flatShading=false;
  m.cloth.flatShading=false;m.cloth.needsUpdate=true;
  paintWeaponHero(m.steel,'steel');paintWeaponHero(m.edge,'edge');paintWeaponHero(m.wood,'wood');
  paintWeaponHero(m.end,'panel');paintWeaponHero(m.cloth,'cloth');paintWeaponHero(m.glove,'glove');paintWeaponHero(m.seam,'panel');
  for(const key of ['steel','edge','wood','end','skin','glove','cloth','seam'])paintViewmodelWeathering(m[key]);
  function mesh(parent,geo,mat,x=0,y=0,z=0){if(mat==='wood')carveStock(geo);const o=new T.Mesh(geo,m[mat]);o.position.set(x,y,z);parent.add(o);return o;}
  function box(parent,x,y,z,w,h,d,mat){return mesh(parent,rolledBox(w,h,d),mat,x,y,z);}
  function profile(parent,points,width,mat){
    const shape=new T.Shape();points.forEach(([z,y],i)=>i?shape.lineTo(z,y):shape.moveTo(z,y));shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.006,bevelThickness:.005});
    // Shape's X is barrel length; extrusion is weapon width.
    geo.rotateY(-Math.PI/2);geo.translate(width/2,0,0);return mesh(parent,geo,mat);
  }
  function rod(parent,a,b,r,mat,r2=r){const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);const o=mesh(parent,new T.CylinderGeometry(r2,r,delta.length(),18),mat);o.position.copy(start.add(end).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;}
  // Stock, slender wrist, fore-end and buttplate are distinct carved surfaces.
  function loft(parent,rings,mat){const positions=[],uv=[],corners=[];
    for(let quadrant=0;quadrant<4;quadrant++){
      const x=quadrant===0||quadrant===3?1:-1,y=quadrant<2?1:-1;
      for(let j=0;j<=5;j++){
        const theta=(quadrant+j/5)*Math.PI/2;
        corners.push([.61*x+.39*Math.cos(theta),.70*y+.30*Math.sin(theta)]);
      }
    }
    const point=(r,j)=>{const [z,y,w,h]=rings[r],[x,v]=corners[j%corners.length];return [x*w/2,y+v*h/2,z];};
    // Share the long faces across the curved cheek. Duplicate only the
    // end caps so the sawn end never softens the silhouette of the comb.
    const faces=[],n=corners.length;
    function addRing(r){
      const first=positions.length/3;
      for(let j=0;j<n;j++){
        const p=point(r,j);positions.push(...p);uv.push(p[2]*3,p[1]*9);
      }
      return first;
    }
    for(let r=0;r<rings.length;r++){
      const base=addRing(r);
      if(!r)continue;
      for(let j=0;j<n;j++){
        const a=base+j,b=base+(j+1)%n;
        faces.push(a-n,a,b-n,b-n,a,b);
      }
    }
    for(const r of [0,rings.length-1]){
      const o=addRing(r);
      for(let j=1;j<n-1;j++)r===0?faces.push(o,o+j,o+j+1):faces.push(o,o+j+1,o+j);
    }
    const g=new T.BufferGeometry();g.setIndex(faces);
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    return mesh(parent,g,mat);
  }
  loft(gun,[[.385,-.055,.087,.155],[.34,-.045,.086,.145],[.245,-.024,.075,.118],[.18,-.035,.051,.073],[.105,-.036,.045,.068],[.07,-.025,.058,.065]],'wood');
  loft(gun,[[.395,-.055,.090,.159],[.382,-.055,.090,.159]],'end');
  profile(gun,[[.12,-.012],[-.42,-.005],[-.45,.025],[-.43,.06],[-.20,.065],[-.13,.04],[.09,.037]],.072,'wood');
  profile(gun,[[.065,.03],[-.25,.03],[-.27,.065],[-.24,.075],[.025,.075],[.07,.06]],.060,'steel');
  rod(gun,[0,.075,.025],[0,.075,-.25],.027,'steel');
  rod(gun,[0,.069,-.25],[0,.069,-.77],.017,'steel',.014);
  rod(gun,[0,.069,-.77],[0,.069,-.782],.018,'edge');
  rod(gun,[0,.069,-.783],[0,.069,-.785],.009,'end');
  for(const z of [-.38,-.26]){box(gun,0,.025,z,.088,.07,.018,'steel');box(gun,.046,.025,z,.009,.026,.014,'edge');}
  // Separate the magazine well and receiver cover with inset lines and worn
  // hardware. Both details remain readable below the turning action.
  box(gun,0,-.006,-.073,.064,.023,.122,'end');
  box(gun,0,-.014,-.073,.070,.009,.127,'steel');
  for(const side of [-1,1]){
    for(const z of [.041,-.202]){
      rod(gun,[side*.031,.050,z],[side*.041,.050,z],.0072,'steel');
      const slot=box(gun,side*.0415,.050,z,.0015,.002,.009,'end');
      slot.rotation.x=(z>0?.55:-.72)*side;
    }
    for(let i=0;i<5;i++){
      const inlet=box(gun,side*.037,.028,-.325+i*.026,.003,.005,.017,'end');
      inlet.rotation.x=-.16;
    }
  }
  // Recessed ejection port with an independent charging handle.
  box(gun,.038,.075,-.075,.004,.035,.11,'end');
  const bolt=new T.Group();gun.add(bolt);box(bolt,.041,.078,-.07,.011,.025,.075,'edge');// A rolled collar catches the edge light as the handle travels.
  rod(bolt,[.045,.073,-.04],[.061,.070,-.04],.011,'steel',.008);
  rod(bolt,[.061,.070,-.04],[.084,.055,-.04],.008,'steel',.006);
  rod(bolt,[.074,.061,-.04],[.078,.058,-.04],.009,'edge',.009);
  const knob=mesh(bolt,new T.SphereGeometry(.014,20,12),'steel',.089,.052,-.04);
  knob.scale.set(1.25,1,.98);knob.rotation.z=-.52;
  rod(bolt,[.100,.045,-.04],[.103,.043,-.04],.007,'end',.006);
  for(const [z,w,y] of [[.16,.026,-.035],[-.32,.04,.01]])rod(gun,[-w,y,z],[w,y,z],.005,'edge');
  // A U-shaped guard leaves air around the trigger and the index finger.
  rod(gun,[-.018,-.025,.07],[-.018,-.073,.052],.006,'steel');rod(gun,[-.018,-.073,.052],[-.018,-.073,-.015],.006,'steel');rod(gun,[-.018,-.073,-.015],[-.018,-.025,-.035],.006,'steel');rod(gun,[0,-.026,.027],[0,-.055,.018],.004,'edge');
  const magazine=new T.Group();gun.add(magazine);
  profile(magazine,[[-.025,-.015],[-.12,-.015],[-.13,-.12],[-.115,-.14],[-.028,-.13]],.047,'steel');
  const baseplate=box(magazine,0,-.128,-.075,.055,.009,.092,'end');baseplate.rotation.x=-.10;
  for(const x of [-.026,.026])for(const z of [-.095,-.055])box(magazine,x,-.075,z,.003,.085,.007,'edge');
  // Aperture and front blade share the barrel axis.
  // Radiused ears cast a narrow shadow on the scalloped sight bed. Keep
  // the existing witness paint and centre line in both camera poses.
  const sight=new T.Shape();
  sight.moveTo(-.024,.100);sight.lineTo(-.022,.125);
  sight.quadraticCurveTo(-.021,.133,-.014,.129);sight.lineTo(-.014,.116);
  sight.bezierCurveTo(-.014,.106,.014,.106,.014,.116);
  sight.lineTo(.014,.129);sight.quadraticCurveTo(.021,.133,.022,.125);
  sight.lineTo(.024,.100);sight.closePath();
  mesh(gun,new T.ExtrudeGeometry(sight,{depth:.015,bevelEnabled:true,bevelSize:.001,bevelThickness:.001,bevelSegments:2,curveSegments:6}),'steel',0,0,.008);
  rod(gun,[-.028,.104,.015],[.028,.104,.015],.004,'steel');
  for(const side of [-1,1]){
    rod(gun,[.024*side,.104,.015],[.029*side,.104,.015],.007,'edge',.006);
    rod(gun,[.029*side,.104,.015],[.030*side,.104,.015],.0035,'steel');
  }
  box(gun,0,.111,-.68,.009,.055,.013,'edge');
  for(const x of [-.018,.018]){
    rod(gun,[x*.77,.073,-.68],[x,.108,-.68],.004,'steel');
    rod(gun,[x,.108,-.68],[x*1.42,.124,-.68],.004,'steel',.0024);
  }
  m.trim=material(0xc0bca3);
  // The player sees the rear of the action at arm's length. Carry the
  // rounded shroud back to the stock, leaving the sight channel open.
  // All faces join the existing rigid batches before the first draw.
  function inlay(x,y,z,w,h,d,mat){
    return mesh(gun,new T.BoxGeometry(w,h,d),mat,x,y,z);
  }
  rod(gun,[0,.074,.023],[0,.074,.048],.024,'steel',.023);
  rod(gun,[0,.074,.048],[0,.074,.052],.023,'edge',.0215);
  rod(gun,[0,.074,.052],[0,.074,.058],.0215,'steel',.020);
  rod(gun,[0,.074,.058],[0,.074,.060],.012,'end');
  rod(gun,[0,.074,.060],[0,.074,.062],.0085,'edge');
  inlay(0,.074,.0624,.013,.0024,.0015,'steel').rotation.z=.46;
  for(const side of [-1,1]){
    // Sight witness marks and a slim seating rail above each cheek.
    inlay(side*.018,.121,.0245,.0033,.005,.0016,'trim');
    inlay(side*.024,.069,.033,.006,.005,.052,'edge');
    for(let j=0;j<4;j++)inlay(side*.025,.072,.012+.011*j,.004,.002,.004,'steel');
    rod(gun,[side*.025,.047,.069],[side*.025,.047,.074],.004,'edge');
    inlay(side*.025,.047,.0746,.005,.0014,.0015,'end').rotation.z=-.56*side;
  }
  inlay(0,.111,-.6728,.0035,.046,.002,'trim');
  // A dark ferrule and paired shoulders break the flat silhouette of
  // the long barrel. Keep the original muzzle and bore transforms.
  for(const z of [-.301,-.454,-.661]){
    rod(gun,[0,.069,z],[0,.069,z-.014],.0195,'steel');
    rod(gun,[0,.069,z],[0,.069,z+.003],.0195,'edge',.018);
  }
  // Leather sling and rivets break up the hard mechanical silhouette.
  const curve=new T.CatmullRomCurve3([new T.Vector3(-.047,-.02,.27),new T.Vector3(-.068,-.15,.03),new T.Vector3(-.049,-.09,-.25),new T.Vector3(-.045,-.005,-.38)]);
  mesh(gun,new T.TubeGeometry(curve,12,.007,4,false),'end');
  function hand(parent,side){
    const g=new T.Group();parent.add(g);
    const palm=mesh(g,new T.SphereGeometry(1,20,14),'glove');palm.scale.set(.032,.038,.043);
    box(g,0,.028,.003,.049,.010,.057,'seam');
    // Four separate bent fingers wrap under the furniture, with exposed tips.
    for(let i=0;i<4;i++){
      if(side===1&&i===0)continue; // The trigger index has its own contact pose.
      const z=(i-1.5)*.018,a=[side*.023,-.003,z],b=[side*.035,-.028,z],c=[side*.012,-.043,z];
      rod(g,a,b,.0095,'glove',.0085);rod(g,b,c,.0085,'glove',.0075);
      mesh(g,new T.IcosahedronGeometry(.0095,2),'glove',...b);
    }
    rod(g,[-side*.025,.02,.015],[-side*.041,.003,-.014],.012,'glove',.009);
    rod(g,[-side*.041,.003,-.014],[-side*.020,-.01,-.030],.009,'glove',.007);
    return g;
  }
  const trigger=hand(gun,1);trigger.position.set(.028,-.06,.10);trigger.rotation.set(-.45,0,.27);
  rod(gun,[.05,-.05,.095],[.059,-.034,.060],.009,'glove',.008);
  rod(gun,[.059,-.034,.060],[.025,-.043,.030],.008,'glove',.007);
  rod(gun,[.025,-.043,.030],[.007,-.048,.024],.007,'glove',.006);
  const support=hand(gun,-1);support.position.set(-.037,-.012,-.29);support.rotation.z=-1.1;
  // Sleeves connect wrists to elbows, rather than floating rectangular cuffs.
  function arm(){const g=new T.Group();gun.add(g);const rings=[[-.89,.074],[-.73,.079],[-.62,.068],[-.56,.071],[-.5,.059],[-.39,.066],[-.23,.063],[-.16,.059],[-.12,.056],[-.095,.062],[-.061,.055],[-.032,.057],[.016,.054],[.046,.059],[.077,.054],[.12,.052],[.17,.052],[.198,.051],[.223,.054],[.255,.047],[.29,.049],[.334,.044],[.358,.047],[.39,.041],[.44,.044],[.5,.037]].map(([y,r])=>new T.Vector2(r,y));const sleeve=mesh(g,new T.LatheGeometry(rings,28),'cloth');sleeve.scale.z=.90;
    const cuff=mesh(g,new T.LatheGeometry([new T.Vector2(.039,-.019),new T.Vector2(.042,-.012),new T.Vector2(.039,.006),new T.Vector2(.034,.013)],24),'seam');const wrist=mesh(g,new T.CapsuleGeometry(.027,.012,5,18),'glove');gun.add(wrist);return {g,sleeve,cuff,wrist};}
  const right=arm(),left=arm();
  // Tarred canvas, a reflective rescue stripe and a gathered wrist.
  // Attach to the sleeve so folds stretch with each authored hand pose.
  m.tape=material(0x9a4d30);
  for(const {sleeve} of [left,right]){
    const band=(y,width,radius,kind)=>{
      const profile=[[-.5,-.003],[-.36,0],[.32,-.001],[.5,-.004]];
      const g=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(radius+r,y+h*width)),28);
      mesh(sleeve,g,kind);
    };
    band(.15,.117,.061,'seam');
    band(.15,.072,.062,'tape');
    band(.15,.022,.063,'trim');
    band(.32,.051,.052,'seam');
    const {position:p,uv}=sleeve.geometry.attributes;
    // LatheGeometry advances V per ring. Map by sleeve length instead,
    // so extra fold rings cannot stretch the seams or stack the insignia.
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),a=Math.atan2(p.getX(i),p.getZ(i));
      uv.setY(i,(y+.62)/1.12);
      // Bias-cut folds cinch at the bands and ease towards the elbow.
      const ridge=Math.sin(3*a+19*y)+.57*Math.cos(5*a-9*y);
      const loose=1.-T.MathUtils.smoothstep(y,.34,.48);
      const fold=loose*(.012*ridge+.009*Math.sin(2*a+34*y));
      const across=1+loose*(.041*Math.sin(6*a+17*y)+.031*Math.cos(3*a-38*y));
      p.setXYZ(i,p.getX(i)*across,y+fold,p.getZ(i)*across);
    }
    sleeve.geometry.computeVertexNormals();
  }
  // Wrap the painted prop in worn canvas. The layered edging follows
  // the loft instead of intersecting the silhouette at an angle.
  loft(gun,[[.296,-.035,.086,.137],[.25,-.025,.081,.127],[.238,-.025,.079,.121]],'seam');
  loft(gun,[[.282,-.032,.088,.136],[.274,-.031,.087,.135]],'tape');
  loft(gun,[[.263,-.028,.084,.132],[.258,-.027,.083,.131]],'trim');
  // Raised piping and inset stitching along the wrapped canvas.
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const z=.244+.007*i;
      const stitch=inlay(side*(.034+(z-.244)*.05),.031-(z-.244)*.09,z,.002,.003,.004,'trim');
      stitch.rotation.z=side*-.42;
    }
  }
  // A brass rescue-service compass on the painted rear face.
  const seal=document.createElement('canvas');seal.width=seal.height=128;
  const ink=seal.getContext('2d');
  ink.translate(64,64);
  for(const [r,c] of [[64,'#281e17'],[60,'#967349'],[56,'#e4c98c'],[52,'#132329'],[42,'#415351'],[40,'#21363c']]){
    ink.fillStyle=c;ink.beginPath();ink.arc(0,0,r,0,Math.PI*2);ink.fill();
  }
  for(let i=0;i<48;i++){
    ink.fillStyle=i%6?'#b6ac86':'#eee8cc';
    ink.fillRect(-.94,-50,1.88,i%6?4:9);ink.rotate(Math.PI/24);
  }
  for(let i=0;i<8;i++){
    ink.fillStyle=i===0?'#ef703a':'#d5c59d';
    ink.beginPath();ink.moveTo(-10,0);ink.lineTo(0,i%2?-25:-41);ink.lineTo(10,0);ink.fill();
    ink.rotate(Math.PI/4);
  }
  ink.fillStyle='#6d4a29';ink.beginPath();ink.arc(0,0,9,0,Math.PI*2);ink.fill();
  ink.fillStyle='#ebcf8c';ink.beginPath();ink.arc(0,-2,5,0,Math.PI*2);ink.fill();
  // A soft reflection across the shallow compass glass.
  const glint=ink.createLinearGradient(-32,-48,24,48);
  glint.addColorStop(0,'rgba(216,238,245,.49)');
  glint.addColorStop(.48,'rgba(172,206,229,.13)');
  glint.addColorStop(.51,'rgba(123,148,174,.025)');
  glint.addColorStop(1,'rgba(8,14,20,.28)');
  ink.fillStyle=glint;ink.beginPath();ink.arc(0,0,51,0,Math.PI*2);ink.fill();
  const decal=new T.CanvasTexture(seal);decal.colorSpace=T.SRGBColorSpace;
  m.badge=new T.MeshLambertMaterial({map:decal,alphaTest:.5});
  mesh(gun,new T.PlaneGeometry(.033,.033),'badge',0,.016,.1266);
  // Recess the compass in a metal bezel riveted through the wrist.
  rod(gun,[0,.016,.122],[0,.016,.126],.018,'edge');
  for(const side of [-1,1]){
    rod(gun,[side*.026,.016,.121],[side*.026,.016,.127],.0039,'steel');
    inlay(side*.026,.016,.1274,.005,.0013,.0012,'edge').rotation.z=.42;
  }
  // Hand-painted enamel tally on the visible face of the game prop.
  for(let i=0;i<3;i++){
    const mark=box(gun,-.036,.049,-.12+i*.014,.003,.018,.005,'trim');
    mark.rotation.x=-.25;
  }
  const armStart=new T.Vector3(),armEnd=new T.Vector3(),armDelta=new T.Vector3(),wristStart=new T.Vector3(),palmSeat=new T.Vector3(),armUp=new T.Vector3(0,1,0);
  function setArm(arm,elbow,hand){hand.updateMatrix();palmSeat.set(0,-.012,.030).applyMatrix4(hand.matrix);armEnd.set(0,-.014,.058).applyMatrix4(hand.matrix);armStart.fromArray(elbow);armDelta.copy(armEnd).sub(armStart);const length=armDelta.length();arm.g.position.copy(armStart).add(armEnd).multiplyScalar(.5);arm.g.quaternion.setFromUnitVectors(armUp,armDelta.normalize());arm.sleeve.scale.y=length-.025;arm.cuff.position.y=length/2-.017;wristStart.copy(armEnd).addScaledVector(armDelta,-.018);arm.wrist.position.copy(wristStart).add(palmSeat).multiplyScalar(.5);armDelta.copy(palmSeat).sub(wristStart);arm.wrist.quaternion.setFromUnitVectors(armUp,armDelta.clone().normalize());arm.wrist.scale.set(1,Math.max(.65,armDelta.length()/.066),.9);}
  setArm(right,[.25,-.32,.36],trigger);
  const flash=new T.Object3D();flash.position.set(0,.069,-.786);gun.add(flash);
  const muzzleFlare=createMuzzleFlare(flash,.096);
  const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  let wasVisible=false,equipAge=1,shotAge=9,lastShot=0;const firePose={},drawPose={};const sway=createLookSway({response:9,xGain:-.3/60,yGain:-.3/60,maxRate:4.8});
  const ejectionSocket=new T.Object3D();ejectionSocket.position.set(.055,.065,-.01);gun.add(ejectionSocket);
  const api={root,gun,flash,magazine,support,trigger,bolt,ejectionSocket,get shotAge(){return shotAge;},poseOverride:null,
    update(time,moving,aim,recoil,reloadPhase,visible,dt=1/60,motion=true,stride=null,shotSequence=null){
      const p=api.poseOverride??reloadPhase,reloading=p>=0,tilt=reloading?reloadWeight(p):0;
      root.visible=visible;root.scale.setScalar(.94);if(!visible){wasVisible=false;shotAge=9;lastShot=shotSequence;sway.reset();return;}
      if(shotSequence!==null){if(!wasVisible)lastShot=shotSequence;if(shotSequence!==lastShot)shotAge=0;else shotAge+=dt;lastShot=shotSequence;}
      if(visible&&!wasVisible)equipAge=0;wasVisible=visible;equipAge=Math.min(1,equipAge+dt);weaponDraw('carbine',equipAge,motion,drawPose);
      const {x:swayX,y:swayY}=sway.update(camera.rotation.y,camera.rotation.x,dt,motion);
      const weight=stride?.weight??(moving?1:0),phase=stride?.phase??time*10.5;
      const breath=Math.sin(time*1.7)+.23*Math.sin(time*3.4-.6);
      const bob=motion?(gaitLift(phase)*.0075*weight+breath*.0018*(1-weight))*(1-.82*aim):0;
      const roll=motion?shoulderSwing(phase)*weight*(1-aim)*(1-tilt):0;
      weaponResponse('carbine',shotAge,aim,motion,firePose);const kick=shotSequence===null?T.MathUtils.smoothstep(recoil,0,1):firePose.kick;
      root.position.set(T.MathUtils.lerp(.20,0,aim),T.MathUtils.lerp(-.25,-.127,aim)+bob+tilt*.14,-.62+(shotSequence===null?kick*.065:firePose.z)-tilt*.045);
      root.rotation.set(kick*.062-tilt*.12,tilt*.12,-tilt*.30+firePose.roll);
      root.position.x+=swayX*(1-aim*.8)+drawPose.x;root.position.y+=swayY*(1-aim*.8)+drawPose.y;root.position.z+=drawPose.z;root.rotation.x+=drawPose.pitch;root.rotation.z+=swayX*.6+drawPose.roll+roll*.009;root.position.x+=roll*.006;
      // Release, withdraw, insert, charge. The hand and magazine share the
      // withdraw/insert displacement; return to the fore-end is a separate arc.
      const reach=reloading?smooth(0,.18,p):0;
      const drop=reloading?(smooth(.20,.39,p)-smooth(.48,.69,p))*.22:0;
      magazine.position.set(0,-drop,0);magazine.rotation.x=drop*.45;
      support.position.set(T.MathUtils.lerp(-.037,-.036,reach),T.MathUtils.lerp(-.012,-.09,reach)-drop,T.MathUtils.lerp(-.29,-.065,reach));
      support.rotation.z=T.MathUtils.lerp(-1.1,-.6,reach);
      const charge=reloading?(smooth(.79,.82,p)-smooth(.84,.87,p))*.055:0;
      if(reloading&&p>=.70){
        const contact=new T.Vector3(.112,.053,-.04+charge);
        if(p<.78){const t=smooth(.70,.78,p);support.position.lerp(contact,t);support.position.y+=Math.sin(t*Math.PI)*.13;support.rotation.z=T.MathUtils.lerp(-.6,.35,t);}
        else if(p<=.88){support.position.copy(contact);support.rotation.z=.35;}
        else{const t=smooth(.88,1,p);support.position.copy(contact).lerp(new T.Vector3(-.037,-.012,-.29),t);support.position.y+=Math.sin(t*Math.PI)*.13;support.rotation.z=T.MathUtils.lerp(.35,-1.1,t);}
      }
      setArm(left,[-.27,-.27,.21],support);
      bolt.position.z=reloading?charge:(shotSequence===null?recoil:firePose.pulse)*.04;
      const flareAge=shotSequence===null?(recoil>.78?0:1):shotAge;
      flash.visible=flareAge<.23;muzzleFlare.update(flareAge,shotSequence??0);
    }
  };
  // Bake cavity and edge values in the original pieces. Merge only rigid
  // siblings, keeping both hands, their wrists and moving props independent.
  bakeWeaponVertexMeta(gun);
  const exclude=new Set([left.wrist,right.wrist,flash]);
  for(const part of [gun,trigger,support,magazine,bolt])batchFieldWeapon(part,{directOnly:true,exclude});
  api.update(0,false,0,0,-1,true);return api;
}
