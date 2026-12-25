import {furnishCottage} from './home-details.js';
import {domesticProfile} from './domestic-profile.js';
import {cityInteriorPlan} from './city-interiors.js';
import {interiorContacts} from './interior-contact.js';
import {cottageTrim} from './house-shell.js';
import {keeperChartTools} from './keeper-hatchet.js';

function authoredInterior(k,b,y){
 const x=b.x,z=b.z,wood=0x6b5a43,cream=0xd7d1aa,metal=0x425c56;
 const table=(xx,zz,w,d,h=.85)=>{
  const keeper=b.id==='lightkeeper';
  k.box(xx,y+h,zz,w,.15,d,keeper?0x795638:wood,0,keeper?2.55:undefined);
  if(keeper)k.lastRole('keeper-worktop');
  for(const dx of [-w*.4,w*.4])for(const dz of [-d*.35,d*.35])k.box(xx+dx,y+h/2,zz+dz,.12,h,.12,metal);
 };
 if(b.id==='lightkeeper'){
  table(x-3,z-3,4,1.4);k.box(x-3,y+1.08,z-3,1.1,.32,.75,metal);for(let j=0;j<4;j++)k.add('cylinder',x-3.35+j*.22,y+1.28,z-3,.055,.06,.055,cream);
  for(let i=0;i<3;i++){const xx=x+2+i*.6;k.add('cylinder',xx,y+1,z-4,.17,1.7,.17,0x7f8b68);k.box(xx,y+1.9,z-4,.45,.15,.45,cream);}
  k.box(x+3,y+1.5,z-5.7,4,2,.12,0x525e46);
  k.label({x:x+3,y:y+2.27,z:z-5.62,w:3.7,h:.48,text:'WESTLIGHT SERVICE',large:true,colour:0x394e47});
  const tools=[
   [-1.4,.72,1.34,0x8d9e96],[-.73,.34,1.56,0xbd9b67],
   [-.05,.18,1.28,0x94a39a],[.63,.48,1.6,0x9a7052],[1.31,.25,1.35,0x8e9f8d],
  ];
  for(const [dx,width,height,color] of tools){
   k.box(x+3+dx,y+height,z-5.58,.09,.76,.06,color);
   k.box(x+3+dx,y+height+.32,z-5.55,width,.14,.08,color);
  }
  table(x+3,z,2.3,1.1);keeperChartTools(k,x+3,y+.925,z);
  // The keeper lived here as well as tending the beacon. A narrow cot stays
  // against the side wall, clear of the supply/fuse and workshop approaches.
  k.box(x-4.9,y+.35,z+1,1.7,.55,3.1,wood);k.box(x-4.9,y+.70,z+1,1.66,.18,3,cream);
  k.box(x-4.9,y+.84,z+1.3,1.67,.12,2.25,0x7f8b68);k.box(x-4.9,y+.86,z-.08,1.25,.19,.55,cream);
  k.box(x-4.9,y+.80,z-.6,1.8,1.2,.12,wood);
  k.box(x-4.9,y+.4,z+3.45,1.8,.8,.7,wood);k.box(x-4.9,y+.85,z+3.45,1.6,.08,.6,cream);
  return true;
 }
 if(b.id==='clinic'){
  for(const side of [-1,1])for(let j=0;j<3;j++){const xx=x+side*8,zz=z-5+j*4;k.box(xx,y+.66,zz,2.3,.26,3.2,0x7b8b78);k.box(xx,y+.9,zz,2.2,.2,3.1,cream);k.box(xx,y+1.08,zz-1,1.6,.18,.6,0xaab6a0);for(const dx of [-1,1])for(const dz of [-1.3,1.3])k.box(xx+dx,y+.3,zz+dz,.08,.6,.08,metal);k.rod([xx+1.5,y,zz],[xx+1.5,y+2.2,zz],.04,metal);k.box(xx+1.4,y+1.9,zz,.3,.5,.12,0x91a89c);}
  table(x,z-6,4,1.4);k.box(x,y+1.13,z-6,1.3,.45,.8,0xc1c8aa);k.box(x,y+1.37,z-6,.14,.02,.55,0x975c49);k.box(x,y+1.37,z-6,.55,.02,.14,0x975c49);
  for(const side of [-1,1])k.box(x+side*4.5,y+1.2,z-3,.10,2.3,5,0x799686);return true;
 }
 if(b.id==='arrival-house'){
  table(x-3,z-3,4,1.6);for(let i=0;i<4;i++)k.box(x-4+i*.7,y+.96,z-3,.5,.035,.7,i%2?cream:0xa7b295);
  k.box(x,y+1.7,z-6.25,4,2,.12,0x516b5a);k.box(x,y+1.7,z-6.16,3.5,1.5,.025,0xb8b88f);k.box(x,y+1.7,z-6.13,.1,1.2,.02,0x616f57);k.box(x,y+1.7,z-6.13,3,.06,.02,0x616f57);
  k.label({x,y:y+2.46,z:z-6.10,w:3.5,h:.49,text:'EVACUATION BOARD',large:true,colour:0x425d51});
  // Pinned slips sit inside the existing grid and leave the board frame readable.
  for(const [dx,dy,color] of [[-1.1,1.4,cream],[-.55,1.89,0xa6b18a],[.53,1.44,0xbfa575],[1.07,1.81,cream]]){
   k.box(x+dx,y+dy,z-6.10,.35,.29,.025,color);
   k.box(x+dx,y+dy+.085,z-6.08,.23,.022,.009,metal);
  }
  for(let i=0;i<3;i++){const xx=x+3.7,zz=z-3+i*2.2;k.box(xx,y+.48,zz,2.6,.2,1.1,0x988160);for(const dx of [-1,1])k.box(xx+dx,y+.23,zz,.1,.46,.7,metal);k.box(xx,y+.95,zz-.47,2.6,.8,.12,wood);}
  for(let j=0;j<3;j++)k.box(x-5,y+.4+j*.65,z+2,1.6,.55,1.3,j%2?0x788464:0xa59873);return true;
 }
 return false;
}

