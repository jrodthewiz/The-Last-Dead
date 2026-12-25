import {houseShell} from './house-shell.js';
import {interiorPlan} from './interior-plan.js';

// Two 128-square RG tiles, one for each timber floor. R is diffuse
// visibility, G is sky exposure through the authored window and door bays.
const N=128;
export function cottageFloorLight(T,buildings){
 const pixels=new Uint8Array(N*N*4);
 for(const [tile,id] of ['arrival-house','lightkeeper'].entries()){
  const b=buildings.find(p=>p.id===id);
  if(!b)continue;
  const openings=houseShell(b).windows.map(({side,u})=>{
   const front=side<2,sign=side===0||side===2?1:-1;
   return {x:front?u:sign*b.w/2,z:front?sign*b.d/2:u,front,h:1.7,area:1.25*1.65};
  });
  openings.push({x:0,z:b.d/2,front:true,h:1.25,area:3*2.5});
  const occluders=interiorPlan(b).solids.filter(s=>s.w>.4&&s.d>.4&&s.y<b.baseY+1.15).map(s=>{
   const clearance=Math.max(0,s.y-b.baseY-.2);
   return {x:s.x-b.x,z:s.z-b.z,w:s.w/2,d:s.d/2,
    spread:.21+.57*clearance,strength:.62-.31*clearance};
  });
  for(let row=0;row<N;row++)for(let col=0;col<N;col++){
   // BoxGeometry's upper face runs towards negative world Z in V.
   const x=((col+.5)/N-.5)*b.w,z=(.5-(row+.5)/N)*b.d;
   let irradiance=0;
   for(const a of openings){
    const dx=x-a.x,dz=z-a.z,range2=dx*dx+dz*dz+a.h*a.h;
    // Two cosines for floor and opening, then inverse square falloff.
    irradiance+=a.area*a.h*Math.abs(a.front?dz:dx)/(Math.PI*range2*range2);
   }
   const wall=Math.min(b.w/2-Math.abs(x),b.d/2-Math.abs(z))-.2;
   let visibility=1-.48*Math.exp(-Math.max(0,wall)*4.7);
   for(const s of occluders){
    const dx=Math.max(0,Math.abs(x-s.x)-s.w),dz=Math.max(0,Math.abs(z-s.z)-s.d);
    const r2=(dx*dx+dz*dz)/(s.spread*s.spread);
    if(r2<6)visibility*=1-s.strength*Math.exp(-r2);
   }
   const i=2*((row+tile*N)*N+col);
   pixels[i]=Math.round(255*Math.max(.27,visibility));
   pixels[i+1]=Math.round(255*Math.min(1,Math.max(0,(irradiance-.026)*10)));
  }
 }
 const map=new T.DataTexture(pixels,N,N*2,T.RGFormat);
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;
 map.needsUpdate=true;
 return map;
}
