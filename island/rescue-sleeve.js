import * as T from '../vendor/three.module.js';

const TAU=Math.PI*2;
const soft=(x,w)=>Math.exp(-x*x/(w*w));

// Cloth is cut on the bias. The two underarm seams meet on the inside
// of the wrist, away from the rain flap and the face of the cuff.
export function oilskinShell(side){
  const profile=[[-.89,.078],[-.61,.082],[-.46,.076],[-.33,.072],[-.22,.067],
    [-.14,.064],[-.04,.063],[.02,.061],[.082,.058],[.125,.055],[.18,.054],
    [.215,.055],[.275,.051],[.325,.046],[.37,.046],[.422,.048],[.455,.044],[.5,.036]];
  const rows=[-.89,-.72,-.57,-.49,-.43,-.39,-.36];
  for(let i=0;i<=56;i++)rows.push(-.34+.84*i/56);
  const points=rows.map(y=>{
    let i=1;
    while(i<profile.length-1&&y>profile[i][0])i++;
    const [a,x]=profile[i-1],[b,z]=profile[i];
    return new T.Vector2(T.MathUtils.lerp(x,z,(y-a)/(b-a)),y);
  });
  const sectors=40;
  const shell=new T.LatheGeometry(points,sectors,-Math.PI);
  const {position:p,uv}=shell.attributes;
  const dyed=new T.BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),a=TAU*(u-.5),y=p.getY(i);
    const waist=soft(y-.149,.062),cuff=soft(y-.322,.042);
    const free=(1-.94*waist)*(1-.94*cuff)*(1-T.MathUtils.smoothstep(y,.417,.495));
    // Alternating valleys under compression and long helical pull lines.
    const twist=side*a+3.5*y;
    const pull=.54*Math.sin(5*twist+.6)+.29*Math.cos(8*twist-7*y);
    const wind=y+.026*Math.sin(2*twist+.7)+.012*Math.cos(4*a-y*12);
    const fold=Math.sin(46*wind+1.2*Math.sin(twist*2-y*9));
    const dart=Math.sin(63*y-3*twist+.64*Math.sin(6*a));
    const pinch=soft(fold+.78,.24)*(.5+.5*Math.cos(3*twist+9*y));
    const fullness=1+free*(.085*pull+.054*fold+.032*dart-.087*pinch);
    const flat=.98-.11*soft(y-.08,.32);
    const rise=free*(.007*Math.sin(3*a+11*y)+.003*Math.cos(6*twist-13*y));
    const occlusion=1-free*(.32*pinch+.18*Math.max(0,-fold)+.11*Math.max(0,-dart));
    const shadow=occlusion*(1-.42*waist-.48*cuff);
    const rim=.092*Math.max(0,fold)*free;
    dyed.setXYZ(i,shadow+rim,shadow+rim,shadow+rim*.9);
    p.setXYZ(i,p.getX(i)*fullness,y+rise,p.getZ(i)*fullness*flat);
    uv.setY(i,(y+.89)/1.39);
  }
  shell.setAttribute('color',dyed);
  shell.computeVertexNormals();
  // Position and normals must both meet at the UV seam.
  const normal=shell.attributes.normal,mean=new T.Vector3(),mate=new T.Vector3();
  for(let j=0;j<rows.length;j++){
    const k=j+rows.length*sectors;
    mean.fromBufferAttribute(normal,j).add(mate.fromBufferAttribute(normal,k)).normalize();
    normal.setXYZ(j,mean.x,mean.y,mean.z);normal.setXYZ(k,mean.x,mean.y,mean.z);
  }
  return shell;
}

export function oilskinMap(){
  const cloth=document.createElement('canvas');
  cloth.width=512;cloth.height=1024;
  const ctx=cloth.getContext('2d'),image=ctx.createImageData(512,1024);
  let seed=92817;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Tear-resistant diagonal twill. The rough nap is lighter on the two
  // folds beside the rain flap. Worn dye collects along their inner edges.
  for(let y=0;y<1024;y++)for(let x=0;x<512;x++){
    const i=(y*512+x)*4,d=Math.abs(x-245),flap=d<55;
    const w=.93+.13*random()+.04*Math.sin(x*.81+y*1.47)+.056*Math.sin(y*3.05)
      +.045*Math.sin(x*.45+y*.09)+.033*Math.sin(.144*x-.013*y);
    const seam=1-.56*soft(d-56,3)+.17*soft(d-51,2)-.17*soft(d-60,7);
    const fade=.88+.11*Math.sin(.035*x+.007*y)+.04*Math.sin(.029*y+.1*x);
    const v=w*seam*fade;
    image.data[i]=(flap?96:128)*v;
    image.data[i+1]=(flap?119:151)*v;
    image.data[i+2]=(flap?121:154)*v;
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  for(const x of [71,181,197,293,308,428]){
    for(let y=0;y<1024;y+=9){
      const shift=.9*Math.sin(y*.025)+random();
      ctx.fillStyle='#1b2b2dcf';ctx.fillRect(x+shift-1,y,3,7);
      ctx.fillStyle=random()>.07?'#c7bea0c9':'#575743bf';ctx.fillRect(x+shift,y+1,1.6,5);
    }
  }
  // One embroidered rescue insignia, stitched through the left panel.
  ctx.save();ctx.translate(244,417);ctx.scale(1,.69);
  ctx.beginPath();ctx.moveTo(-41,-58);ctx.lineTo(41,-58);ctx.lineTo(39,13);
  ctx.quadraticCurveTo(38,38,0,60);ctx.quadraticCurveTo(-38,38,-39,13);ctx.closePath();
  ctx.fillStyle='#1d3338';ctx.fill();ctx.lineWidth=5;ctx.strokeStyle='#302e29';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle='#c4ad77';ctx.setLineDash([3,2]);ctx.stroke();ctx.setLineDash([]);
  for(const y of [-15,9]){
    ctx.beginPath();ctx.moveTo(-30,y+13);ctx.lineTo(0,y-8);ctx.lineTo(30,y+13);
    ctx.strokeStyle='#dbc99d';ctx.lineWidth=9;ctx.stroke();
  }
  ctx.fillStyle='#b75c36';ctx.fillRect(-22,-43,44,7);
  ctx.restore();
  for(let i=0;i<15200;i++){
    ctx.fillStyle=i%3?'rgba(25,28,22,.15)':'rgba(231,228,206,.24)';
    ctx.fillRect(random()*512,random()*1024,random()*3+.4,random()*1.4);
  }
  const map=new T.CanvasTexture(cloth);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
