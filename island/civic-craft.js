// The square is a place people used: planted beds, a ferry waiting shelter,
// and an interrupted parks shift. All substantial forms share physical bounds.
export const CIVIC_CAMP={x:758,z:38};
export function civicSurface(x,z){
 const dx=Math.abs(x-734),dz=Math.abs(z);
 if(dx<=58&&dz<=4||dx<=4&&dz<=66)return 14.56;
 if(dx>57||dz>65)return null;
 const apron=dx<=14&&dz<=14&&(dx>=9||dz>=9);
 const waitingPad=x>=754&&x<=766&&z>=-59&&z<=-51;
 const waitingPath=x>=734&&x<=766&&Math.abs(z+61)<=1.5||Math.abs(x-763.3)<=1.1&&z>=-61&&z<=-54;
 return dx<4||dz<4||apron||waitingPad||waitingPath?14.56:14.475;
}
let cached;
export function civicCraftPlan(){
 if(cached)return cached;
 const pieces=[],solids=[],wood=0x7c6b4e,metal=0x455d52,stone=0xb2ad8d,paper=0xd3c89e;
 const box=(role,x,y,z,w,h,d,color,solid=false)=>{
  const finish=role==='clock-apron'||role==='waiting-pad'||role==='waiting-approach'?14:0;
  pieces.push({shape:'box',role,x,y,z,w,h,d,color,finish});
  if(solid)solids.push({id:'civic-'+role,x,z,w,d,y:y-h/2,h});
 };
 const label=(text,subline,x,y,z,w,h)=>pieces.push({shape:'label',x,y,z,w,h,text,subline,colour:metal});
 // The four approaches meet a visible bypass rather than ending at masonry.
 for(const side of [-1,1]){
  for(const half of [-1,1]){
   box('clock-apron',734+side*11.5,14.52,half*9,5,.08,10,0xc4bb93);
   box('clock-apron',734+half*6.5,14.52,side*11.5,5,.08,5,0xc4bb93);
  }
 }
 const bench=(x,z)=>{
  // The old seat and back share their contact faces with the slats.
  solids.push({id:'civic-bench-seat',x,z,w:3.3,d:.75,y:14.96,h:.16},
    {id:'civic-bench-back',x,z:z-.35,w:3.3,d:.12,y:15.07,h:.82});
  for(let i=0;i<5;i++){
   box('bench-slat',x,15.074,z+(i-2)*.15,3.3,.092,.138,i%2?0x856341:wood);
   box('back-slat',x,15.155+i*.159,z-.35,3.3,.142,.093,i%2?wood:0x886542);
  }
  for(const dx of [-1.2,1.2]){
   box('bench-leg',x+dx,14.72,z,.16,.49,.65,metal,true);
   box('bench-bracket',x+dx,14.993,z,.16,.075,.741,metal);
   box('bench-stay',x+dx,15.197,z-.417,.131,.618,.064,metal);
   box('bench-shoe',x+dx,14.517,z,.248,.08,.733,metal);
  }
 };
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=734+sx*25,z=sz*23;
  box('bed-earth',x,14.62,z,12,.28,5,0x686748,true);
  for(const side of [-1,1]){
   box('bed-rim',x+side*6.1,14.69,z,.2,.42,5.4,stone,true);
   box('bed-rim',x,14.69,z+side*2.6,12.4,.42,.2,stone,true);
  }
  bench(x,z+sz*6);
 }
 // The shelter faces the square. Its middle and the route to the camp stay open.
 const x=760,z=-55;
 box('waiting-pad',x,14.52,z,12,.08,8,0xb5ad8a);
 // Turn north of the memorial obelisk and its urns, then into the shelter.
 box('waiting-approach',752,14.52,-61,28,.08,3,0xc4bb93);
 box('waiting-approach',763.3,14.52,-59.25,2.2,.08,.5,0xc4bb93);
 for(const dx of [-5,5])for(const dz of [-2,2])box('shelter-post',x+dx,16.08,z+dz,.18,3.2,.18,metal,true);
 box('shelter-roof',x,17.76,z,10.8,.28,5.4,0x425f54,true);
 box('shelter-fascia',x,17.40,z+2.65,10.8,.56,.12,metal,true);
 label('EAST DOCKS / WAITING ROOM','FOLLOW THE WATERFRONT',x,17.40,z+2.72,9,.43);
 bench(x,z-1.35);
 box('left-luggage',x-3.6,14.88,z+.2,.85,.8,.60,0x8a7054,true);
 box('luggage-strap',x-3.6,14.88,z+.507,.10,.76,.025,paper);
 box('luggage-handle',x-3.6,15.32,z+.2,.32,.10,.10,metal);
 // One maintenance corner, away from the camp and memorial interactions.
 bench(710,45);
 box('parks-toolbox',708.8,15.31,45,.74,.36,.46,metal);
 box('toolbox-handle',708.8,15.53,45,.30,.08,.08,paper);
 box('seed-tray',711,15.17,45,.82,.10,.53,wood);
 for(let i=0;i<3;i++)pieces.push({shape:'cylinder',role:'seed-pot',x:710.75+i*.25,y:15.32,z:45,w:.19,h:.25,d:.19,color:0x9b7855});
 box('camp-marker-post',CIVIC_CAMP.x+3,15.28,CIVIC_CAMP.z,.12,1.6,.12,wood,true);
 box('camp-marker-board',CIVIC_CAMP.x+3,16.04,CIVIC_CAMP.z,2.4,.62,.10,metal,true);
 label('CIVIC REFUGE','REST / LEAVE A LIGHT',CIVIC_CAMP.x+3,16.04,CIVIC_CAMP.z+.056,2.3,.55);
 // A shallow crushed-stone pad gives the fire a maintained, readable place.
 box('refuge-gravel',CIVIC_CAMP.x,14.49,CIVIC_CAMP.z,7,.025,7,0xa09d7d);
 // The old tower was visual-only, letting players stand inside its masonry.
 solids.push({id:'civic-clock-plinth',x:734,z:0,w:18,d:18,y:14.3,h:1.5},
  {id:'civic-clock-tower',x:734,z:0,w:7,d:7,y:15,h:24});
 for(const xx of [690,778])for(let zz=-54;zz<=54;zz+=27)solids.push({id:'civic-tree',x:xx,z:zz,w:.63,d:.63,y:14.4,h:8});
 return cached={pieces,solids};
}

