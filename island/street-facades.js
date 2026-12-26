// Fractional wall roles use the existing per-instance channel. The same
// finish spans cut window pieces, stair cores and the solid floors above.
export function streetFinish(b){
  if(b.district==='village')return 1;
  const pick=(b.seed^(b.seed>>>6))>>>0;
  if(b.district==='oldtown')return [1.10,1.18,1.10,1.26,1.10,1.18][pick%6];
  if(b.district==='industrial')return pick%2?1.10:1.26;
  if(b.district==='downtown')return [1.34,1.42,1.26,1.34][pick%4];
  return pick%3===0?1.18:1.34;
}

export const streetMasonry=/* glsl */`
    // All city foundations share a 14 m datum. Do not use the height or
    // UV of a cut box to calculate the damp course around an opening.
    float streetHeight=vArtWorld.y-14.;
    float courseY=mod(streetHeight,3.4);
    float groundWet=1.-smoothstep(.1,1.08,streetHeight+.38*patina);
    float belt=1.-smoothstep(0.,.45,3.4-courseY);
    float soot=artNoise(uv*vec2(1.65,.15)+patina*.74);
    float wetRun=smoothstep(.49,.86,soot)*(.45+.55*patina);
    float shade=1.-groundWet*.34-belt*.19-.22*wetRun;
    if(vArtRole<1.3){
      // 14 rows of running bond per scan. World coordinates keep the
      // mortar registered on lintels and across the seams in houseShell.
      vec2 masonryUV=uv*vec2(.768,.78125);
      vec3 scan=texture2D(uBrickD,masonryUV).rgb;
      pbrN=texture2D(uBrickN,masonryUV);
      pbrA=texture2D(uBrickA,masonryUV);
      pbrD=vec4(scan,1.); pbrOn=1.;
      float value=dot(scan,vec3(.23,.68,.09));
      float lime=smoothstep(.16,.28,value)*.82;
      vec3 tint=vArtRole<1.14?vec3(1.75,1.25,1.06):
                vArtRole<1.22?vec3(1.82,1.97,1.70):vec3(.74,1.13,1.33);
      vec3 clay=mix(scan*tint,vec3(1.48,1.44,1.32)*value,lime);
      vec3 salt=mix(clay,vec3(.36,.34,.265),.27*smoothstep(.55,.82,patina+.2*soot));
      diffuseColor.rgb=salt*shade*(.85+.31*patina);
      artSemAO=1.-.16*groundWet;
      artRough=.81-.25*wetRun;
    }else{
      // Light cast stone on civic buildings. Dark spandrels run between
      // the sill and head courses of the taller office blocks.
      pbrOn=1.;pbrUv=uv*.315;
      pbrD=texture2D(uPlasterD,pbrUv);pbrN=texture2D(uPlasterN,pbrUv);pbrA=texture2D(uPlasterA,pbrUv);
      vec2 block=uv*vec2(.565,1./.85);
      block.x+=.5*mod(floor(block.y),2.);
      vec2 edge=abs(fract(block+.5)-.5),aa=max(fwidth(block),vec2(.0005));
      vec2 line=(1.-smoothstep(vec2(.003),.009+aa,edge))*(1.-smoothstep(.04,.23,aa));
      float joint=max(line.x,line.y);
      float vein=artHash(floor(block));
      vec3 stone=mix(diffuseColor.rgb,vec3(.355,.334,.28),.37);
      if(vArtRole>1.38){
        float panel=smoothstep(.77,.81,courseY)*(1.-smoothstep(2.85,2.89,courseY));
        stone=mix(vec3(.082,.108,.128),stone,.9*panel);
      }
      diffuseColor.rgb=stone*(.80+.16*vein-.41*joint)*shade;
      artSemAO=1.-.19*joint;
      artRough=.74-.27*wetRun;
    }
`;

