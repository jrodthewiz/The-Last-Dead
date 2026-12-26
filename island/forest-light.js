import * as T from '../vendor/three.module.js';

// Project the tree list once, in metres. The red channel measures loss
// of diffuse sky beneath the crown, green the softer, offset sun penumbra.
// Their footprints must remain fixed as the shadow camera follows the player.
export const canopyUV='(vec2(xz)+vec2(1280.,896.))/vec2(2560.,1792.)';
export function forestTransmission(trees){
 const w=2048,h=1434,data=new Uint8Array(w*h*2);
 function stamp(x,z,r,channel,opacity){
  const u=(x+1280)*w/2560-.5,v=(z+896)*h/1792-.5;
  const rx=r*w/2560,ry=r*h/1792;
  const l=Math.max(0,Math.floor(u-rx)),b=Math.max(0,Math.floor(v-ry));
  const t=Math.min(h-1,Math.ceil(v+ry)),right=Math.min(w-1,Math.ceil(u+rx));
  for(let j=b;j<=t;j++)for(let i=l;i<=right;i++){
   const d=((u-i)/rx)**2+((v-j)/ry)**2;
   if(d>=1)continue;
   const pixel=(j*w+i)*2+channel;
   data[pixel]+=Math.round((255-data[pixel])*(1-d)**2*opacity);
  }
 }
 for(const {x,z,scale=1,kind,urban} of trees){
  if(urban)continue;
  const radius=scale*(kind==='pine'?5.7:6.6);
  stamp(x,z,radius,0,.95);
  // The storm key points to (-115,135,72). Project the lower branches
  // as well as the thinner leader, leaving gaps between separate trees.
  for(let i=0;i<3;i++){
   const y=(4.3+3*i)*scale;
   stamp(x+115/135*y,z-72/135*y,radius*(.94-.128*i),1,.72-i*.08);
  }
 }
 const texture=new T.DataTexture(data,w,h,T.RGFormat);
 texture.minFilter=texture.magFilter=T.LinearFilter;
 texture.needsUpdate=true;
 return texture;
}
