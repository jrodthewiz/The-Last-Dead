// Flat forged tools are shared instances. Both profiles lie in the plane
// of the peg rail. A hole through the handle leaves the mounting peg visible.
export function serviceToolGeometries(T){
 const wrench=new T.Shape();
 wrench.moveTo(-.021,-.2).lineTo(-.019,.173).lineTo(-.062,.209)
  .lineTo(-.064,.261).lineTo(-.032,.294).lineTo(-.032,.234)
  .lineTo(.032,.234).lineTo(.032,.294).lineTo(.064,.261)
  .lineTo(.062,.209).lineTo(.019,.173).lineTo(.021,-.2);
 wrench.bezierCurveTo(.12,-.308,-.12,-.308,-.021,-.2);
 const eye=new T.Path();
 eye.absarc(0,-.242,.023,0,Math.PI*2,false);
 wrench.holes.push(eye);

 const blade=new T.Shape();
 blade.moveTo(-.08,.285).lineTo(.088,.285);
 for(let i=0;i<32;i++){
  const y=.285-i*.018,x=.088-i*.0035;
  blade.lineTo(x-.011,y-.012).lineTo(x-.0035,y-.018);
 }
 blade.lineTo(-.08,-.291).closePath();
 const extrude=(shape,depth,bevel)=>new T.ExtrudeGeometry(shape,{
  depth,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:8
 }).translate(0,0,-depth/2).scale(1,1,1/(depth+2*bevel));
 return {'service-wrench':extrude(wrench,.017,.003),'service-saw':extrude(blade,.005,.001)};
}

export function keeperToolBoard(k,x,y,z){
 const oak=0x815737,iron=0x363e40,brass=0xb09158,edge=0xb8c2bb;
 const bar=(u,h,w,t,d,c,front=d/2,finish=0)=>k.box(x+u,y+h,z+front,w,t,d,c,0,finish);
 const peg=(u,h,r=.015,depth=.105)=>k.add('dial',x+u,y+h,z+depth/2,r,r,depth,brass);
 bar(0,1.63,2.62,1.44,.09,0x413829,-.045,3);
 k.lastRole('keeper-tool-board');
 for(let i=0;i<6;i++)bar(0,1.04+i*.175,2.55,.171,.017,i%2?0x809077:0x7a876f,.0085,3);
 for(const side of [-1,1]){
  bar(side*1.281,1.63,.058,1.44,.054,oak,.027,3);
  bar(0,1.63+side*.69,2.52,.06,.054,oak,.027,3);
  for(const h of [1.02,2.24])peg(side*1.28,h,.014,.061);
 }
 k.label({x,y:y+2.144,z:z+.022,w:2.49,h:.317,text:'WESTLIGHT SERVICE',large:true,colour:0x394e47});
 bar(0,1.838,2.48,.047,.039,iron,.034);
 // Handsaw, with a slotted grip and the blade tucked under the ferrule.
 k.add('service-saw',x-.98,y+1.418,z+.061,1,1,.007,0xa7b0a8);
 for(const side of [-1,1]){
  bar(-.966+side*.104,1.776,.035,.153,.048,oak,.066,3);
  bar(-.966,1.776+side*.069,.23,.035,.048,oak,.066,3);
  peg(-.966+side*.059,1.832);
 }
 bar(-.98,1.694,.19,.038,.029,iron,.071);
 // Hammer and three graduated combination wrenches.
 bar(-.567,1.54,.052,.64,.047,0xbb7e43,.068,3);
 bar(-.567,1.285,.065,.21,.061,0x764128,.068,3);
 bar(-.567,1.831,.255,.08,.065,0x686f70,.07);
 bar(-.699,1.831,.049,.101,.082,iron,.07);
 for(const side of [-1,1])peg(-.567+side*.068,1.778);
 for(let i=0;i<3;i++){
  const u=-.231+i*.21,s=1.12-i*.174;
  k.add('service-wrench',x+u,y+1.838-.267*s,z+.071,s,s,.023,i===1?0x8b948f:edge);
  peg(u,1.838);
 }
 // The lower rail clamps the shafts just below the insulated handles.
 bar(.765,1.432,.706,.071,.072,iron,.047);
 for(let i=0;i<4;i++){
  const u=.504+.173*i,length=.298+i*.041;
  bar(u,1.432-length*.5,.021,length,.02,edge,.055);
  bar(u,1.57,.058,.218,.06,[0x8e402a,0xa48038,0x79452f,0x445858][i],.056);
  bar(u,1.487,.065,.038,.068,brass,.056);
 }
}