// Dimensions follow the physical openings from houseShell. No part of the
// new trim enters an opening or changes the collision shell.
export function streetTrim(b,emit){
 if(b.district==='village')return;
 const old=b.district==='oldtown',office=b.district==='downtown';
 const stone=[0xb0a591,0xc8bfa9,0xaa9d87,0xb5ad9d][b.seed%4];
 const iron=[0x40494a,0x435451,0x483e36,0x343e43][(b.seed>>>2)%4];
 const wet=0x51514d;
 const port=old&&Math.abs(b.x-605)<96&&Math.abs(b.z)<83;
 const bespoke=['building-54','building-55','building-78','building-79'].includes(b.id);
 const podium=b.tiers[0];
 for(let face=0;face<4;face++){
  if(!face&&bespoke)continue;
  const front=face<2,dir=face===0||face===2?1:-1;
  const length=front?b.w:b.d,depth=(front?b.d:b.w)/2;
  const count=Math.floor(length/3.4),span=length/count;
  const block=(u,y,n,w,h,d,color)=>{
   const off=(depth+n)*dir;
   emit(b.x+(front?u:off),b.baseY+y,b.z+(front?off:u),front?w:d,h,front?d:w,color,0,0);
  };
  // Split the plinth and its coping at the three-metre entrance.
  const base=(u,w)=>{
   block(u,.48,.237,w,.69,.137,iron);
   block(u,.839,.274,w+.016,.103,.208,stone);
   block(u,.204,.29,w,.146,.223,wet);
  };
  if(face===0){
   const half=length/2;
   for(const s of [-1,1])base(s*(half+1.57)/2,half-1.57);
  }else base(0,length+.54);
  // Two shadow lines separate the trading floor from the rooms above it.
  const belt=office?6.8:3.4;
  if(b.height>=belt){
   block(0,belt-.18,.235,length+.57,.273,.326,iron);
   block(0,belt-.015,.32,length+.82,.096,.412,stone);
  }
  for(let i=0;i<=count;i++){
   const atEnd=i===0||i===count;
   const u=(i-count/2)*span+(i===0?.16:i===count?-.16:0);
   if(!face&&Math.abs(u)<2.87)continue;
   if(atEnd||(!office&&i%2===b.seed%2)||office){
    const width=atEnd?.50:office?.414:.272;
    block(u,1.99,.231,width,2.3,.247,atEnd||office?stone:iron);
    block(u,1.027,.265,width+.114,.287,.30,stone);
    block(u,3.051,.30,width+.172,.149,.34,stone);
    if(office)block(u,4.824,.246,width,3.331,.22,stone);
    if(atEnd&&podium.h>belt+.45)block(u,(podium.h+belt)/2,.082,width*.82,podium.h-belt-.1,.26,stone);
   }
  }
  if(office&&b.tiers.length>1){
   // The skyline reads as vertical piers, even from the next block.
   const high=b.tiers[1],run=front?high.w:high.d;
   const bays=Math.floor(run/3.4),step=run/bays;
   for(let i=0;i<=bays;i++){
    if(i&&i!==bays&&b.seed%2&&i%2)continue;
    const end=i===0||i===bays;
    block(i*step-run/2+(end?(i===0?.19:-.19):0),high.y+high.h/2,-1.91,end?.473:.273,high.h-.24,.236,stone);
   }
  }
  for(let f=0;f<Math.min(podium.floors,face===1?1:2);f++){
   const open=f*3.4<b.interiorHeight,skin=open?.20:0;
   for(let i=0;i<count;i++){
    const u=(i+.5)*span-length/2;
    if(!face&&f===0&&Math.abs(u)<2.8)continue;
    if(f>0&&!face&&port)continue;
    if(b.id==='building-79'&&face>=2&&f===0)continue;
    const h=1.9+3.4*f;
    // Keep masonry outside the 1.25 × 1.65 m sightline.
    const trim=office?iron:f===0?iron:stone;
    for(const s of [-1,1])block(u+s*.699,h,skin+.067,.143,1.703,.165,trim);
    block(u,h+.94,skin+.091,1.79,.226,.245,stone);
    if(f===0&&old){
     block(u,h+1.077,skin+.136,1.94,.066,.317,iron);
     block(u,h+.977,skin+.185,.217,.276,.163,stone);
    }
    if(old&&f===1&&i%4===0&&face===0){
     // A small iron guard fits the existing balcony slab.
     block(u,h-.148,skin+.936,1.95,.061,.063,iron);
     for(let j=-4;j<=4;j++)block(u+j*.226,h-.48,skin+.936,.034,.696,.039,iron);
     for(const s of [-1,1])block(u+s*.944,h-.148,skin+.48,.056,.061,.955,iron);
    }
   }
  }
  if(!port&&old){
   block(0,podium.h-.21,.086,length+.46,.226,.294,iron);
   block(0,podium.h-.369,.101,length+.34,.076,.196,stone);
  }
 }
}