// Saves made before the square had physical furniture can occupy its new
// masonry. Recover only those overlapping positions, preserving all progress.
export function recoverCivicSave(state){
 const overlaps=(x,z,y,r)=>civicCraftPlan().solids.some(b=>{
  if(y+1.5<b.y||y>b.y+b.h)return false;
  const dx=Math.max(Math.abs(x-b.x)-b.w/2,0),dz=Math.max(Math.abs(z-b.z)-b.d/2,0);
  return dx*dx+dz*dz<r*r;
 });
 let occupiedRecovered=false;
 for(const [i,v]of (state.vehicles||[]).entries())if(v&&overlaps(v.x,v.z,civicSurface(v.x,v.z)??14,1.5)){
  v.x=772;v.z=90+i*8;v.angle=0;
  if(state.activeVehicle===i)occupiedRecovered=true;
 }
 if(occupiedRecovered||overlaps(state.x,state.z,state.y,.42)){
  state.x=CIVIC_CAMP.x;state.z=CIVIC_CAMP.z+4;
  state.y=civicSurface(state.x,state.z);state.vy=0;state.activeVehicle=null;
 }
 return state;
}


// The tower sits on the existing seven-metre masonry core. All work is
// above the plinth and inside its footprint. Keep the open apron walkable.
export function finishClockTower(kit){
 const stone=0xb3a589,salt=0xd0c2a0,bronze=0x825d38,green=0x3a5550,dark=0x222f2e;
 const course=(y,w,h,c)=>kit.box(734,y,0,w,h,w,c,0,0);
 for(const [y,w,h,c] of [
  [16.05,8.21,.68,stone],[16.45,8.42,.17,salt],[16.72,7.89,.38,stone],
  [19.23,7.86,.38,stone],[19.47,8.13,.15,salt],[19.62,7.94,.085,green],
  [29.83,7.91,.38,stone],[30.09,8.24,.17,salt],[30.28,8.06,.14,green],
  [31.68,7.84,.28,stone],[31.91,8.19,.19,salt],[38.20,8.42,.41,stone],
  [38.52,9.15,.21,green],[40.34,9.44,.38,green],[40.58,9.74,.164,bronze]
 ])course(y,w,h,c);
 for(let f=0;f<4;f++){
  const along=f%2===0,s=f<2?1:-1;
  const block=(u,y,n,w,h,d,c)=>kit.box(734+(along?u:s*n),y,along?s*n:u,
    along?w:d,h,along?d:w,c,0,0);
  // Recessed louvres between tapered jambs, with a deep hood over each.
  for(const column of [-1,1]){
   const x=column*1.027;
   block(x,24.97,3.535,1.48,6.19,.152,dark);
   for(const side of [-1,1])block(x+side*.804,25,3.685,.17,6.65,.326,stone);
   for(let j=0;j<13;j++)block(x,22.22+j*.454,3.635,1.48,.153,.178,green);
   block(x,21.81,3.739,1.93,.253,.473,salt);
   block(x,28.16,3.68,1.91,.175,.365,stone);
   block(x,28.35,3.76,2.01,.239,.487,salt);
   block(x,28.51,3.83,2.03,.078,.56,green);
  }
  for(const side of [-1,1]){
   const u=side*3.12;
   block(u,24.6,3.605,.62,9.99,.396,stone);
   block(u,24.6,3.824,.374,9.81,.119,salt);
   block(u,35.09,3.59,.533,6.16,.34,salt);
   block(u,32.34,3.686,.73,.56,.437,stone);
   block(u,37.83,3.67,.76,.44,.477,stone);
  }
  for(let i=-4;i<=4;i++){
   block(i*.84,31,3.57,.43,.815,.17,dark);
   block(i*.84,31,3.68,.269,.703,.111,green);
   block(i*.933,38.84,4.48,.332,.52,.358,salt);
  }
 }
 for(const [r,y,h,c] of [[.54,49.81,.91,green],[.23,50.68,1.55,bronze],[.065,52.13,2.23,dark]])
  kit.add('cylinder',734,y,0,r,h,r,c);
 kit.add('sphere',734,51.13,0,.366,.366,.366,bronze);
}

