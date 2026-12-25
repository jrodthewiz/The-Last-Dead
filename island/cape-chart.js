import {CITY_GROUND,LANDMARKS,ROADS,terrainHeight,random} from './data.js';

// North is -Z. A 2 m survey grid covers Westlight, the crossing and
// the first streets of Saint Orin. The chart is printed just once.
const W=1024,H=512;
export const chartPoint=(x,z)=>[(x+1280)/2,(z+512)/2];
export function surveyCape(){
 const heights=new Float32Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)heights[j*W+i]=terrainHeight(i*2-1280,j*2-512);
 return heights;
}

export function printCapeChart(T){
 const canvas=document.createElement('canvas');
 canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d'),ink=ctx.createImageData(W,H),h=surveyCape(),rnd=random(7709);
 // Derive coast, ten-metre contours and relief from the same triangles
 // as the player's feet. Yellowed margins and fold wear belong to paper.
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i,v=h[k],left=i?h[k-1]:v,up=j?h[k-W]:v;
  const margin=Math.min(i,j,W-1-i,H-1-j);
  const land=v>=0,level=Math.floor(v/10);
  const stroke=level!==Math.floor(left/10)||level!==Math.floor(up/10);
  const contour=land!==(left>=0)||land!==(up>=0)?88:stroke?50:0;
  const sea=Math.min(1,-v/6),shade=Math.min(22,Math.max(-22,(v-left+v-up)*14));
  const fold=Math.min(Math.abs((i+128)%256-128),Math.abs(j-256));
  const faded=margin<21,wear=(rnd()-.5)*20-Math.max(0,15-margin)*2+(fold<1?19:fold<4?-8:0);
  const tone=wear+(faded?0:shade-contour),o=k*4;
  ink.data[o]=(faded?221:land?213-v*.35:175-54*sea)+tone;
  ink.data[o+1]=(faded?205:land?199-v*.31:194-35*sea)+tone;
  ink.data[o+2]=(faded?160:land?148-v*.24:171-19*sea)+tone;
  ink.data[o+3]=255;
 }
 ctx.putImageData(ink,0,0);
 const line=(points,colour,width)=>{
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
 };
 const black='#343830',red='#853e2d';
 for(let x=40;x<W-21;x+=50)line([[x,21],[x,H-21]],'#463e3140',1);
 for(let y=56;y<H-21;y+=50)line([[21,y],[W-21,y]],'#463e3140',1);
 const {originX,originZ,spacing,blocksX,blocksZ}=CITY_GROUND;
 const east=Math.min(originX+blocksX*spacing,724),south=originZ+blocksZ*spacing;
 for(let x=originX;x<=east;x+=spacing)line([chartPoint(x,originZ),chartPoint(x,south)],'#715939b0',2);
 for(let z=originZ;z<=south;z+=spacing)line([chartPoint(originX,z),chartPoint(east,z)],'#715939b0',2);
 for(const road of ROADS){
  const route=road.points.map(([x,z])=>chartPoint(x,z));
  line(route,'#61503a',3);line(route,'#e2d5a9',1.5);
 }
 line([chartPoint(70,0),chartPoint(370,0)],black,5);
 line([chartPoint(70,0),chartPoint(370,0)],'#d6c388',2);
 ctx.strokeStyle=black;
 for(const inset of [16,21]){
  ctx.lineWidth=inset===16?2:1;ctx.strokeRect(inset,inset,W-2*inset,H-2*inset);
 }
 for(const point of LANDMARKS){
  const [x,y]=chartPoint(point.x,point.z);
  if(x<30||x>W-120||y<30||y>H-35)continue;
  ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle=black;ctx.fill();
  ctx.font='bold 12px Georgia, serif';
  if(point.id==='bridge'){
   ctx.save();ctx.translate(x+18,y+156);ctx.rotate(-Math.PI/2);
   ctx.fillText(point.short,0,0);ctx.restore();
  }else ctx.fillText(point.short,x+8,y-6);
  if(point.id==='lighthouse'||point.id==='ridge'){
   ctx.beginPath();ctx.ellipse(x,y,19,13,-.37,0,Math.PI*2);
   ctx.strokeStyle=red;ctx.lineWidth=2.8;ctx.stroke();
   line([[x-10,y+14],[x+26,y+5]],red,1.8);
  }
 }
 ctx.fillStyle=black;ctx.font='bold 23px Georgia, serif';ctx.fillText('WESTLIGHT CAPE',43,57);
 ctx.font='12px Georgia, serif';ctx.fillText('BLACKWATER    /    COASTAL SURVEY',44,75);
 line([[44,85],[271,85]],black,1.5);
 for(let i=0;i<5;i++){
  ctx.fillStyle=i%2?black:'#dbcd9f';ctx.fillRect(46+i*25,H-54,25,6);
 }
 ctx.fillStyle=black;ctx.fillText('0',44,H-34);ctx.fillText('250 m',155,H-34);
 ctx.save();ctx.translate(84,372);
 for(let i=0;i<16;i++){
  ctx.rotate(Math.PI/8);
  const radius=i%4===3?42:i%2?29:22;
  line([[0,0],[0,-radius],[4,-7],[0,0]],black,1.3);
 }
 ctx.restore();ctx.fillText('N',79,323);
 return paperMaterial(T,canvas);
}

