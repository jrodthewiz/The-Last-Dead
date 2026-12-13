// The ferry queue ended here. A torn canopy, damp paper and a fallen case
// connect the ticket trail with the last sailing posted beside the shutter.
import * as T from '../vendor/three.module.js';

// World-space case centers shared by the batched props and their contact decals.
export const boardingCases=[
  [602.88,-10.36,-.29],[603.82,-10.62,.66],[605.24,-10.04,-.16],
  [606.15,-9.55,.23],[607.93,-10.52,-.54],[608.65,-10.89,.07],
  [610.64,-9.72,.47],[611.56,-10.03,.82],
];

export function caseShell(){
  const g=new T.BoxGeometry(1,1,1,8,8,8);
  const p=g.attributes.position,n=g.attributes.normal;
  const core=new T.Vector3(),normal=new T.Vector3();
  for(let i=0;i<p.count;i++){
    normal.fromBufferAttribute(p,i);
    core.copy(normal).clampScalar(-.405,.405);
    normal.sub(core).normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
    core.addScaledVector(normal,.095);
    p.setXYZ(i,core.x,core.y,core.z);
  }
  return g;
}

export function ferryQueue(parent,district=false){
  const root=new T.Group();
  parent.add(root);
  if(district){
    // Register the back seam to the shopfront opposite the evacuation bus.
    root.position.set(599-199.22,14.16,-14.79568-48.08);
    let seed=42;
    const tickets=ferryTickets(()=>((seed=seed*16807%2147483647)/2147483647));
    const pose=new T.Object3D();
    for(let i=0;i<tickets.count;i++){
      const u=i/tickets.count;
      pose.position.set(204.55-u*8+Math.sin(17*i)*.66,.005+.002*(i%4),51.1+Math.sqrt(u)*3.55+Math.cos(i*7)*.42);
      pose.rotation.y=i*2.4;
      pose.scale.setScalar(.84+.16*Math.cos(i));
      pose.updateMatrix();
      tickets.setMatrixAt(i,pose.matrix);
    }
    tickets.receiveShadow=true;
    root.add(tickets);
  }
  const iron=new T.MeshStandardMaterial({color:0x403c36,metalness:.48,roughness:.46});
  const leather=new T.MeshStandardMaterial({color:0x632e1b,roughness:.61});
  const trim=new T.MeshStandardMaterial({color:0x937142,metalness:.36,roughness:.39});
  const cube=new T.BoxGeometry();
  function box(group,material,x,y,z,w,h,d){
    const part=new T.Mesh(cube,material);
    part.position.set(x,y,z);part.scale.set(w,h,d);
    part.castShadow=part.receiveShadow=true;
    group.add(part);
    return part;
  }

  if(district){
    // Weathered enamel timetable on the pier-side masonry bay.
    const board=document.createElement('canvas');
    board.width=384;board.height=512;
    const paint=board.getContext('2d');
    paint.fillStyle='#d6c59f';paint.fillRect(0,0,384,512);
    paint.fillStyle='#7b3125';paint.fillRect(13,16,358,95);
    paint.textAlign='center';paint.fillStyle='#ffe9bc';paint.font='bold 55px Georgia';
    paint.fillText('LAST BOAT',192,82,325);
    paint.fillStyle='#302f29';paint.font='bold 121px Georgia';paint.fillText('04:10',192,256,345);
    paint.font='bold 44px Georgia';paint.fillText('FERRY PIER',192,339);
    paint.fillRect(45,405,251,24);paint.beginPath();paint.moveTo(272,363);
    paint.lineTo(345,417);paint.lineTo(272,473);paint.fill();
    for(let i=0;i<1700;i++){
      paint.fillStyle=i%2?'#502d1825':'#ffe6b03d';
      paint.fillRect(i*83%384,i*97%512,1+i%5,1+i%9);
    }
    const enamel=new T.CanvasTexture(board);enamel.colorSpace=T.SRGBColorSpace;
    const x=204.49;
    box(root,iron,x,1.42,48.42,1.11,1.46,.14);
    const face=new T.Mesh(new T.PlaneGeometry(1.02,1.36),new T.MeshBasicMaterial({map:enamel}));
    face.position.set(x,1.42,48.5);root.add(face);
    const bulb=new T.MeshBasicMaterial({color:0xffe2ab});
    box(root,iron,x,2.28,48.59,1.18,.12,.48);
    box(root,bulb,x,2.204,48.72,.93,.046,.16);
    // Warm falloff under the fixture, with a soft pool on the wet paving.
    const wash=document.createElement('canvas');wash.width=wash.height=128;
    const p=wash.getContext('2d'),gradient=p.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,'#fff');gradient.addColorStop(.48,'#ffffff66');gradient.addColorStop(1,'#ffffff00');
    p.fillStyle=gradient;p.fillRect(0,0,128,128);
    const mask=new T.CanvasTexture(wash),quad=new T.PlaneGeometry();
    function pool(px,py,pz,w,h,opacity,wall=false,dark=false){
      const m=new T.MeshBasicMaterial({map:mask,transparent:true,opacity,depthWrite:false,
        color:dark?0x090a10:0xffc078,blending:dark?T.NormalBlending:T.AdditiveBlending});
      const patch=new T.Mesh(quad,m);
      patch.position.set(px,py,pz);patch.scale.set(w,h,1);
      if(!wall)patch.rotation.x=-Math.PI/2;
      root.add(patch);
    }
    pool(x,2.18,48.82,2.5,2.2,.37,true);
    pool(x,.004,49.03,3.1,3.9,.25);
    pool(199.22,.004,48.65,4.2,4.7,.29);
    pool(204.55,.005,50.83,1.65,1.18,.82,false,true);
    for(const [cx,cz] of boardingCases)pool(cx-root.position.x,.004,cz-root.position.z,1.28,.95,.78,false,true);
    pool(199.22,2.42,48.43,8.2,1.45,.52,true,true);
  }

  // One crushed suitcase at the curb, with its lining spilling onto the road.
  const caseGroup=new T.Group();
  caseGroup.position.set(district?204.55:211.7,district?.003:.05,50.83);
  caseGroup.rotation.y=.46;
  root.add(caseGroup);
  box(caseGroup,leather,0,.09,0,.84,.18,.51);
  box(caseGroup,trim,0,.179,0,.85,.014,.52);
  box(caseGroup,iron,0,.195,0,.79,.021,.46);
  const lid=new T.Group();
  lid.position.set(0,.19,-.237);
  lid.rotation.x=-.43;
  caseGroup.add(lid);
  box(lid,leather,0,.232,0,.84,.48,.068);
  box(lid,trim,0,.231,.034,.793,.433,.012);
  box(lid,new T.MeshStandardMaterial({color:0x8e6551,roughness:.86}),0,.231,.045,.76,.41,.014);
  for(const side of [-1,1]){
    box(caseGroup,trim,side*.266,.141,.26,.06,.065,.012);
    box(caseGroup,iron,side*.104,.105,.28,.025,.032,.061);
    box(lid,leather,side*.256,.228,.059,.035,.422,.018);
  }
  box(caseGroup,iron,0,.105,.313,.223,.034,.025);
  const cloth=new T.PlaneGeometry(.39,.75,16,26);
  const xyz=cloth.attributes.position;
  for(let i=0;i<xyz.count;i++){
    const x=xyz.getX(i),s=.375-xyz.getY(i);
    xyz.setXYZ(i,x+.1*s,.246-.218*T.MathUtils.smoothstep(s,.34,.48)+.018*Math.cos(x*43+s*5),s-.095);
  }
  cloth.computeVertexNormals();
  const lining=new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xb49676,side:T.DoubleSide,roughness:.83}));
  caseGroup.add(lining);

  // Fixed brackets, sagging fabric and a loose edge that curls in the wind.
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=176;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#394840';ctx.fillRect(0,0,1024,176);
  ctx.fillStyle='#ebd6ac';
  ctx.fillRect(0,7,1024,5);ctx.fillRect(0,157,1024,5);
  ctx.textAlign='center';ctx.font='bold 93px Georgia';ctx.fillText(district?'LAST FERRY   •   04:10':'BELL   •   PHARMACY',512,117,965);
  for(let i=1;i<2700;i++){
    ctx.fillStyle=i%3?'#170d092b':'#dbcea322';
    ctx.fillRect(i*89%1024,i*113%176,1+i%11,1+(i%13===0?i%68:1));
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const fabric=new T.PlaneGeometry(8.35,1.16,48,9);
  const clothPoints=fabric.attributes.position;
  const rest=clothPoints.array.slice();
  if(district){
    // Put the lettering on the vertical valance, readable from the street.
    for(let i=0;i<clothPoints.count;i++){
      const s=(.58-rest[3*i+1])/1.16;
      fabric.attributes.uv.setY(i,Math.min(1,(1-s)*4.5));
    }
  }
  const awning=new T.Mesh(fabric,new T.MeshStandardMaterial({map,emissive:district?0x776446:0,emissiveMap:district?map:null,roughness:.81,side:T.DoubleSide}));
  awning.position.set(199.22,3.04,48.08);
  awning.frustumCulled=false;
  root.add(awning);
  for(const x of [195.08,199.2,203.35]){
    box(root,iron,x,2.89,48.74,.046,.052,1.54).rotation.x=.24;
  }
  box(root,iron,199.22,2.714,49.46,8.4,.045,.054);
  function update(t,player){
    if(district&&player)root.visible=Math.hypot(player.x-604,player.z+11)<100;
    if(!root.visible)return;
    for(let i=0;i<clothPoints.count;i++){
      const x=rest[i*3],s=(.58-rest[i*3+1])/1.16;
      const edge=T.MathUtils.smoothstep(s,.72,1);
      const gust=Math.sin(t*2.5+x*1.9)+.48*Math.cos(t*4.3-x*3.3);
      const sag=Math.abs(Math.sin(x*.755));
      clothPoints.setXYZ(i,x, .11-.53*s-.16*sag*s-(district?.43:.23)*edge+.052*edge*gust,
        Math.min(1.435,s*1.89)+edge*(.085*gust+.035*Math.sin(13*x)));
    }
    clothPoints.needsUpdate=true;
    fabric.computeVertexNormals();
  }
  // Small pools of warm light reveal the room behind the broken entrance.
  if(!district){
    const lamp=new T.PointLight(0xffbc73,44,7.4);
    lamp.position.set(200.4,1.89,45.1);
    root.add(lamp);
    for(const x of [197.6,199.7]){
      box(root,iron,x,1.32,43.35,2.01,2.4,.14);
      for(const y of [.5,.96,1.42,1.88,2.34])box(root,trim,x,y,43.56,2.01,.045,.43);
    }
  }
  return {
    set(p){root.visible=!!p.finalist;update(0)},
    update,
  };
}

