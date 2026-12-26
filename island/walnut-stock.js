import * as T from '../vendor/three.module.js';

// One length of figured timber, shared by both sides of the stock. Project
// in metres before merging so bevels meet the flat faces without UV seams.
export function carveStock(g){
 const {position:p,uv}=g.attributes;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  uv.setXY(i,.545+3.65*x+2.00*y+.165*z,(z+.50)/.92);
 }
 return g;
}
let stock;
export function walnutStock(){
 if(stock)return stock;
 const w=160,h=768,pixels=new Uint8Array(w*h*4);
 let seed=572193;
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const bands=Float32Array.from({length:512},next);
 for(let j=0;j<h;j++){
  const z=j/h,flow=8*Math.sin(6.7*z)+4.3*Math.sin(16*z+.81)+2.6*Math.sin(23*z);
  const bend=1.44*Math.cos(26*z),curl=Math.sin(64*z);
  for(let i=0;i<w;i++){
   const x=i+flow+bend*Math.sin(i*.135)+.32*curl;
   // The cathedral opens around the wrist. Thin latewood bands follow
   // the same contour as the longitudinal pores, with a dark centre.
   const u=x-83,v=(z-.78)*73;
   const ring=.41*Math.sqrt(u*u+.84*v*v+13)+x*.08+.37*Math.sin(x*.29+3*z);
   const cut=.5+.5*Math.sin(ring*2.1);
   const pore=bands[Math.floor(2.3*x+2*Math.sin(x*.13+z*7))&511];
   const fibre=bands[Math.floor(4.7*x+.22*curl)&511];
   const fleck=next()-.5;
   const grain=13*Math.sin(ring*.8)-23*cut**5+32*(pore-.5)+24*(fibre-.5)+20*fleck;
   const k=(j*w+i)*4;
   pixels[k]=183+grain;pixels[k+1]=140+grain*.91;pixels[k+2]=98+grain*.68;pixels[k+3]=255;
  }
 }
 stock=new T.DataTexture(pixels,w,h);
 stock.colorSpace=T.SRGBColorSpace;stock.anisotropy=4;
 stock.minFilter=T.LinearMipmapLinearFilter;stock.magFilter=T.LinearFilter;
 stock.generateMipmaps=true;stock.needsUpdate=true;
 return stock;
}