// Ink only on the top face of each packet. The printed sheets share the
// same texture, including the manual ruling, date boxes and stamp.
export function manifestMaterial(T){
 const canvas=document.createElement('canvas');
 canvas.width=384;canvas.height=512;
 const c=canvas.getContext('2d'),ink='#393b35',rnd=random(613);
 c.fillStyle='#eee4c8';c.fillRect(0,0,384,512);
 c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(21,26,342,460);
 c.fillStyle=ink;c.textAlign='center';c.font='bold 23px Georgia,serif';
 c.fillText('MARINER’S REST',192,64);
 c.font='bold 14px sans-serif';c.fillText('EVACUATION  •  TRANSIT LIST',192,89);
 c.fillRect(22,103,340,2);c.font='11px monospace';
 for(const [x,title] of [[47,'ID'],[151,'HOUSEHOLD'],[273,'PARTY'],[334,'OUT']])c.fillText(title,x,123);
 for(const x of [69,239,306])c.fillRect(x,105,1,335);
 c.lineWidth=1.3;
 for(let i=0;i<=13;i++){
  const y=133+i*23;c.fillRect(22,y,340,1);
  if(i===13)break;
  c.strokeStyle=ink;c.strokeRect(329,y+5,12,12);
  if(i>=8)continue;
  c.fillStyle='#48464b';c.fillText(String(142+i),46,y+15);
  c.fillText(String(1+Math.floor(rnd()*4)),273,y+15);
  c.strokeStyle='#313445';c.beginPath();
  for(let j=0,n=17+rnd()*24;j<n;j++)c.lineTo(85+j*3+rnd()*4,y+12+(rnd()-.5)*13);
  c.stroke();
  if(i<6){c.beginPath();c.moveTo(329,y+9);c.lineTo(335,y+16);c.lineTo(346,y+2);c.stroke();}
 }
 c.fillStyle=ink;c.font='italic 13px Georgia,serif';c.fillText('Blackwater  /  Coastal District',146,461);
 c.save();c.translate(293,390);c.rotate(-.21);c.strokeStyle='#9b382bd9';c.lineWidth=3;
 c.strokeRect(-54,-19,108,38);c.font='bold 20px sans-serif';c.fillStyle='#9b382bd9';c.fillText('FILED',0,7);c.restore();
 for(let i=0;i<4600;i++){
  c.fillStyle=rnd()>.5?'#55291721':'#ffffff33';c.fillRect(rnd()*384,rnd()*512,rnd()*2,1.5);
 }
 return paperMaterial(T,canvas);
}

function paperMaterial(T,canvas){
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 // Match the surrounding cottage's warm bounce and paper AO without
 // compiling the whole architecture shader again for one printed face.
 const material=new T.MeshStandardMaterial({map:texture,roughness:.88,metalness:0});
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
   '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=vec3(2.34,2.15,1.89);');
 };
 return material;
}