export function ferryTickets(random){
  const paper=document.createElement('canvas');
  paper.width=256;paper.height=128;
  const ctx=paper.getContext('2d');
  ctx.fillStyle='#d7ccb0';ctx.fillRect(0,0,256,128);
  ctx.fillStyle='#833828';ctx.fillRect(0,8,256,19);
  ctx.fillRect(190,0,2,128);
  ctx.fillStyle='#262727';ctx.font='bold 26px Arial';ctx.fillText('PIER  02',15,60);
  ctx.fillText('04:10',14,98);
  for(let i=0;i<18;i++)ctx.fillRect(201+i*2.7,34,random()*3,64);
  const ticket=new T.CanvasTexture(paper);
  ticket.colorSpace=T.SRGBColorSpace;
  const paperGeo=new T.PlaneGeometry(.235,.135,4,2);
  const pts=paperGeo.attributes.position;
  for(let i=0;i<pts.count;i++)pts.setZ(i,Math.pow(pts.getX(i)+.03,2)*.7);
  paperGeo.rotateX(-Math.PI/2);
  const litter=new T.InstancedMesh(paperGeo,new T.MeshStandardMaterial({
    map:ticket,roughness:.57,side:T.DoubleSide,color:0xbfb7ac}),42);
  return litter;
}
