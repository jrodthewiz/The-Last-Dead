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
