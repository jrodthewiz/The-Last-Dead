import * as T from '../vendor/three.module.js';

// The public sign and the service-side awnings belong to one business.
// Group adjacent bays along the long street face opposite the loading alley.
export function fitShop(kit,b,name){
 const side=(b.x-413)%76===0?-1:1;
 const cloth=[0x305753,0x754033,0x46515b,0x925735,0x59423a][(b.seed>>>2)%5];
 const edge=b.x+side*b.w/2;
 const metal=0x303b39,linen=0xbdb399;
 const n=Math.floor(b.d/3.4),span=b.d/n;
 const y=b.baseY;
 const box=(u,h,out,w,t,d,c)=>kit.box(edge+out*side,y+h,b.z+u,d,t,w,c,0,0);
 for(const section of [1,n-4]){
  const u=(section+1.5)*span-b.d/2;
  const width=span*2+2.27;
  const top=3.13,drop=.46,reach=1.48;
  const angle=-side*Math.atan(drop/reach);
  const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle);
  // Folded edge and three steel brackets hold the canvas under the lintel.
  const tone=(section===1&&b.seed%3===1)?metal:cloth;
  const stripes=b.seed%3===0?17:1;
  for(let i=0;i<stripes;i++){
   const at=u-width/2+(i+.5)*width/stripes,col=i%2?linen:tone;
   kit.add('box',edge+side*(.31+reach/2),y+top-drop/2,b.z+at,Math.hypot(reach,drop),.051,width/stripes,col,0,tilt,0);
   box(at,top-drop-.09,.31+reach,width/stripes,.22,.047,col);
  }
  box(u,top-drop-.20,1.79,width,.035,.06,linen);
  box(u,top+.045,.32,width+.09,.079,.19,metal);
  box(u,top-drop-.033,1.754,width+.08,.048,.073,metal);
  for(const dz of [-.468,0,.468]){
   const z=b.z+u+dz*width;
   kit.rod([edge+.21*side,y+2.16,z],[edge+1.71*side,y+2.615,z],.032,metal);
   box(u+dz*width,2.59,.272,.091,.95,.126,metal);
  }
 }
 // Enamel lettering faces the street. The service sign attaches above
 // the sills, clear of the windows under it.
 const u=-b.d/2+span*2.475;
 const w=Math.min(7.88,span*2.42);
 box(u,3.73,.352,w+.24,.994,.159,metal);
 box(u,4.254,.38,w+.44,.084,.341,linen);
 kit.label({x:edge+.44*side,y:y+3.73,z:b.z+u,w,h:.914,text:name,large:true,colour:cloth,rotation:side*Math.PI/2});
 for(const dz of [-1,1]){
  const z=b.z+u+dz*w*.32;
  kit.rod([edge+side*.325,y+4.21,z],[edge+side*.832,y+4.53,z],.038,metal);
  kit.add('cylinder',edge+side*.82,y+4.46,z,.168,.103,.168,metal);
  kit.add('cylinder',edge+side*.82,y+4.397,z,.136,.032,.136,0xffd9a2,0,null,16);
 }
}

// The rear elevation faces the cross street. Choose whole window bays
// from its market corner. The long elevation keeps its stair and sign.
export function portCornerPlan(b){
 if(b.district!=='oldtown'||['building-54','building-55','building-78','building-79'].includes(b.id))return null;
 const side=(b.x-413)%76===0?-1:1,bays=Math.floor(b.w/3.4),step=b.w/bays;
 const count=b.seed%3===0?2:3;
 const awning={width:step*count-.46,x:b.x+side*(b.w/2-step*count/2),drop:.55,reach:1.84};
 const cornice={top:b.baseY+b.height,brackets:Math.ceil(b.w/1.42)};
 const blade=b.seed%4===1?null:{x:b.x+side*(b.w/2+1.58),z:b.z-b.d/2+.57,y:b.baseY+4.46};
 const flue=b.roof==='gable'?{x:b.x+side*(b.w*.31),z:b.z-b.d*.32}:null;
 return {side,awning,cornice,blade,flue,cloth:[0x913f32,0x234d4b,0x344759,0x765337][(b.seed>>>2)%4]};
}

