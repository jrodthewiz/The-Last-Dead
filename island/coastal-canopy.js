import * as T from '../vendor/three.module.js';

// One crown per trunk. Coarse tiers carry the skyline and the shadow.
// The smaller folded sprays withdraw into the core before the draw range
// drops them. All instances in a tile keep one material and one draw.
export const SPRAY_RANGE=132;
// Both the opaque core and cutout needles follow the same crown. Shape is
// stable in world space, including through the overlap between detail levels.
export const pineProfile=`
 float family=fract(artHashSeed*7.13);
 float leader=smoothstep(7.,13.6,position.y);
 float shoulder=smoothstep(3.,8.,position.y)*(1.-smoothstep(8.,12.8,position.y));
 float tier=sin(position.y*1.66+artHashSeed*23.);
 float exposure=clamp((position.x-.4*position.z)*.63,-1.,1.);
 float habit=mix(.81,1.16,family)+shoulder*(.18-family*.22);
 habit+=.12*tier+.19*exposure*(2.*artHashSeed-1.);
 vec2 axis=vec2(.34*smoothstep(2.,6.8,position.y),0.);
 transformed.xz=axis+(transformed.xz-axis)*habit;
 transformed.y+=leader*(.88-1.81*family)+.24*tier*min(1.,length(position.xz));
`;
export function shorePine(){
 const pos=[],uv=[],ao=[],sprays=[];
 function triangle(a,b,c,detail=false){
  for(const v of [a,b,c]){
   pos.push(v[0],v[1],v[2]);
   uv.push(v[0]*.12+.5,detail?-1:v[1]/14);
   ao.push(v[3]);
  }
 }
 // Keep both lower fans facing down, including unusually short windward branches.
 const underside=(a,b,c)=>(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0?[a,c,b]:[a,b,c];
 for(let tier=0;tier<7;tier++){
  const t=tier/6,angle=2.39996*tier,h=3.65+t*7.84+.19*Math.sin(tier*2.6);
  const radius=(3.32-2.39*t)*(.93+.085*Math.sin(3.1+tier*3.7));
  const at=(a,r,rise,shade)=>[.40*t+radius*Math.cos(a)*r,h+rise,radius*Math.sin(a)*r,shade];
  const top=at(angle,.04,2.03,.86+.14*t),bottom=at(angle,0,-.65,.42);
  const ring=[];
  for(let i=0;i<6;i++){
   const a=angle+i*Math.PI/3+.085*Math.sin(4*i+tier);
   ring.push(at(a, .69+.19*Math.sin(a*4.7+tier),-.28+.4*Math.cos(3.6*a),.65+.15*t));
   // A windward gap and offset shoulders break the stacked-cone outline.
   const lee=Math.cos(a-.7);
   const length=1.04+.24*Math.sin(i*7.6+tier*1.8)+.18*lee-.30*(i===(tier*5+2)%6);
   const tip=at(a+.12*lee,length,-.68+.48*Math.sin(7*a+tier*.9),.85+.15*t);
   // A drooping centre shoot and two staggered fans share the same stem.
   // Reverse the lower face on each fan for a readable underside.
   const stem=at(a,.075,1.16,.44);
   const elbow=at(a,.54*length,.11+.32*Math.sin(i+tier),.82);
   const fork=at(a+.05,.47,-.55,.52);
   const wing=at(a-.22,length*.74,-.37,.55);
   const leeTip=at(a+.26,length*(.82+.13*Math.cos(a*4)),-.65+.37*lee,.96);
   const windTip=at(a-.26,length*(.89+.11*Math.sin(a*5)),-.84-.28*lee,.89);
   const palm=at(a+.18,.63*length,-.24,.57);
   sprays.push([stem,elbow,wing],[stem,palm,elbow],
     underside(fork,windTip,elbow),underside(fork,elbow,leeTip),
     [elbow,tip,wing],[elbow,palm,tip]);
  }
  for(let i=0;i<6;i++){
   const a=ring[i],b=ring[(i+1)%6];
   triangle(top,b,a);
   triangle(bottom,a,b);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.userData.coreCount=pos.length/3;
 for(const [a,b,c] of sprays)triangle(a,b,c,true);
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setAttribute('artAO',new T.Float32BufferAttribute(ao,1));
 geometry.computeVertexNormals();
 return geometry;
}

export function broadCrown(){
 const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;
 // Warp the shared positions identically along seams. Lobes catch separate
 // swaths of sky light while leaving the crown watertight.
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const lobe=1+.21*Math.cos(5*x+2*y)*Math.sin(7*z-3*y)+.16*Math.sin(x*9+y*8)+.09*Math.cos(13*z-7*x);
  p.setXYZ(i,x*lobe+.31*y,y*lobe*.92-.17*x+.09*Math.sin(7*z+4*x),z*lobe);
 }
 g.computeVertexNormals();
 return g;
}

// Fluted root flare narrows into a bent, tapered leader. All instances
// share the rings and rotate their lean toward the local crown offset.
export function coastalTrunk(){
 const g=new T.CylinderGeometry(1,1,1,8,4,true);
 const p=g.attributes.position;
 const rings=[[-.42,.58],[.83,.32],[3.9,.27],[6.1,.21],[8.3,.115]];
 for(let i=0;i<p.count;i++){
  const [height,radius]=rings[4-Math.floor(i/9)];
  const x=p.getX(i),z=p.getZ(i);
  const flare=1+(.08+.3*Math.max(0,1-height))*Math.cos(3*Math.atan2(x,z));
  const lean=.34*T.MathUtils.smoothstep(height,2,6.8);
  p.setXYZ(i,x*radius*flare+lean,height,z*radius*flare);
 }
 g.computeVertexNormals();
 return g;
}
