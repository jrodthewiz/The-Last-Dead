// Keep the three solid cases in the original footprint. They share a
// bearing plane at each lid. Slats and hardware are shallow facing pieces.
export function arrivalStack(k,x,floor,z){
 const iron=0x464b43,oak=[0x877052,0x916e4a,0x876749,0x735b44],sage=[0x546554,0x667254,0x6c765d,0x607158];
 const tiers=[[1.53,1.23,.61,0,0],[1.43,1.14,.62,-.029,.025],[1.31,1.02,.59,-.055,-.017]];
 let base=floor;
 tiers.forEach(([w,d,h,dx,dz],i)=>{
  const c=i===1?sage:oak,trim=i===1?0x6a715a:0x9c805d;
  const piece=(u,v,t,width,height,depth,color,finish=3)=>
   k.box(x+dx+u,base+v,z+dz+t,width,height,depth,color,0,finish);
  piece(0,h/2,0,w,h,d,0x392f24);
  k.lastRole('arrival-case');
  for(let j=0;j<4;j++){
   const y=h*(j+.5)/4;
   for(const side of [-1,1]){
    piece(0,y,side*(d/2+.006),w+.02,h/4-.007,.012,c[(j+i)%4]);
    piece(side*(w/2+.006),y,0,.012,h/4-.007,d,c[(j+2+i)%4]);
   }
  }
  for(const side of [-1,1]){
   for(const y of [.049,h-.049]){
    piece(0,y,side*(d/2+.022),w+.052,.092,.022,trim);
    piece(side*(w/2+.022),y,0,.022,.092,d+.064,trim);
   }
   for(const end of [-1,1]){
    const u=end*(w/2-.077);
    piece(u,h/2,side*(d/2+.022),.096,h-.19,.022,trim);
    piece(u,h/2,side*(d/2+.034),.046,h-.008,.007,iron,0);
    for(const y of [.05,h-.05])piece(u,y,side*(d/2+.04),.014,.014,.006,0xb19b73,0);
   }
   // Recessed end grips held by two stamped brackets.
   piece(side*(w/2+.014),h*.56,0,.008,.108,.29,0x2a2821,0);
   for(const end of [-1,1])piece(side*(w/2+.025),h*.57,.166*end,.032,.11,.04,iron,0);
   piece(side*(w/2+.041),h*.58,0,.026,.037,.356,0x898372,0);
   piece(-.27,h*.5,side*(d/2+.013),.26,.131,.004,0xccc197,2.8);
   for(let line=0;line<3;line++)piece(-.29,h*.5+.031-line*.031,side*(d/2+.016),line===2?.112:.169,.011,.003,0x494235,0);
  }
  if(i===tiers.length-1){
   for(let j=0;j<7;j++)piece(0,h+.009,d*((j+.5)/7-.5),w,.018,d/7-.006,c[j%4]);
   for(const end of [-1,1])piece(end*(w/2-.077),h+.021,0,.046,.008,d+.073,iron,0);
  }
  base+=h;
 });
}
