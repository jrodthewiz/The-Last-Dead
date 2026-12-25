// Cast end frames have an open knee arch and a swept rear upright.
// Extrude the side profile once and share it across all six ends.
export function waitingFrameGeometry(T){
 const side=new T.Shape();
 side.moveTo(-.432,0).lineTo(-.301,0).lineTo(-.301,.026)
  .lineTo(-.32,.044).lineTo(-.274,.226)
  .bezierCurveTo(-.207,.383,.155,.384,.214,.231)
  .lineTo(.283,.043).lineTo(.26,.026).lineTo(.26,0)
  .lineTo(.39,0).lineTo(.39,.03).lineTo(.356,.049)
  .quadraticCurveTo(.268,.338,.345,.407)
  .lineTo(.345,.435).lineTo(-.372,.435)
  .quadraticCurveTo(-.416,.51,-.424,.601)
  .lineTo(-.489,1.12).lineTo(-.546,1.12)
  .lineTo(-.487,.602).quadraticCurveTo(-.389,.301,-.395,.063)
  .lineTo(-.432,.027).closePath();
 return new T.ExtrudeGeometry(side,{depth:.053,bevelSize:.004,bevelThickness:.005,bevelSegments:2,curveSegments:7})
  .translate(0,0,-.0265).rotateY(-Math.PI/2).translate(0,.004,0);
}

export function arrivalBenches(k,b,floor,solids){
 const iron=0x3f4945,wood=[0x976e4a,0x956c48,0x855a3d,0x865d41,0x996c45];
 const x=b.x+3.7;
 for(let row=0;row<3;row++){
  const z=b.z-3+row*2.2;
  // One low solid spans the seat and the steel stretchers. Keep the gaps
  // between individual boards out of the movement and pickup queries.
  solids.push({id:b.id+'-furniture',x,z:z-.045,w:2.56,d:.836,y:floor+.331,h:.167});
  for(const side of [-1,1]){
   const end=x+side*1.027;
   k.add('waiting-frame',end,floor,z,1,1,1,iron);
   k.box(end,floor+.716,z-.025,.076,.041,.614,0x835936,0,3);
   for(const dz of [-.26,.222]){
    k.box(end,floor+.576,z+dz,.037,.244,.049,iron);
   }
   for(const dz of [-.366,.325])k.add('room-contact',end,floor+.004,z+dz,.20,1,.25,0x241f1c);
  }
  for(const dz of [-.269,.27])k.box(x,floor+.385,z+dz,2.05,.108,.045,iron);
  for(let j=0;j<5;j++){
   k.box(x,floor+.468,z+(j-2)*.148,2.56,.06,.137,wood[(row+j)%5],0,3);
   k.lastRole('waiting-slat');
  }
  for(let j=0;j<4;j++){
   const height=.593+j*.151,dz=-.397-j*.019;
   k.box(x,floor+height,z+dz,2.56,.139,.061,wood[(row+4-j)%5],0,3);
   k.lastRole('waiting-back');
   for(const side of [-1,1])k.add('dial',x+side*1.027,floor+height,z+dz+.032,.012,.012,.009,0xb29358);
  }
 }
}