export function drawCivicClock(c){
 c.save();
 c.translate(256,256);c.scale(4,4);
 const disk=(r,color)=>{c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();};
 const face=c.createRadialGradient(-9,-11,6,0,0,55);
 face.addColorStop(0,'#ffedbb');face.addColorStop(.83,'#d2bf8c');face.addColorStop(1,'#706142');
 disk(63,'#1f302e');disk(60,'#947345');disk(58,'#ddbd75');disk(56,'#283430');disk(53,face);
 c.fillStyle='#252e29';c.textAlign='center';c.textBaseline='middle';c.font='bold 11px Georgia,serif';
 const hours=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
 for(let i=0;i<60;i++){
  c.save();c.rotate(i*Math.PI/30);
  c.fillRect(i%5?-.45:-.92,-51,i%5?.9:1.84,i%5?2.39:4.06);
  if(i%5===0)c.fillText(hours[i/5],0,-39,16);
  c.restore();
 }
 c.strokeStyle='#625330';c.lineWidth=.61;c.beginPath();c.arc(0,0,30,0,Math.PI*2);c.stroke();
 for(const [a,len,w] of [[-Math.atan2(27,19),31,3.7],[Math.atan2(39,-12),46,2.46]]){
  c.save();c.rotate(a);c.beginPath();c.moveTo(-w/2,8);c.lineTo(-w,-len*.71);c.lineTo(0,-len);
  c.lineTo(w,-len*.71);c.lineTo(w/2,8);c.fill();c.restore();
 }
 disk(4.9,'#1a2727');disk(2.64,'#b58342');c.restore();
}

