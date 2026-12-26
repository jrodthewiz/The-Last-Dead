// A sash sits in the actual wall opening. Every depth is measured from
// the outer skin of the planks, 20 cm beyond the wall centre.
export function stormWindow(accent){
 const pieces=[];
 const paint=0xbab797,seal=0x39433f;
 const board=(x,y,d,w,h,depth,color,role=3)=>pieces.push({x,y,d,w,h,depth,color,role});
 // Head flashing and a lower drip edge. The outer sill is already built.
 board(0,.887,.043,1.58,.13,.092,paint);
 board(0,.973,.074,1.72,.047,.169,0x645c4c);
 board(0,-1.032,.014,1.46,.098,.086,paint);
 for(const sign of [-1,1]){
  board(sign*.67,0,.023,.113,1.69,.084,paint);
  board(sign*.595,0,-.043,.044,1.64,.129,seal);
  const x=sign*.987;
  board(x,0,.057,.478,1.678,.09,accent);
  for(const edge of [-1,1])board(x+.212*edge,0,.118,.06,1.68,.062,accent);
  for(const end of [-1,1])board(x,.766*end,.118,.37,.102,.044,accent);
  for(let i=0;i<12;i++){
   const y=.644-i*.117;
   board(x,y,.122,.371,.089,.048,accent);
  }
  for(const hinge of [-1,1]){
   board(x-sign*.105,.631*hinge,.162,.245,.038,.022,0x393833,0);
  }
 }
 return pieces;
}

// One ground-floor shell owns both visible openings and collision. Coordinates
// are building-local; the front door faces +Z and stays three metres wide.
export function houseShell(b){
 const walls=[],windows=[];
 for(let side=0;side<4;side++){
  const along=side<2?b.w:b.d,count=Math.floor(along/3.4),span=along/count,openings=[];
  for(let bay=0;bay<count;bay++){
   const u=(bay+.5)*span-along/2;
   if(side===0&&!b.upper&&Math.abs(u)<2.8)continue;
   // Bespoke shop fronts own their front glazing and sign panels.
   if(side===0&&!b.upper&&['building-54','building-55','building-78'].includes(b.id))continue;
   openings.push({a:u-.625,b:u+.625,lo:1.075,hi:2.725});windows.push({side,u});
  }
  if(side===0&&!b.upper)openings.push({a:-1.5,b:1.5,lo:0,hi:2.7});
  openings.sort((a,b)=>a.a-b.a);let cursor=-along/2;
  const slab=(a,c,lo,hi)=>{if(c-a<.001||hi-lo<.001)return;walls.push(side<2?{x:(a+c)/2,z:(side===0?1:-1)*b.d/2,w:c-a,d:.4,y:lo,h:hi-lo}:{x:(side===2?1:-1)*b.w/2,z:(a+c)/2,w:.4,d:c-a,y:lo,h:hi-lo});};
  for(const o of openings){slab(cursor,o.a,0,3.4);slab(o.a,o.b,0,o.lo);slab(o.a,o.b,o.hi,3.4);cursor=o.b;}slab(cursor,along/2,0,3.4);
 }
 return {walls,windows};
}

// Interior trim follows the existing masonry openings. It is batched
// with the near-room furnishings and never enters the collision shell.
export function cottageTrim(b){
 const pieces=[];
 if(b.id!=='lightkeeper'&&b.id!=='arrival-house')return pieces;
 const timber=b.id==='lightkeeper'?0x695842:0x75644d;
 const cap=b.id==='lightkeeper'?0x907b59:0x998664;
 const soffit=(b.interiorHeight||3.4)-.16;
 function board(side,u,y,inset,w,h,depth,color,role){
  const front=side<2,sign=side===0||side===2?1:-1;
  const offset=sign*((front?b.d:b.w)/2-.2-inset);
  pieces.push({shape:'box',role,finish:3,color,x:b.x+(front?u:offset),
   y:b.baseY+y,z:b.z+(front?offset:u),w:front?w:depth,h,d:front?depth:w});
 }
 for(let side=0;side<4;side++){
  const span=(side<2?b.w:b.d)-.4;
  const length=side===0?span/2-1.62:span;
  for(const u of side===0?[-1.62-length/2,1.62+length/2]:[0]){
   board(side,u,.274,.024,length,.148,.048,timber,'skirting');
   board(side,u,.362,.032,length,.028,.064,cap,'skirting-cap');
  }
  board(side,0,soffit-.044,.035,span,.088,.07,timber,'cornice');
  board(side,0,soffit-.105,.022,span,.034,.044,cap,'cornice-lip');
 }
 for(const sign of [-1,1])board(0,sign*1.56,1.45,.032,.12,2.5,.064,timber,'door-jamb');
 board(0,0,2.757,.032,3.3,.114,.064,timber,'door-head');
 board(0,0,2.832,.049,3.36,.036,.098,cap,'door-cap');
 for(const {side,u} of houseShell(b).windows){
  for(const sign of [-1,1]){
   board(side,u+sign*.668,1.9025,.029,.086,1.645,.058,timber,'window-jamb');
   board(side,u+sign*.639,1.9025,.066,.028,1.645,.016,cap,'window-bead');
  }
  board(side,u,2.772,.029,1.45,.094,.058,timber,'window-head');
  board(side,u,2.836,.043,1.49,.034,.086,cap,'window-cap');
  board(side,u,.861,.043,1.406,.118,.086,timber,'window-apron');
  board(side,u,1.013,.206,1.56,.064,.028,cap,'sill-nose');
 }
 return pieces;
}
