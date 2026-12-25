// Coordinates in metres relative to the flat faces of the eye. The bit
// grows wider towards its cutting edge while the cheeks taper in thickness.
export function keeperToolGeometries(T){
 const head=new T.Shape();
 head.moveTo(-.039,.079).lineTo(.038,.079).lineTo(.043,-.008);
 head.quadraticCurveTo(.046,-.074,.071,-.131);
 head.quadraticCurveTo(-.008,-.161,-.098,-.129);
 head.quadraticCurveTo(-.029,-.053,-.036,-.014);
 head.closePath();
 const steel=new T.ExtrudeGeometry(head,{depth:.038,bevelSegments:2,bevelThickness:.004,bevelSize:.003,curveSegments:7});
 steel.translate(0,0,-.019).rotateX(-Math.PI/2);
 const p=steel.attributes.position;
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i),t=Math.max(0,Math.min(1,(z-.040)/.093));
  p.setY(i,p.getY(i)*(1-.91*t));
 }
 steel.computeVertexNormals();

 const grip=new T.Shape();
 grip.moveTo(.029,.024).quadraticCurveTo(-.105,.031,-.264,.018);
 grip.bezierCurveTo(-.373,.008,-.489,.027,-.511,.041);
 grip.quadraticCurveTo(-.542,.047,-.538,-.019);
 grip.quadraticCurveTo(-.531,-.037,-.491,-.025);
 grip.bezierCurveTo(-.334,-.003,-.247,-.039,-.092,-.026);
 grip.lineTo(.029,-.025).closePath();
 const wood=new T.ExtrudeGeometry(grip,{depth:.021,bevelSize:.007,bevelThickness:.009,bevelSegments:3,curveSegments:8});
 wood.translate(0,0,-.0105).rotateX(-Math.PI/2);
 // The scan's long axis is V. Preserve physical grain scale along the haft.
 const pos=wood.attributes.position,uv=wood.attributes.uv;
 for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getZ(i)+pos.getY(i),.5+pos.getX(i));
 return {'hatchet-head':steel,'hatchet-haft':wood};
}

export function keeperChartTools(k,x,top,z){
 const paper=top+.008;
 k.add('cape-chart',x,top+.004,z,1.6,.008,.8,0xffffff);k.lastRole('keeper-chart');
 k.box(x-.53,paper+.005,z,.067,.01,.56,0x8c9287,-.15);k.lastRole('keeper-rule');
 k.add('room-contact',x-.53,paper+.001,z,.102,1,.63,0x242118,-.15);

 const yaw=.42,c=Math.cos(yaw),s=Math.sin(yaw);
 const place=(shape,u,v,h,w,height,d,tint,finish)=>{
  k.add(shape,x+.343+u*c+v*s,paper+h,z-.109-u*s+v*c,w,height,d,tint,yaw,finish);
 };
 place('room-contact',-.266,0,.001,.613,1,.093,0x211609);
 place('room-contact',-.005,.025,.001,.134,1,.26,0x241c14);
 place('hatchet-head',0,0,.023,1,1,1,0x535b5b,0);
 // A thin section of bare steel projects past the dark cheeks of the bit.
 place('hatchet-head',0,.006,.023,.982,.081,1,0xc6c6b7,0);
 place('hatchet-haft',0,0,.0195,1,1,1,0xa86439,3);
 // A leather guard below the steel and a brass-lined lanyard eye at the heel.
 for(let i=0;i<4;i++)place('box',-.054-i*.014,0,.021,.013,.042,.066,i%2?0x56351e:0x67402b);
 place('cylinder',-.511,-.003,.040,.012,.003,.012,0xbc914d);
 place('cylinder',-.511,-.003,.042,.0065,.002,.0065,0x21170f);
}