export function fitPortCorner(b,emit,kit){
 const kitPlan=portCornerPlan(b);
 if(!kitPlan)return;
 const {awning,side,cloth,cornice,flue}=kitPlan;
 const wall=b.z-b.d/2,ink=0x273738,linen=0xcebb92,sand=0xae997a;
 const {width,x,reach,drop}=awning;
 const folds=Math.round(width/.46)|1;
 const band=width/folds,tilt=-Math.atan2(drop,reach);
 const edge=wall-.33-reach;
 // The raised roller and the leading bar share their exact endpoints
 // with the sloped canvas. A narrow piped valance returns at both ends.
 for(let i=0;i<folds;i++){
  const centre=x-width/2+(i+.5)*band;
  const colour=i%2===0?cloth:b.seed%2===0?linen:0x485650;
  emit(centre,b.baseY+3.18-drop/2,edge+reach/2,band,.045,Math.hypot(drop,reach),colour,tilt);
  emit(centre,b.baseY+2.50,edge,band,.274,.05,colour);
 }
 emit(x,b.baseY+2.37,edge-.004,width+.035,.044,.062,linen);
 emit(x,b.baseY+3.19,wall-.30,width+.17,.133,.24,ink);
 for(const s of [-1,0,1]){
  const u=x+s*(width*.5-.12);
  emit(u,b.baseY+2.41,edge+1.00,.043,.053,2.04,ink,.196);
  emit(u,b.baseY+2.61,edge+.04,.12,.083,.13,sand);
 }
 // The last decorative course is tucked under the soffit on both
 // roof types. Clear all upper panes down to the top window lintel.
 const {top,brackets}=cornice;
 for(const [y,h,d,c] of [[-.052,.138,.57,sand],[-.215,.17,.34,ink],[-.395,.105,.45,sand]]){
  emit(b.x,top+y,wall-.12,b.w+.56,h,d,c);
  emit(b.x+side*(b.w/2+.12),top+y,b.z,d,h,b.d+.56,c);
 }
 for(let i=0;i<brackets;i++){
  emit(b.x+b.w*((i+.5)/brackets-.5),top-.24,wall-.29,.19,.265,.195,sand);
 }
 if(flue){
  const at=(y,w,h,d,c)=>emit(flue.x,top+y,flue.z,w,h,d,c);
  at(2.01,1.04,2.25,.78,0x774735);
  at(2.88,1.16,.15,.87,0x593c31);
  at(3.16,1.26,.18,.97,sand);
  for(const dx of [-.256,.256]){
   for(const [y,r,h,c] of [[3.54,.17,.59,0x9a563d],[3.83,.208,.115,0x653a2b],[3.89,.144,.015,ink]])
    kit.add('cylinder',flue.x+dx,top+y,flue.z,r,h,r,c,0,null,0);
  }
 }
}

// A double-sided blade projects from a solid corner pier. Keep the
// backing in the same visibility tier as the lettering on the cross street.
export function shopBlade(kit,b,name){
 const plan=portCornerPlan(b);
 if(!plan?.blade)return;
 const {side,cloth,blade:{x,y,z}}=plan;
 const ink=0x273635,brass=0xbb935e;
 const box=(u,v,w,h,d,c)=>kit.box(x+side*u,y+v,z,w,h,d,c,0,0);
 box(-1.325,.44,.18,1.12,.21,ink);
 box(-.02,.85,2.95,.104,.117,ink);
 kit.rod([x-side*1.317,y+.443,z],[x-side*.47,y+.842,z],.048,ink);
 box(0,0,2.32,.906,.156,ink);
 for(const s of [-1,1]){
  box(s*.859,.638,.046,.382,.055,ink);
  box(s*.859,.788,.092,.116,.083,brass);
  box(0,s*.425,2.44,.072,.216,brass);
  box(s*1.141,0,.075,.813,.184,brass);
  kit.label({x,y,z:z+s*.086,w:2.21,h:.76,text:name,large:true,colour:cloth,rotation:s>0?0:Math.PI});
 }
}
