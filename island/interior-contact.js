const structural=/wall|divider|jamb|screen|header|cap$|post$|leg$|foot$|upright$|joist|collar|rail|lintel|transom/;
const furniture=/bed|cot|desk|table|bench|counter|cabinet|shelf|sofa|banquette|wardrobe|locker|pallet|stove|rack|display|kitchen|file|pot|crate|dresser|worktop/;

// Existing collision volume supplies a stable footprint for the visible base.
// No contact patch participates in collision, navigation, or the sun pass.
export function interiorContacts(b,{pieces,solids}){
 const floor=b.baseY+.2,limitX=b.w/2-.225,limitZ=b.d/2-.225;
 const coverings=pieces.filter(p=>p.shape==='box'&&p.y-floor<.06&&/floor$|rug$|runner$|mat$/.test(p.role||''));
 const selected=[];
 for(const s of solids){
  const role=s.id.slice(b.id.length+1);
  if(structural.test(role)||(!furniture.test(role)&&role!=='furniture'))continue;
  if(s.y-floor>.59||s.h<.16||s.w<.48||s.d<.43)continue;
  if(selected.some(p=>Math.abs(p.x-s.x)<.22&&Math.abs(p.z-s.z)<.22))continue;
  selected.push(s);
 }
 selected.sort((a,c)=>c.w*c.d-a.w*a.d);
 const contactY=(x,z,w,d)=>{
  let y=floor;
  for(const p of coverings){
   // Bridge a thin floor finish only when the patch fits on that surface.
   if(Math.abs(p.x-x)+w/2<=p.w/2&&Math.abs(p.z-z)+d/2<=p.d/2)y=Math.max(y,p.y+p.h/2);
  }
  return y+.004;
 };
 const patch=(role,x,z,w,d,color)=>({shape:'room-contact',role,x,y:contactY(x,z,w,d),z,w,h:1,d,color});
 const contacts=[];
 // High worktables are composite objects: their slab never reaches the floor
 // and each leg is too narrow for the solid-footprint test below. Recover the
 // exact authored leg positions from plan pieces, then separate a faint
 // under-slab shadow from tight foot contacts. These are visual decals only.
 const tops=pieces.filter(p=>p.shape==='box'&&p.h>=.075&&p.h<=.22&&p.w>=1.2&&p.d>=.7&&p.y-floor>.55&&p.y-floor<1.25);
 for(const top of tops){
  const legs=pieces.filter(p=>{
   if(p.shape!=='box'||p.w>.22||p.d>.22||p.h<.3)return false;
   const bottom=p.y-p.h/2,topY=p.y+p.h/2,underside=top.y-top.h/2;
   return bottom<=floor+.035&&topY>=floor+.3&&underside-topY<=.05&&Math.abs(p.x-top.x)<=top.w/2+.18&&Math.abs(p.z-top.z)<=top.d/2+.18;
  });
  if(legs.length<3)continue;
  contacts.push(patch('under-table-contact',top.x,top.z,Math.min(top.w+.16,limitX*2),Math.min(top.d+.16,limitZ*2),0x686559));
  for(const leg of legs)contacts.push(patch('table-foot-contact',leg.x,leg.z,.46,.46,0x20241f));
 }
 const low=selected.slice(0,24).flatMap(s=>{
  const x=s.x-b.x,z=s.z-b.z,pad=.22;
  const x0=Math.max(-limitX,x-s.w/2-pad),x1=Math.min(limitX,x+s.w/2+pad);
  const z0=Math.max(-limitZ,z-s.d/2-pad),z1=Math.min(limitZ,z+s.d/2+pad);
  if(x1<=x0||z1<=z0)return [];
  const cx=b.x+(x0+x1)/2,cz=b.z+(z0+z1)/2,w=x1-x0,d=z1-z0;
  return [patch('furniture-contact',cx,cz,w,d,0x292b24)];
 });
 return [...contacts,...low].slice(0,64);
}

export function createInteriorContactMaterial(T){
 const size=48,pixels=new Uint8Array(size*size*4);
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
  const x=Math.abs((col+.5)/size*2-1),z=Math.abs((row+.5)/size*2-1);
  const distance=Math.hypot(Math.max(x-.68,0),Math.max(z-.68,0));
  const t=Math.max(0,1-distance/.31),i=(row*size+col)*4;
  pixels[i]=pixels[i+1]=pixels[i+2]=255;
  pixels[i+3]=Math.round(120*t*t*(3-2*t));
 }
 const map=new T.DataTexture(pixels,size,size);
 map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearFilter;
 map.needsUpdate=true;
 return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
}
