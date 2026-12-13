import * as T from '../vendor/three.module.js';

// One crown per trunk. Coarse tiers carry the skyline and the shadow.
// The smaller folded sprays withdraw into the core before the draw range
// drops them. All instances in a tile keep one material and one draw.
export const SPRAY_RANGE=132;
export function shorePine(){
 const pos=[],uv=[],ao=[],sprays=[];
 function triangle(a,b,c,detail=false){
  for(const v of [a,b,c]){
   pos.push(v[0],v[1],v[2]);
   uv.push(v[0]*.12+.5,detail?-1:v[1]/14);
   ao.push(v[3]);
  }
 }
 for(let tier=0;tier<7;tier++){
  const t=tier/6,angle=2.39996*tier,h=3.65+t*7.84+.19*Math.sin(tier*2.6);
  const radius=(3.32-2.39*t)*(.93+.085*Math.sin(3.1+tier*3.7));
  const at=(a,r,rise,shade)=>[.40*t+radius*Math.cos(a)*r,h+rise,radius*Math.sin(a)*r,shade];
  const top=at(angle,.04,2.03,.86+.14*t),bottom=at(angle,0,-.65,.42);
  const ring=[];
  for(let i=0;i<6;i++){
   const a=angle+i*Math.PI/3;
   ring.push(at(a,.73+.15*Math.sin(a*4.7+tier),-.28+.4*Math.cos(3.6*a),.65+.15*t));
   // A windward gap and offset shoulders break the stacked-cone outline.
   const lee=Math.cos(a-.7);
   const length=1.02+.22*Math.sin(i*7.6+tier*1.8)+.14*lee;
   const tip=at(a+.12*lee,length,-.68+.48*Math.sin(7*a+tier*.9),.85+.15*t);
   const ridge=at(a+.06,.71,.42,.95);
   const left=at(a-.30,length*.68,-.44-.22*lee,.58),right=at(a+.24,length*.84,-.57+.28*lee,.69);
   const stem=at(a,.16,1.08,.54);
   // A darker folded underside keeps the tips visible from the path.
   const keel=at(a,.56,-.42,.43);
   sprays.push([stem,ridge,left],[stem,right,ridge],[ridge,tip,left],[ridge,right,tip],
     [keel,left,tip],[keel,tip,right]);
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
  const lobe=1+.21*Math.cos(5*x+2*y)*Math.sin(7*z-3*y)+.135*Math.sin(x*9+y*8);
  p.setXYZ(i,x*lobe+.23*y,y*lobe*.77-.15*x,z*lobe);
 }
 g.computeVertexNormals();
 return g;
}
