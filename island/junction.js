// Retrofit the existing kerbside standards on the main roads. Both
// signals and the enamel street blades share the town's normal instance
// batches. No new light, texture, collider or gameplay marker is required.
const ways=['BAY ST','ALDER AVE','PINE ST','ORIN AVE','QUAY ST','WARD AVE','PORT ST','RIDGE AVE','WATER ST','HILL AVE'];
const green=0x244a48,iron=0x334141,cast=0x576661,amber=0xb77c31;
export function fitJunction(kit,x,z,col,row){
 if(row!==2&&row!==6&&row!==9&&!(col===5&&row%2))return;
 // Collar on the existing post, then an outrigger with a stay.
 kit.add('cylinder',x,17.12,z,.172,.52,.172,cast);
 kit.add('cylinder',x,20.84,z,.107,2.14,.107,iron);
 kit.add('cylinder',x,21.91,z,.145,.104,.145,cast);
 kit.box(x,20.42,z-6.01,.158,.186,12.23,cast);
 kit.rod([x,21.86,z],[x,20.48,z-9.21],.034,iron);
 kit.rod([x,19.15,z],[x,20.38,z-2.78],.063,cast);
 kit.box(x,20.11,z-3.58,.12,.694,3.27,iron);
 for(const s of [-1,1])kit.label({x:x+s*.069,y:20.11,z:z-3.58,w:3.24,h:.632,text:ways[col],colour:green,large:true,rotation:s*Math.PI/2});
 // Back-to-back, hooded heads. The side streets are dark after the outage.
 for(const offset of [6.17,10.45]){
  const at=z-offset;
  kit.box(x,20.17,at,.155,.50,.151,iron);
  kit.box(x,19.42,at,.244,1.38,.578,amber);
  for(const facing of [-1,1]){
   kit.box(x+facing*.134,19.42,at,.076,1.314,.517,iron);
   for(let i=0;i<3;i++){
    const cy=19.811-i*.392,on=i===0&&(row===2||col===5);
    kit.add('dial',x+facing*.196,cy,at,.154,.058,.154,on?0xff4824:[0x5a211d,0x47391e,0x14332c][i],Math.PI/2,null,on?16:0);
    kit.box(x+facing*.272,cy+.17,at,.251,.039,.38,iron);
    for(const side of [-1,1])kit.box(x+facing*.224,cy+.063,at+side*.18,.141,.187,.029,iron);
   }
  }
 }
}

// The old trolley feeders cross the avenue from an existing utility pole
// to a masonry anchor on the north return. No extra post in the footway.
export function crossingSpan(buildings,street,col,row){
 if(col<1||col>3||row===6)return null;
 const x=street.originX+col*street.spacing,z=street.originZ+row*street.spacing;
 const b=buildings.find(b=>b.district==='oldtown'&&b.x===x-21&&Math.abs(b.z-z-38)<5);
 if(!b)return null;
 const start=[b.x+b.w/2-.41,b.baseY+6.29,b.z-b.d/2-.57];
 const end=[x+8,20.57,z+8];
 const sample=t=>start.map((n,i)=>n+(end[i]-n)*t-(i===1?2.28*t*(1-t):0));
 return {id:b.id,start,end,points:Array.from({length:9},(_,i)=>sample(i/8)),col,row};
}

export function fitCrossingSpan(kit,span,lampSpots){
 if(!span)return;
 const {start:[sx,sy,sz],end:[ex,ey,ez],points,col,row}=span;
 const black=0x1e2828,bronze=0x796043,bottle=0x30534d;
 const sleeve=(x,y,z,r,h,c)=>kit.add('cylinder',x,y,z,r,h,r,c,0,null,0);
 kit.box(sx,sy,sz+.349,.285,.505,.497,iron);
 sleeve(sx,sy,sz,.098,.369,bronze);
 sleeve(ex,ey,ez,.173,.245,black);
 for(let i=1;i<points.length;i++){
  kit.rod(points[i-1],points[i],.025,black);
  if(i===1||i===8){
   const a=points[i-1],b=points[i];
   kit.rod(a.map((n,k)=>n*.63+b[k]*.37),a.map((n,k)=>n*.42+b[k]*.58),.074,cast);
  }
 }
 const [x,y,z]=points[4];
 const light=row%3!==0;
 // Ribbed enamel shade and an opal diffuser, hung vertically even on a slope.
 sleeve(x,y-.126,z,.046,.362,black);
 sleeve(x,y-.378,z,.135,.201,bronze);
 sleeve(x,y-.51,z,.234,.101,bottle);
 sleeve(x,y-.595,z,.381,.076,bottle);
 sleeve(x,y-.637,z,.411,.037,black);
 kit.add('cylinder',x,y-.688,z,.261,.072,.261,light?0xffdc96:0x8b907f,0,null,light?16:0);
 if(light)lampSpots.push([x,y-.743,z,4.79,.48]);
 // Route plates face along the avenue. High clearance keeps them above
 // the traffic and the opposite junction's cantilevered lights.
 const bx=ex-1.56,by=ey-1.12;
 kit.box(ex-.83,by+.395,ez,1.73,.074,.107,black);
 kit.box(bx,by,ez,2.74,.665,.107,iron);
 for(const sign of [-1,1]){
  kit.box(bx,by+sign*.312,ez,2.77,.056,.161,bronze);
  kit.label({x:bx,y:by,z:ez+sign*.062,w:2.68,h:.568,text:ways[col],colour:green,large:true,rotation:sign===1?0:Math.PI});
 }
}