// Disturbed clumps along the garden edge and around existing trunks.
// No plant on the concrete paths and no change to the world RNG.
export function civicVerge(kit,rng,buildings){
 const neighbors=buildings.filter(b=>Math.abs(b.x-734)<59+b.w/2&&Math.abs(b.z)<67+b.d/2);
 const sage=[0x6e7942,0x666d38,0x626e3c,0x838145,0x929253];
 function clump(x,z,size,shape){
  if(civicSurface(x,z)!==14.475||Math.abs(x-734)<5.14||Math.abs(z)<5.14)return;
  if(z<-50&&x>732&&x<768)return;
  if(neighbors.some(b=>Math.abs(x-b.x)<b.w/2+1.28&&Math.abs(z-b.z)<b.d/2+1.28))return;
  const y=14.475-(shape==='sedge'?.013:.019);
  kit.add(shape,x,y,z,size,size*(.73+rng()*.38),size*.86,
   sage[Math.floor(rng()*sage.length)],rng()*6.28,null,shape==='fern'?4:4.02);
 }
 for(const side of [-1,1]){
  for(let i=0;i<26;i++){
   const u=(i+rng())/26-.5;
   for(const [cx,cz] of [[734+side*(55-rng()*1.7),u*125],[734+u*108,side*(63.3-rng()*1.66)]]){
    const size=.91+rng()*.93,count=2+Math.floor(rng()*6);
    for(let j=0;j<count;j++){
     const angle=j*2.4,r=Math.sqrt(j)*.76;
     clump(cx+r*Math.cos(angle),cz+r*Math.sin(angle),size*(1-.076*j),
      j%3===0?'fern':j%3===1?'sedge':'tuft');
    }
   }
  }
  // A few small seed islands creep off the margins into uncut turf.
  for(let i=0;i<25;i++){
   const x=734+side*(5.95+rng()*2.45),z=(rng()-.5)*118;
   for(let j=0;j<3;j++)clump(x+rng()*.81,z+rng()*1.37,.67+rng()*.75,j?'tuft':'sedge');
  }
  for(let i=-2;i<=2;i++)for(let j=0;j<22;j++){
   const a=j*2.4,r=.57+rng()*2.78;
   clump(734+side*44+r*Math.cos(a),i*27+r*Math.sin(a),.68+rng()*.85,j%5?'tuft':'fern');
  }
 }
}

// Keep the cast-iron standard entirely over the planting bed. The planter
// remains the contact surface, so the path beside it keeps its full width.
export function dressCivicBeds(kit,rng,lampSpots){
 const iron=0x2a403c,brass=0x9a794b;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=734+sx*25,z=sz*23,lx=x-sx*5.28,lz=z+sz*1.75;
  const post=(y,r,h,c,role=0)=>kit.add('cylinder',lx,y,lz,r,h,r,c,0,null,role);
  post(14.94,.245,.39,iron);post(15.45,.143,.69,iron);post(15.8,.181,.086,brass);
  post(16.97,.081,2.32,iron);post(18.05,.165,.14,brass);post(18.16,.32,.109,iron);
  post(18.52,.243,.615,0xffdc9d,16);post(18.87,.364,.104,iron);
  kit.add('cone',lx,19.06,lz,.42,.34,.42,iron);
  post(19.26,.063,.198,brass);
  for(const u of [-.178,.178])for(const v of [-.178,.178])
   kit.box(lx+u,18.52,lz+v,.044,.69,.044,iron);
  lampSpots.push([lx,18.34,lz,5.05,.58]);
  // Salt-tolerant foliage with irregular russet seed spikes.
  for(let i=0;i<54;i++){
   const u=(i%9-4)*1.26+(rng()-.5)*.58,v=(Math.floor(i/9)-2.5)*.73+(rng()-.5)*.43;
   if(Math.hypot(x+u-lx,z+v-lz)<.55)continue;
   const scale=.99+rng()*.83,kind=i%3===0?'fern':'sedge';
   kit.add(kind,x+u,14.735,z+v,scale,scale*(1.12+rng()*.54),scale*.86,
    [0x8d874b,0x646e39,0x445c34,0x878043][i%4],rng()*6.28,null,kind==='fern'?4:4.02);
   if(i%4===0){
    const h=.44+.29*rng();
    kit.add('cylinder',x+u,14.76+h*.5,z+v,.019,h,.019,0x67733c);
    kit.add('cone',x+u,14.78+h,z+v,.092,.254,.092,i%8?0xc58640:0xccad61);
   }
  }
 }
}
