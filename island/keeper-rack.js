// A single turned blank serves all three bottles. Heights vary at the
// instance, with the foot ring at y=0 and the threaded neck at y=1.
export function serviceBottleGeometry(T){
 const profile=[[0,0],[.95,0],[1,.006],[1,.028],[.94,.034],
  [.97,.046],[.97,.88],[.965,.90],[.93,.925],[.84,.944],
  [.70,.96],[.49,.972],[.31,.978],[.31,.985],[.37,.987],[.37,1],[0,1]];
 return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),20);
}

export function keeperBottleRack(k,x,y,z){
 const iron=0x38413f,brass=0xa77c40;
 k.add('room-contact',x,y+.004,z,1.38,1,.59,0x232018);
 k.box(x,y+.036,z,1.15,.072,.41,iron);
 k.lastRole('service-tray');
 for(const side of [-1,1]){
  const edge=x+side*.548;
  k.box(edge,y+.654,z-.178,.054,1.2,.049,iron);
  for(const h of [.39,1.08]){
   k.box(edge,y+h,z,.04,.052,.41,iron);
   k.box(edge,y+h,z-.30,.065,.061,.23,iron);
   k.box(edge,y+h,z+.22,.026,.028,.022,brass);
  }
 }
 for(const h of [.39,1.08]){
  k.box(x,y+h,z-.178,1.10,.058,.048,iron);
  k.box(x,y+h,z+.192,1.14,.051,.032,0x625e4f);
 }
 const cylinders=[[1.42,0x465b50,0xc5b882],[1.53,0x536771,0xb28d47],[1.34,0x735344,0xb2ae91]];
 cylinders.forEach(([height,paint,band],i)=>{
  const cx=x+(i-1)*.36,base=y+.072,top=base+height;
  k.add('service-bottle',cx,base,z,.15,height,.15,paint);
  k.add('room-contact',cx,base+.002,z,.36,1,.36,0x201b16);
  k.add('cylinder',cx,base+height*.857,z,.163,.051,.163,band);
  k.add('cylinder',cx,top+.022,z,.04,.044,.04,brass);
  if(i===1){
   k.add('cylinder',cx,top+.111,z,.068,.146,.068,iron);
   k.add('cylinder',cx,top+.188,z,.054,.016,.054,0x56645d);
  }else{
   k.box(cx,top+.066,z,.054,.054,.054,brass);
   k.box(cx,top+.068,z+.044,.036,.038,.049,iron);
   k.add('cylinder',cx,top+.104,z,.013,.04,.013,brass);
   k.add('cylinder',cx,top+.134,z,.054,.023,.054,i?0x722e20:iron);
   k.add('cylinder',cx,top+.148,z,.014,.009,.014,brass);
  }
 });
}
