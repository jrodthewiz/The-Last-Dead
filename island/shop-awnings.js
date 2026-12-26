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