// The long street wall carries the service stairs, leaving the signs and
// canopies on the ground floor clear. All pieces use the existing trim tile.
// section is the centre of a pair of windows, measured along the wall.
export function serviceIronwork(b,emit){
 if(b.district!=='oldtown'||b.d<26)return;
 const side=(b.x-413)%76===0?-1:1;
 const floorCount=b.tiers[0].floors;
 const bays=Math.floor(b.d/3.4),step=b.d/bays;
 const wall=b.x+side*b.w/2;
 const iron=0x252f30,edge=0x485250,oxide=0x614439;
 const box=(u,y,out,w,h,d,c,tilt=0)=>emit(wall+side*out,b.baseY+y,b.z+u,d,h,w,c,tilt);

 // A cast downpipe with a collector, slip collars and masonry straps.
 const cap=3.4*floorCount-.35;
 const pipe=(u,y,out,w,h,c)=>box(u,y,out,w,h,w,c);
 const pipeZ=b.d/2-step;
 pipe(pipeZ,(cap+.17)/2,.49,.134,cap-.17,iron);
 box(pipeZ,cap,.42,.32,.32,.32,edge);
 box(pipeZ,cap+.16,.42,.38,.056,.39,iron);
 for(let h=.81;h<cap;h+=2.6){
   box(pipeZ,h,.35,.24,.082,.46,iron);
   pipe(pipeZ,h+.07,.49,.167,.066,edge);
 }
 pipe(pipeZ,.26,.49,.19,.25,oxide);
 if(floorCount<3||b.seed%3!==2)return;
 const centre=(b.seed%2?-1:1)*(step*(bays>=10?4:3)-b.d/2);
 const run=step-.72,half=step/2,outer=half+.77;
 // Two narrow decks at different depths let successive flights pass
 // one another. The inner strip is continuous below the window sills.
 for(let f=1;f<floorCount;f++){
   const y=f*3.4+.92,dir=f%2?1:-1;
   const landing=(u,h,n,w,t,d,c,tilt)=>box(centre+u,y+h,n,w,t,d,c,tilt);
   landing(0,0,.49,outer*2,.095,.84,iron);
   for(const s of [-1,1]){
     landing(s*(half+.19),0,1.32,1.1,.097,.87,edge);
     landing(s*outer,-.071,.912,.107,.15,1.79,iron);
     landing(s*outer,.92,.92,.057,.062,1.74,edge);
     landing(s*outer,.44,.92,.046,.043,1.74,iron);
     for(const n of [.2,.9,1.76])landing(s*outer,.435,n,.063,1.01,.063,iron);
     landing(s*half,-.099,.91,.086,.18,1.75,oxide);
   }
   landing(0,-.053,1.759,outer*2+.075,.165,.105,iron);
   for(const h of [.42,.92])landing(0,h,1.77,outer*2+.079,.064,.057,h>.5?edge:iron);
   for(let j=-10;j<=10;j++)landing(outer*j/11,.43,1.77,j%5?.03:.061,.95,.041,iron);
   if(f+1===floorCount)break;
   // Thin open risers between paired stringers. Rotate in the wall's YZ plane.
   const tilt=-dir*Math.atan2(3.4,run),length=Math.hypot(3.4,run);
   for(const out of [.94,1.69]){
     landing(0,1.63,out,length,.137,.071,iron,tilt);
     landing(0,2.62,out,length,.057,.056,edge,tilt);
   }
   for(let j=1;j<17;j++){
     const u=dir*run*(j/17-.5),h=j*.2;
     landing(u,h,1.31,run/17+.035,.055,.78,j%5?iron:oxide);
     if(j%4===0)landing(u,h+.437,1.69,.044,.96,.05,iron);
   }
 }
}
