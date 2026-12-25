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