// Primitive records are shared by the renderer and movement. Small tabletop
// objects never acquire a floor-to-ceiling proxy; solid furniture does.
export function interiorPlan(b){
 if(b.cityInterior)return cityInteriorPlan(b);
 const pieces=[],solids=[],floor=b.baseY+.2;
 const k={label(label){pieces.push({shape:'label',...label});},box(x,y,z,w,h,d,color,rotation=0,finish){pieces.push({shape:'box',x,y,z,w,h,d,color,rotation,finish});},add(shape,x,y,z,w,h,d,color,rotation=0,finish){pieces.push({shape,x,y,z,w,h,d,color,rotation,finish});},rod(a,c,r,color){pieces.push({shape:'rod',a,c,r,color});},lastRole(role){pieces.at(-1).role=role;}};
 const solid=(name,x,z,w,d,h,bottom=0)=>solids.push({id:b.id+'-'+name,x:b.x+x,z:b.z+z,w,d,y:floor+bottom,h});
 if(authoredInterior(k,b,floor)){
  // Existing landmark furniture remains authored; collision uses its actual
  // visible volumes so the bed aisles and supply approaches stay open.
  for(const p of pieces)if(p.shape==='box'&&((p.h>=.12&&p.w>.45&&p.d>.45)||(p.h>1&&Math.min(p.w,p.d)>.075&&Math.max(p.w,p.d)>1)))solids.push({id:b.id+'-furniture',x:p.x,z:p.z,w:p.w,d:p.d,y:p.y-p.h/2,h:p.h});
  return {pieces,solids,kind:b.id};
 }
 const wood=0x96856a,dark=0x535a4d,metal=0x425c56,linen=0xc1b797,green=domesticProfile(b)?.colour||0x84927b,clay=0xb38a68;
 const box=(x,y,z,w,h,d,c,finish)=>k.box(b.x+x,floor+y,b.z+z,w,h,d,c,0,finish);
 const table=(name,x,z,w=2.8,d=1.4)=>{box(x,.84,z,w,.15,d,wood);for(const dx of [-w*.4,w*.4])for(const dz of [-d*.35,d*.35])box(x+dx,.4,z+dz,.13,.8,.13,dark);solid(name,x,z,w,d,.92);};
 const shelf=(x,z,w=2.7)=>{
  for(const dx of [-w/2,w/2])box(x+dx,1.13,z,.14,2.26,.65,dark);
  box(x,1.13,z-.31,w,2.20,.045,0x817b60);
  const household=domesticProfile(b);
  for(let j=0;j<3;j++){
   const deck=.3+j*.7;box(x,deck,z,w,.12,.65,wood);
   if(!household){for(let i=0;i<4;i++)box(x-w*.36+i*w*.23,deck+.23,z,.3,.34,.38,(i+j)%2?linen:green);continue;}
   // Broad silhouettes survive the console image: preserve shelf space and
   // explain each household with crockery, folded linen, medicine or tools.
   for(let i=0;i<3;i++){
    const xx=x+(i-1)*w*.28,base=deck+.06,kind=household.kind;
    if(kind==='linen'){
     for(let fold=0;fold<2+(i+j)%2;fold++){
      box(xx,base+.05+fold*.10,z,.48-fold*.025,.09,.43,fold%2?linen:green);k.lastRole('shelf-folded-linen');
      box(xx,base+.092+fold*.10,z+.219,.42-fold*.025,.012,.015,wood);
     }
    }else if(kind==='remedies'){
     const h=.25+((i+j)%3)*.055,r=.10+(j===0?.02:0);
     k.add('cylinder',b.x+xx,floor+base+h/2,b.z+z,r,h,r,(i+j)%2?0x698a7b:0x9c775d);k.lastRole('shelf-apothecary-bottle');
     k.add('cylinder',b.x+xx,floor+base+h+.025,b.z+z,r*.64,.05,r*.64,linen);
     box(xx,base+h*.48,z+r+.006,r*1.25,h*.45,.018,linen);
     if(j===0)box(xx,base+.022,z+.16,.38,.035,.32,linen);
    }else if(kind==='pantry'){
     const r=j===1?.18:.14,h=j===1?.31:.27;
     k.add('cylinder',b.x+xx,floor+base+h/2,b.z+z,r,h,r,j===1?clay:0x748469);k.lastRole('shelf-preserving-crock');
     k.add('cylinder',b.x+xx,floor+base+h+.018,b.z+z,r*1.08,.035,r*1.08,linen);
     box(xx,base+h*.55,z+r,.16,.105,.018,linen);
    }else{
     box(xx,base+.13,z,.48,.25,.42,green);k.lastRole('shelf-workshop-tin');
     box(xx,base+.27,z,.51,.035,.45,metal);box(xx,base+.14,z+.219,.20,.095,.018,linen);
     if(j===0){box(xx,base+.32,z,.30,.06,.065,wood);box(xx+.12,base+.33,z,.08,.09,.22,metal);}
    }
   }
  }
  box(x,2.25,z+.02,w+.18,.12,.73,wood);k.lastRole('shelf-cornice');
  solid('shelf',x,z+.02,w+.18,.73,2.31);
 };
 const bed=(x,z)=>{
  for(const dx of [-.85,.85]){box(x+dx,.41,z,.14,.25,3.05,wood);for(const dz of [-1.32,1.32])box(x+dx,.25,z+dz,.18,.5,.18,dark);}
  for(const dz of [-1.40,1.40])box(x,.41,z+dz,1.78,.25,.13,wood);
  box(x,.52,z,1.78,.08,2.85,dark);box(x,.64,z,1.94,.2,3,linen);
  box(x,.79,z+.2,1.95,.13,2.4,green);box(x,.88,z+.90,1.95,.055,.42,green);
  box(x,.913,z+1.06,1.91,.012,.035,linen);box(x,.83,z-1.08,1.4,.2,.55,linen);
  box(x,.65,z-1.62,2.1,1.1,.13,wood);for(const dx of [-.94,.94])box(x+dx,.63,z-1.62,.17,1.26,.18,dark);
  solid('bed',x,z,2,3.1,.92);solid('bed-headboard',x,z-1.62,2.1,.18,1.26);
 };
 const stove=(x,z)=>{
  box(x,.035,z,1.30,.06,1.22,0x777b69);k.lastRole('stove-hearth');
  for(const dx of [-.33,.33])for(const dz of [-.30,.30])box(x+dx,.14,z+dz,.10,.23,.10,dark);
  box(x,.63,z,.9,.94,.85,dark);box(x,1.12,z,.96,.07,.91,metal);
  box(x,.69,z+.44,.62,.49,.055,metal);box(x,.69,z+.475,.51,.38,.025,0x303f39);
  box(x+.22,.71,z+.50,.045,.05,.10,wood);
  for(const dz of [-.18,.18])box(x-.30,.69+dz,z+.49,.07,.10,.055,dark);
  box(x,.30,z+.45,.47,.075,.04,metal);
  // Finish the flue inside its collar, flush with the ceiling underside.
  box(x,2.02,z-.18,.22,1.96,.22,dark);k.lastRole('stove-flue');
  box(x,3.00,z-.18,.38,.08,.38,metal);k.lastRole('stove-ceiling-collar');
  k.add('cylinder',b.x+x,floor+1.25,b.z+z+.18,.24,.18,.24,clay);
  k.add('cylinder',b.x+x,floor+1.352,b.z+z+.18,.25,.035,.25,metal);k.lastRole('stove-kettle-lid');
  k.add('cylinder',b.x+x,floor+1.39,b.z+z+.18,.055,.055,.055,wood);
  k.rod([b.x+x-.19,floor+1.29,b.z+z+.18],[b.x+x-.16,floor+1.58,b.z+z+.18],.025,metal);
  k.rod([b.x+x-.16,floor+1.58,b.z+z+.18],[b.x+x+.16,floor+1.58,b.z+z+.18],.025,wood);
  k.rod([b.x+x+.16,floor+1.58,b.z+z+.18],[b.x+x+.19,floor+1.29,b.z+z+.18],.025,metal);
  k.rod([b.x+x+.18,floor+1.22,b.z+z+.18],[b.x+x+.35,floor+1.39,b.z+z+.18],.055,clay);k.lastRole('stove-kettle-spout');
  solid('stove',x,z,1,.95,3.06);
 };
 const boat=b.id==='building-7',garden=b.id==='building-8',village=b.district==='village';
 if(village){
  const side=boat||garden?1:b.seed%2?-1:1,bedX=side*(b.w/2-2),back=-b.d/2+2.4;
  bed(bedX,back);shelf(-side*(b.w/2-2),-b.d/2+.8,2.6);
  // Keep the central entry and both original pickup positions clear.
  table('work-table',-side*3,-2.6,boat?3.9:2.8,1.45);stove(b.w/2-1.2,b.d/2-2);
  box(0,.025,1,3.1,.035,3,garden?0x8d956e:0x9c8060);
  table('washstand',-b.w/2+1.4,b.d/2-2.5,1.65,.85);
  const washX=-b.w/2+1.4,washZ=b.d/2-2.5;
  k.add('basin',b.x+washX,floor+1.03,b.z+washZ,.48,.23,.32,linen);k.lastRole('wash-basin');
  k.add('cylinder',b.x+washX,floor+.982,b.z+washZ,.295,.008,.195,0x81968b);k.lastRole('wash-basin-bottom');
  box(washX+.59,.938,washZ+.28,.28,.035,.34,green);
  box(washX+.59,.825,washZ+.44,.28,.22,.025,green);k.lastRole('hanging-washcloth');
  box(washX+.59,.746,washZ+.457,.27,.025,.010,linen);
  if(boat){
   box(1.2,1.28,-b.d/2+2.5,.16,2.56,4.7,0xa8a488);solid('sleeping-partition',1.2,-b.d/2+2.5,.16,4.7,2.56);
   box(-3,.95,-2.6,3.6,.035,1.35,linen);
   // Open hull ribs and continuous gunwales read as boat repair from the
   // doorway. Replace the old solid lump; keep the same worktable footprint.
   const frames=[[-1.18,.035,.22],[-.78,.33,.35],[0,.46,.39],[.78,.33,.35],[1.18,.035,.22]];
   for(const [xx,half,h]of frames)for(const side of [-1,1]){
    k.rod([b.x-3+xx,floor+1.01,b.z-2.6],[b.x-3+xx,floor+1.01+h,b.z-2.6+side*half],.033,dark);k.lastRole('boatwright-hull-rib');
   }
   k.rod([b.x-4.18,floor+1.01,b.z-2.6],[b.x-1.82,floor+1.01,b.z-2.6],.045,wood);
   for(let i=0;i<frames.length-1;i++)for(const side of [-1,1])for(const level of [.56,1]){
    const a=frames[i],c=frames[i+1];k.rod([b.x-3+a[0],floor+1.01+a[2]*level,b.z-2.6+side*a[1]*level],[b.x-3+c[0],floor+1.01+c[2]*level,b.z-2.6+side*c[1]*level],level===1?.05:.035,wood);k.lastRole('boatwright-gunwale');
   }
   for(let i=0;i<3;i++)box(-b.w/2+.65,.7+i*.35,0,.18,.19,3.3,wood);
   solid('timber-rack',-b.w/2+.65,0,.5,3.5,1.6);
   box(-3.9,1.07,-2.9,.6,.13,.15,clay);
  }else if(garden){
   box(1.3,1.2,-b.d/2+2.4,.12,2.4,4.3,0xa6b09a);solid('sleeping-screen',1.3,-b.d/2+2.4,.12,4.3,2.4);
   box(-3,.95,-2.6,2.65,.035,1.3,0xb3a17d);
   for(let i=0;i<3;i++){k.add('cylinder',b.x-3.75+i*.6,floor+1.08,b.z-2.6,.22,.35,.22,i===1?green:clay);box(-3.75+i*.6,1.28,-2.6,.23,.05,.23,linen);}
   box(-2.2,1,-2.6,.4,.08,.6,linen);box(b.w/2-2,.35,1,1.4,.7,1,wood);solid('harvest-crate',b.w/2-2,1,1.4,1,.7);
   for(let i=0;i<5;i++)k.add('rock',b.x+b.w/2-2+(i%3-.9)*.3,floor+.8,b.z+.8+Math.floor(i/3)*.3,.26,.22,.26,green);
  }
  furnishCottage(k,b,floor,solid,{side,workX:-side*3,special:boat||garden});
 }else{
  const kind=b.id==='building-54'?'bookshop':b.id==='building-78'?'networkshop':b.id==='building-87'?'chandlery':b.seed%2?'storeroom':'shop';
  table('counter',-4,3,5,1.4);box(-5.2,1.08,3,.6,.4,.6,dark);
  const bayCount=Math.floor((b.d-9)/4.8),baySpacing=(b.d-9)/bayCount;
  const bookColours=[0x7a4a42,0x455a4c,0x3e4d5c,0x988157,0xaa9f82,0x594637,0x556b65,0x68505d,0x83523f,0x4b4a3c];
  const bookLabels=[0xb5a988,0xc0b290,0x8e805f];
  const bookBands=[0x3a2f28,0x6f5a3e,0x2f3a36,0x5b3330];
  for(const side of [-1,1])for(let bay=0;bay<bayCount;bay++){
   const x=side*(b.w/2-.85),z=-b.d/2+2.6+bay*baySpacing;
   if(kind==='bookshop'){
    const shelfWood=0x766047,shelfTrim=0x6a533b,shelfBack=0x35322b,shelfKick=0x28231d;
    const rnd=n=>{const s=Math.sin(b.seed*.013+side*11.7+bay*17.3+n*3.77)*43758.5453;return s-Math.floor(s);};
    let seed=1;
    box(x+side*.32,1.10,z,.06,2.20,2.48,shelfBack,2.55);
    for(const end of [-1,1])box(x,1.10,z+end*1.2,.72,2.20,.10,shelfWood,2.55);
    box(x,1.09,z,.04,2.02,2.34,shelfBack,2.55);
    box(x,.08,z,.66,.16,2.36,shelfTrim,2.55);
    box(x-side*.335,.05,z,.03,.10,2.28,shelfKick,2.55);
    const deckTops=[.16,.63,1.10,1.57];
    for(let di=0;di<deckTops.length;di++){
     const yy=deckTops[di];
     box(x,yy-.0325,z,.70,.065,2.30,shelfWood,2.55);
     box(x-side*.345,yy-.085,z,.022,.03,2.28,shelfKick,2.55);
     pieces.push({shape:'room-contact',role:'bookshop-shelf-contact',x:b.x+x-side*.17,y:floor+yy+.002,z:b.z+z,w:.34,h:1,d:2.28,color:0x292b24});
     const groups=3+Math.floor(rnd(seed++)*2);
     let cursor=-1.12;
     for(let gi=0;gi<groups&&cursor<1.08;gi++){
      const count=3+Math.floor(rnd(seed++)*4),baseCol=bookColours[Math.floor(rnd(seed++)*bookColours.length)],altCol=bookColours[Math.floor(rnd(seed++)*bookColours.length)];
      for(let j=0;j<count&&cursor<1.11;j++){
       const thick=.038+rnd(seed++)*.034;
       if(cursor+thick>1.13)break;
       const firstBook=di===0&&gi===0&&j===0,h=.25+rnd(seed++)*.135,depth=.22+rnd(seed++)*.05,front=.31+(rnd(seed++)-.5)*.018,col=rnd(seed++)<.68?baseCol:altCol,zc=z+cursor+thick/2;
       box(x-side*(front-depth/2),yy+h/2,zc,depth,h,thick,col,2.7);
       if(firstBook||rnd(seed++)<.34){
        if(firstBook||rnd(seed++)<.58){
         box(x-side*(front+.006),yy+h*(.60+rnd(seed++)*.12),zc,.012,Math.min(.10,h*.24),thick*.78,bookLabels[Math.floor(rnd(seed++)*bookLabels.length)],2.8);
         k.lastRole('shop-stock-label');
        }else{
         const band=bookBands[Math.floor(rnd(seed++)*bookBands.length)];
         for(const f of [.78,.88])box(x-side*(front+.005),yy+h*f,zc,.010,.018,thick*.9,band,2.8);
        }
       }
       cursor+=thick+.004;
      }
      cursor+=.08+rnd(seed++)*.14;
     }
    }
    box(x-side*.015,2.145,z,.78,.11,2.54,shelfTrim,2.55);
    solid(`stock-shelf-${side}-${bay}`,x,z,.74,2.48,2.20);
    continue;
   }
   const rack=(role,inset,y,along,depth,h,width,color,finish)=>{
    box(x-side*inset,y,z+along,depth,h,width,color,finish);k.lastRole(role);
   };
   // Rotate the decks and stock to face the aisle. Leave gaps on the
   // shelves and between runs so the wall and windows still read.
   rack('stock-shelf-back',-.32,1.10,0,.08,2.20,2.48,dark,3);
   for(const end of [-1,1])rack('stock-shelf-upright',0,1.10,end*1.2,.72,2.20,.10,wood,3);
   for(let deck=0;deck<3;deck++){
    const y=.30+deck*.69;
    rack('stock-shelf-deck',0,y,0,.72,.10,2.48,wood,3);
    for(let slot=0;slot<3;slot++){
     const stock=(b.seed+bay*3+deck+slot*2+(side>0?2:0))%7;
     if(stock===0)continue;
     const along=(slot-1)*.72+(stock%3-1)*.05;
     const w=kind==='bookshop'?.43:.44+stock%3*.05;
     const h=kind==='chandlery'?.23+stock%3*.07:.26+stock%3*.09;
     const color=[linen,green,clay,dark][stock%4];
     rack('shop-stock',.035,y+.05+h/2,along,.43,h,w,color);
     if(stock>2)rack('shop-stock-label',.256,y+.08+h*.46,along,.016,.09,w*.57,linen);
    }
   }
   solid(`stock-shelf-${side}-${bay}`,x,z,.74,2.48,2.20);
  }
  if(kind==='bookshop'){
   table('reading-table',3,-3,3,1.6);
   for(let j=0;j<3;j++){
    const bx=2.18+j*.72,bz=-3+(j-1)*.12;
    let sy=.915;
    const layers=2+(j%2),baseCol=bookColours[(j+1)%bookColours.length],altCol=bookColours[(j+4)%bookColours.length];
    for(let l=0;l<layers;l++){
     const bh=.045+((j+l)%2)*.012;
     box(bx,sy+bh/2,bz,.38-l*.035,bh,.29+l*.018,l===layers-1?altCol:baseCol,2.7);
     if(l===layers-1)box(bx-.02,sy+bh+.005,bz,.12,.010,.14,bookLabels[j%bookLabels.length],2.8);
     sy+=bh+.003;
    }
   }
   const zz=b.d/2-5.5;solid('browsing-island',4,zz,1.5,4.1,1.85);
   const islWood=0x776048,islCore=0x3f362c,islTrim=0x6b533b,islKick=0x29231d,islTop=0x7d664c;
   const islRnd=n=>{const s=Math.sin(b.seed*.017+n*4.19)*24634.6345;return s-Math.floor(s);};
   let iseed=1;
   box(4,.92,zz,.80,1.62,3.90,islCore,2.55);
   for(const dz of [-1.94,1.94])box(4,.92,zz+dz,1.44,1.62,.10,islWood,2.55);
   box(4,.07,zz,1.50,.14,4.02,islTrim,2.55);
   for(const side of [-1,1])box(4+side*.735,.055,zz,.025,.09,3.86,islKick,2.55);
   const islTops=[.16,.66,1.16];
   for(const yy of islTops){
    box(4,yy-.03,zz,1.44,.06,3.88,islWood,2.55);
    for(const side of [-1,1]){
     box(4+side*.716,yy-.085,zz,.024,.03,3.84,islKick,2.55);
     pieces.push({shape:'room-contact',role:'bookshop-island-contact',x:b.x+4+side*.52,y:floor+yy+.002,z:b.z+zz,w:.34,h:1,d:3.82,color:0x292b24});
     const groups=5+Math.floor(islRnd(iseed++)*2);
     for(let gi=0;gi<groups;gi++){
      let cursor=-1.84+gi*(3.65/groups)+islRnd(iseed++)*.042;
      const count=3+Math.floor(islRnd(iseed++)*4),baseCol=bookColours[Math.floor(islRnd(iseed++)*bookColours.length)],altCol=bookColours[Math.floor(islRnd(iseed++)*bookColours.length)];
      for(let j=0;j<count&&cursor<1.90;j++){
       const thick=.052+islRnd(iseed++)*.034;
       if(cursor+thick>1.94)break;
       const h=.255+islRnd(iseed++)*.151,depth=.20+islRnd(iseed++)*.05,front=.69+(islRnd(iseed++)-.5)*.018,col=islRnd(iseed++)<.70?baseCol:altCol,zc=zz+cursor+thick/2,xc=4+side*(front-depth/2);
       box(xc,yy+h/2,zc,depth,h,thick,col,2.7);
       if(islRnd(iseed++)<.36){
        if(islRnd(iseed++)<.56)box(4+side*(front+.006),yy+h*(.60+islRnd(iseed++)*.12),zc,.012,Math.min(.095,h*.24),thick*.78,bookLabels[Math.floor(islRnd(iseed++)*bookLabels.length)],2.8);
        else{
         const band=bookBands[Math.floor(islRnd(iseed++)*bookBands.length)];
         for(const f of [.78,.88])box(4+side*(front+.005),yy+h*f,zc,.010,.018,thick*.9,band,2.8);
        }
       }
       cursor+=thick+.004;
      }
     }
    }
   }
   box(4,1.79,zz,1.54,.12,4.04,islTop,2.55);
   pieces.push({shape:'room-contact',role:'bookshop-island-contact',x:b.x+4,y:floor+.004,z:b.z+zz,w:2.08,h:1,d:4.68,color:0x292b24});
  }
  else {
   const packingZ=kind==='chandlery'?8:-4;
   table('packing-table',3,packingZ,3.8,1.6);
   if(kind==='chandlery'){
    box(3,.94,packingZ,3.1,.035,1.35,linen);k.lastRole('chandlery-sailcloth');
    for(const xx of [2.05,4.02])for(let strand=0;strand<3;strand++)for(let j=0;j<12;j++){
     const r=.22+strand*.045,a=j*Math.PI/6,c=(j+1)*Math.PI/6;
     k.rod([b.x+xx+Math.cos(a)*r,floor+.99,b.z+packingZ+Math.sin(a)*r],[b.x+xx+Math.cos(c)*r,floor+.99,b.z+packingZ+Math.sin(c)*r],.022,clay);k.lastRole('chandlery-rope');
    }
    box(3.1,.99,packingZ,.62,.08,.83,green);box(3.1,1.04,packingZ,.54,.025,.76,linen);k.lastRole('chandlery-manifest');
    const displayZ=b.d/2-7.5;
    box(-3.2,.14,displayZ,3.4,.28,2.1,wood);solid('sail-display',-3.2,displayZ,3.4,2.1,1.35);
    for(const dx of [-1,0,1]){box(-3.2+dx,.43,displayZ+.38,.84,.32,1.05,linen);box(-3.2+dx,.61,displayZ+.38,.65,.035,.98,dark);}
    for(const dx of [-1.35,1.35])box(-3.2+dx,.78,displayZ-.7,.10,1.2,.10,dark);
    box(-3.2,1.32,displayZ-.7,2.8,.12,.12,wood);box(-3.2,.94,displayZ-.7,2.5,.64,.08,linen);k.lastRole('chandlery-sail-display');
    k.add('cylinder',b.x-3.3,floor+1.01,b.z+3,.21,.08,.21,0xb5a46f);k.lastRole('chandlery-compass');
    k.rod([b.x-3.42,floor+1.06,b.z+3],[b.x-3.18,floor+1.06,b.z+3],.014,dark);
   }else for(let j=0;j<3;j++)box(2+j*.8,1.12,-4,.55,.4,.7,j%2?green:clay);
  }
 }
 return {pieces,solids,kind:boat?'boatwright-house':garden?'garden-house':village?'home':b.id==='building-87'?'chandlery':'shop'};
}

