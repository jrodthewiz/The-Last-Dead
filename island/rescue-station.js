// Wall-mounted rescue gear and overhead fittings stay within the existing
// trim and lintel clearances. The shelter's authored solids remain authoritative.
export function fitRescueStation(k,b){
  if(b.id!=='arrival-house')return;
  const X=b.x,Y=b.baseY,Z=b.z;
  const iron=0x262e2d,oak=0x60432f,brass=0xa57c46,teal=0x2f4846;
  const box=(x,y,z,w,h,d,color,finish=0)=>k.box(X+x,Y+y,Z+z,w,h,d,color,0,finish);
  const cylinder=(x,y,z,r,h,color,finish=0)=>k.add('cylinder',X+x,Y+y,Z+z,r,h,r,color,0,null,finish);
  const rod=(a,c,r,color)=>k.rod([X+a[0],Y+a[1],Z+a[2]],[X+c[0],Y+c[1],Z+c[2]],r,color);
  const half=b.w/2-.20,front=b.d/2-.20;
  // Low painted boarding stops below the sills. Leave the full doorway.
  for(const side of [-1,1]){
    const length=half-1.65,middle=side*(1.65+length/2);
    const panels=(x,z,along,w,count)=>{
      const board=(u,y,width,height,depth,tone,finish=3)=>{
        const offset=side*depth*.5;
        if(along)box(x+u,y,z-offset,width,height,depth,tone,finish);
        else box(x-offset,y,z+u,depth,height,width,tone,finish);
      };
      board(0,.592,w,.438,.026,teal);
      board(0,.815,w,.044,.073,0x825c3a);
      board(0,.779,w,.027,.047,0x1f302f);
      for(let i=1;i<count;i++)board((i/count-.5)*w,.58,.051,.406,.043,0x415754);
    };
    panels(side*half,0,false,front*2,14);
    if(side>0)for(const end of [-1,1])panels(end*Math.abs(middle),front,true,length,6);
    else panels(0,-front,true,2*half,16);
  }
  // Weathered roof beams support the two storm lights.
  for(const z of [-4.32,-2.16,0,2.16,4.32]){
    box(0,3.114,z,half*2,.222,.164,oak,3);
    box(0,3.014,z,half*2,.039,.186,0x704c31,3);
    for(const side of [-1,1]){
      box(side*(half-.18),2.926,z,.36,.137,.191,0x493321,3);
      box(side*(half-.365),3.031,z,.033,.224,.192,iron);
    }
  }
  for(const z of [-2.16,2.16]){
    const x=z>0?3.14:-3.14;
    cylinder(x,2.986,z,.106,.038,iron);
    cylinder(x,2.867,z,.015,.207,brass);
    cylinder(x,2.718,z,.143,.105,iron);
    cylinder(x,2.66,z,.218,.036,teal);
    cylinder(x,2.633,z,.211,.018,brass);
    cylinder(x,2.53,z,.117,.185,0xffcf83,16);
    cylinder(x,2.423,z,.129,.033,iron);
    for(let j=0;j<6;j++){
      const angle=j*Math.PI/3;
      cylinder(x+.122*Math.sin(angle),2.531,z+.122*Math.cos(angle),.0065,.194,iron);
    }
  }
  // Four canvas bindings on the cork lifebuoy and a slack grab line.
  const cx=3.16,cy=1.87;
  const ring=(a,r,z)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r,z];
  box(cx,cy,front-.024,1.28,1.42,.048,0x304945,3);
  for(const sign of [-1,1]){
    box(cx+sign*.595,cy,front-.06,.046,1.40,.04,oak,3);
    box(cx,cy+sign*.672,front-.067,1.23,.049,.046,oak,3);
  }
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,c=(i+1)*Math.PI/18;
    const band=(i+1)%9<=2;
    rod(ring(a,.419,front-.147),ring(c,.419,front-.147),band?.099:.092,band?0xe3d5b5:0xbd4221);
    const rope=n=>ring(n*Math.PI/18,.52+.055*Math.sin(n*Math.PI/9)**2,front-.15);
    rod(rope(i),rope(i+1),.0135,0xb89b65);
  }
  // Dark hook plate and sun-bleached tow line on the opposite pier.
  box(-3.35,2.194,front-.027,2.01,.216,.054,oak,3);
  for(let i=-2;i<=2;i++){
    const x=-3.35+i*.398;
    box(x,2.18,front-.072,.087,.131,.04,iron);
    rod([x,2.14,front-.08],[x,2.18,front-.188],.018,brass);
    cylinder(x,2.194,front-.187,.021,.053,brass);
  }
  for(let coil=0;coil<3;coil++){
    const point=a=>[-3.36+(.154+.033*coil)*Math.sin(a),1.79+.39*Math.cos(a),front-.135-.016*coil];
    for(let j=0;j<16;j++)rod(point(j*Math.PI/8),point((j+1)*Math.PI/8),.020,0xa88b60);
  }
}
