import * as T from './vendor/three.module.js';

function falloff(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [stop,alpha] of [[0,1],[.045,.78],[.13,.47],[.33,.19],[.6,.055],[1,0]])
    gradient.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

export function streetLights(root){
  const glow=falloff();
  const iron=new T.MeshStandardMaterial({color:0x45413a,metalness:.55,roughness:.5});
  const enamel=new T.MeshStandardMaterial({color:0x32443f,roughness:.65});
  const diffuser=new T.MeshBasicMaterial({color:0xffcf91,toneMapped:false});
  const colored=[];
  const lampCore=new T.MeshBasicMaterial();
  const cube=new T.BoxGeometry();
  function add(geometry,material,position,scale=[1,1,1]){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    root.add(mesh);
    return mesh;
  }
  function box(m,p,s){return add(cube,m,p,s)}
  function flare(position,size,alpha,materialColor=null){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,color:materialColor||0xffffff,
      opacity:alpha,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));
    sprite.position.set(...position);
    sprite.scale.set(...size,1);
    root.add(sprite);
    if(!materialColor)colored.push(sprite.material);
    return sprite;
  }
  function lamp(position,power,distance){
    const light=new T.PointLight(0xffffff,power,distance,2);
    light.position.set(...position);
    root.add(light);
    colored.push(light);
  }
  // Reuse the existing utility poles and the pharmacy's enamel cross.
  for(const [x,z] of [[207.4,49.6],[185,50]]){
    box(iron,[x,4.64,z+.91],[.085,.085,1.94]);
    box(iron,[x,4.3,z+.67],[.055,.055,1.53]).rotation.x=-.45;
    box(iron,[x,4.5,z+1.83],[.075,.32,.075]);
    add(new T.CylinderGeometry(.105,.35,.16,20),enamel,[x,4.3,z+1.83]);
    add(new T.SphereGeometry(1,16,10),lampCore,[x,4.21,z+1.83],[.23,.11,.23]);
    flare([x,4.17,z+1.83],[4.2,4.2],.83);
    flare([x,4.17,z+1.83],[3.4,.2],.57);
    lamp([x,4.04,z+1.83],105,12);
  }
  box(lampCore,[207.2,4.64,48.31],[.155,.55,.04]);
  box(lampCore,[207.2,4.64,48.31],[.55,.155,.04]);
  flare([207.25,4.64,48.44],[2.2,2.2],.55);
  // A crooked light beneath the remaining section of canopy.
  box(iron,[200.3,3,48.63],[2.45,.1,.18]);
  box(diffuser,[200.3,2.95,48.66],[2.25,.067,.12]);
  flare([200.3,2.92,48.8],[4.5,1.45],.52,0xffd6a5);
  const shopLight=new T.PointLight(0xffcd91,29,7);
  shopLight.position.set(200.3,2.73,49.25);
  root.add(shopLight);
  // One surviving headlight gives the near side of the street a cool edge.
  add(new T.SphereGeometry(1,12,8),diffuser,[209.19,.62,60.6],[.038,.052,.125]);
  flare([209.3,.62,60.6],[1.85,1.85],.55,0xffe7bd);
  flare([209.32,.62,60.6],[3.15,.09],.68,0xffe7bd);
  const headlight=new T.SpotLight(0xffe1b2,42,14,.48,.68,2);
  headlight.position.set(209.27,.63,60.6);
  headlight.target.position.set(216,.17,58.9);
  root.add(headlight,headlight.target);

  // The pharmacy side wall is at x=208. Keep the street and alley open.
  const shutter=new T.MeshStandardMaterial({color:0x4a5855,roughness:.72,metalness:.21});
  const rust=new T.MeshStandardMaterial({color:0x71422a,roughness:.69});
  box(iron,[208.045,1.43,44.16],[.085,2.7,3.02]);
  const slats=new T.InstancedMesh(cube,shutter,20);
  const slat=new T.Object3D();
  for(let i=0;i<20;i++){
    slat.position.set(208.107,.24+i*.126,44.16);
    slat.scale.set(.065,.119,2.88);
    slat.rotation.z=.17;
    slat.updateMatrix();
    slats.setMatrixAt(i,slat.matrix);
  }
  root.add(slats);
  for(const z of [42.67,45.65])box(iron,[208.16,1.37,z],[.22,2.68,.12]);
  box(enamel,[208.17,2.77,44.16],[.42,.27,3.21]);
  box(iron,[208.24,.15,44.16],[.38,.12,3.14]);
  box(rust,[208.14,1.78,47.66],[.14,3.42,.13]);
  for(const y of [.53,1.89,3.28])box(iron,[208.15,y,47.66],[.19,.06,.24]);
  box(iron,[208.2,2.61,46.61],[.45,.09,1.15]);
  box(diffuser,[208.3,2.55,46.61],[.15,.069,.72]);
  const alleyLamp=new T.PointLight(0xffc590,13,5.5);
  alleyLamp.position.set(208.68,2.35,46.61);
  root.add(alleyLamp);
  flare([208.44,2.54,46.61],[1.18,.63],.49,0xffdfad);
  box(ferryNotice(),[208.055,1.74,46.64],[.084,1.29,1.37]);
  // A timber brace kicked loose from the half-shut service hatch.
  box(rust,[208.26,1.14,44.14],[.105,.16,3.14]).rotation.x=.33;
  box(rust,[208.31,1.12,44.27],[.096,.11,3.08]).rotation.x=-.46;
  const alleyFloor=new T.MeshStandardMaterial({color:0x393a36,roughness:.62});
  box(alleyFloor,[210,.031,42],[4.06,.09,12.35]);
  box(iron,[210,1.49,39.5],[4,3,.1]);
  box(iron,[210,2.64,40.27],[4,.11,1.71]);
  return p=>{
    for(const source of colored)source.color.set(p.lamp);
    lampCore.color.set(p.lamp).multiplyScalar(5.5);
  };
}

function ferryNotice(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=480;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#272b29';ctx.fillRect(0,0,512,480);
  ctx.fillStyle='#d3bf91';ctx.fillRect(12,12,488,456);
  ctx.fillStyle='#782315';ctx.fillRect(23,25,466,104);
  ctx.textAlign='center';
  ctx.font='bold 66px Arial';ctx.fillStyle='#e0cd9e';ctx.fillText('LAST BOAT',256,104);
  ctx.font='900 132px Arial';ctx.fillStyle='#232d2c';ctx.fillText('04:10',256,268);
  ctx.font='bold 60px Arial';ctx.fillText('FERRY PIER',256,346);
  ctx.fillRect(115,391,300,26);
  ctx.beginPath();ctx.moveTo(68,404);ctx.lineTo(168,363);ctx.lineTo(168,445);ctx.fill();
  for(let i=1;i<800;i++){
    ctx.fillStyle=i%2?'#35221c4b':'#ddcc9c33';
    ctx.fillRect(i*47%512,i*137%480,i%29,1+i%4);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.84});
}