// The skirting, tie bars and shallow drawers all fit within the worktop.
// Draw them with the existing room instances, outside the movement/loot plan.
function keeperBenchDetails(kit,{x,y,z,w,h,d},floor){
 const legX=w*.4,legZ=d*.35,underside=y-h/2;
 const iron=0x3c514e,foot=0x282e2b,oak=2.55;
 for(const side of [-1,1]){
  const end=x+side*legX;
  kit.box(end,underside-.069,z,.098,.138,legZ*2,iron);
  kit.box(end,floor+.215,z,.073,.086,legZ*2,iron);
  for(const edge of [-1,1]){
   kit.box(end,floor+.026,z+edge*legZ,.166,.052,.164,foot);
  }
  // Exposed hardwood lips catch the window light on both long edges.
  kit.box(x,y+.031,z+side*(d*.5-.005),w-.018,.061,.024,0x976e47,0,oak);
 }
 kit.box(x,floor+.215,z-legZ,legX*2,.084,.068,iron);
 kit.box(x,underside-.064,z-legZ,legX*2,.128,.086,iron);
 const span=legX*2-.12,face=z+legZ+.018,count=w>3?4:2;
 kit.box(x,underside-.103,face-.18,span,.206,.354,0x302b23);
 for(let i=0;i<count;i++){
  const cx=x-span/2+(i+.5)*span/count;
  kit.box(cx,underside-.103,face,span/count-.021,.172,.037,i%2?0x865e3d:0x916b49,0,oak);
  for(const sign of [-1,1])kit.box(cx+sign*.087,underside-.105,face+.038,.026,.042,.047,foot);
  kit.box(cx,underside-.105,face+.062,.20,.025,.025,0xad8655);
 }
}

export function compilePieces(kit,pieces){for(const p of pieces){if(p.shape==='label')kit.label(p);else if(p.shape==='rod')kit.rod(p.a,p.c,p.r,p.color);else kit.add(p.shape,p.x,p.y,p.z,p.w,p.h,p.d,p.color,p.rotation||0,null,p.finish);}}
export function buildInterior(kit,b){
 const plan=interiorPlan(b);
 compilePieces(kit,plan.pieces);
 compilePieces(kit,cottageTrim(b));
 if(b.id==='lightkeeper')for(const p of plan.pieces)if(p.role==='keeper-worktop')keeperBenchDetails(kit,p,b.baseY+.2);
 compilePieces(kit,interiorContacts(b,plan));
}

