// Metres above the desk. A single profile gives the bottle a rolled
// lip, heel and sloping shoulder instead of a thin faceted silhouette.
export function intakeBottleGeometry(T){
 const profile=[[0,0],[.038,0],[.044,.006],[.045,.017],[.044,.026],
  [.044,.169],[.041,.186],[.029,.201],[.019,.217],[.015,.233],
  [.015,.283],[.018,.285],[.018,.296],[.014,.298],[.011,.295],[.011,.27],[0,.27]];
 return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24);
}

export function intakeDesk(k,x,y,z){
 const brass=0xb08b51,cream=0xe0d0ac;
 const packet=(u,v,a,thickness,cover,marked)=>{
  const px=x+u,pz=z+v;
  k.add('room-contact',px,y+.001,pz,.52,1,.655,0x332a1d,a);
  k.box(px,y+.008,pz,.415,.016,.548,cover,a,2.7);
  k.lastRole('intake-cover');
  k.box(px,y+.016+thickness/2,pz,.384,thickness,.51,cream,a,2.8);
  const top=y+.016+thickness;
  if(marked){
   k.add('manifest-page',px,top+.002,pz,.38,.004,.507,0xffffff,a);
   const s=Math.sin(a),c=Math.cos(a);
   k.box(px-.248*s,top+.009,pz-.248*c,.126,.012,.036,0x5b6160,a);
   k.box(px-.259*s,top+.019,pz-.259*c,.085,.008,.016,brass,a);
  }else{
   k.box(px,top+.006,pz,.416,.012,.547,cover,a,2.7);
   k.box(px,top+.014,pz,.419,.004,.026,0x826034,a,2.7);
   k.box(px,top+.014,pz,.022,.005,.551,0x806039,a,2.7);
  }
 };
 packet(-1.296,-.084,.17,.075,0x6a5140,false);
 packet(-.555,.16,-.118,.023,0x504535,true);
 packet(.472,-.012,.19,.046,0x395648,true);
 packet(1.244,-.172,-.053,.083,0x486053,false);
 // A pencil and the cap sit beside the open papers.
 k.box(x-.209,y+.007,z+.234,.014,.014,.223,0xc89840,-.17,3);
 k.box(x-.227,y+.007,z+.34,.015,.015,.022,0x78382b,-.17);
 const bx=x-.041,bz=z-.201;
 k.add('room-contact',bx,y+.002,bz,.14,1,.14,0x221f15);
 k.add('intake-bottle',bx,y,bz,1,1,1,0x22483b);
 k.add('cylinder',bx,y+.108,bz,.05,.091,.05,0xd6bd88,0,2.8);
 k.add('cylinder',bx,y+.133,bz,.051,.012,.051,0x68402e);
 k.add('cylinder',bx+.136,y+.006,bz+.064,.021,.012,.021,brass);
}
