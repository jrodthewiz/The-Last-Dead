// Wire ends use the same rotated crossarm as their porcelain saddles.
// A parabolic sag is close to a catenary over these short, taut spans.
export function coastLine(kit,poles){
  const pins=[-1.01,0,1.01];
  let previous;
  for(let i=0;i<poles.length;i++){
    const {x,y,z,h}=poles[i],a=poles[Math.max(0,i-1)],b=poles[Math.min(i+1,poles.length-1)];
    const angle=Math.atan2(a.z-b.z,b.x-a.x),s=Math.sin(angle),c=Math.cos(angle);
    const at=(side,rise,along=0)=>[x+side*s+along*c,y+rise,z+side*c-along*s];
    const drum=(r,t,level,color,side=0)=>kit.add('cylinder',...at(side,level),r,t,r,color);
    kit.add('cylinder',x,y+h*.5-.14,z,.158,h+.28,.158,0x70533f,0,null,3);
    kit.box(...at(0,h-.28,.14),.18,.18,2.46,0x87694c,angle,3);
    for(const side of [-1,1])kit.rod(at(0,h-1.13,.14),at(side*.79,h-.31,.14),.034,0x47443e);
    for(const rise of [1.29,1.53,h-1.15,h-.41])drum(.17,.073,rise,0x454840);
    kit.box(...at(.157,1.40),.116,.165,.034,0xcf962e,angle,2);
    if(i===1||i===5){
      for(const rise of [h-2.38,h-1.82])kit.box(...at(.33,rise),.14,.094,.68,0x4f514b,angle,2);
      drum(.288,.86,h-2.11,0x778781,.5);
      for(const rise of [h-2.52,h-1.72,h-1.65])drum(.313,.049,rise,0x444f4d,.5);
      drum(.083,.195,h-1.55,0xa09276,.5);
      kit.rod(at(.5,h-1.46),at(1.01,h-.26,.14),.021,0x282f2f);
    }
    const ends=pins.map(side=>{
      const pin=(r,t,rise,color)=>kit.add('cylinder',...at(side,rise,.14),r,t,r,color);
      pin(.047,.24,h-.095,0x373632);
      pin(.093,.15,h+.058,0x728d86);
      pin(.116,.054,h+.028,0xadc1ae);
      return at(side,h+.113,.14);
    });
    if(previous)ends.forEach((end,line)=>{
      const start=previous[line],drop=.00055*((end[0]-start[0])**2+(end[2]-start[2])**2);
      let p=start;
      for(let k=1;k<=6;k++){
        const t=k/6,q=start.map((v,j)=>v+(end[j]-v)*t);
        q[1]-=4*drop*t*(1-t);
        kit.rod(p,q,.022,0x212524);
        p=q;
      }
    });
    previous=ends;
  }
}
