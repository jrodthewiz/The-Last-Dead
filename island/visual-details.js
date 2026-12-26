import * as T from '../vendor/three.module.js';
import {random,terrainHeight,roadAt,ROADS} from './data.js';
import {reservedPlace} from './places.js';
import {settlementReserved,FRONTAGES} from './settlement-plan.js';
import {accessReserved} from './access-plan.js';

function fernGeometry(){
 const points=[],tri=(a,b,c)=>points.push(...a,...b,...c,...c,...b,...a);
 // The textured tips carry the leaflets. Keep only a curved, folded
 // spine behind each spray so dense banks stay cheap in the distance.
 for(let j=0;j<7;j++){
  const a=j*2.39996,dx=Math.cos(a),dz=Math.sin(a),length=.40+(j%3)*.06;
  const at=(t,side=0)=>[dx*t*length-dz*side,Math.sin(t*2.45)*.28*(1-t*.22),dz*t*length+dx*side];
  for(const side of [-1,1]){
  const edge=at(.54,side*(.012+.004*(j%3)));
   tri(at(0),edge,at(.58));
   tri(at(.58),edge,at(1));
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g;
}

function tuftGeometry(){
 // R60 grass clumps: compact upright clustered blades with tight root spread
 // (never wide flat radiating spider legs) so tufts grow out of the meadow.
 const p=[];
 for(let i=0;i<10;i++){
  const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),r=(i%5)*.055,h=.16+(i%6)*.054,w=.014+(i%3)*.003;
  const lean=.068+(i%3)*.062;
  const a0=[dx*r-dz*w,0,dz*r+dx*w],b=[dx*r+dz*w,0,dz*r-dx*w],c=[dx*(r+lean)+.11*h,h,dz*(r+lean)-.22*h];
  p.push(...a0,...b,...c,...c,...b,...a0);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
}

// Each patch is one instance. Long seed stems rise through a bed of
// shorter, wind-combed blades. Keep both faces visible from either lane.
export function meadowPatch(){
 const points=[],uv=[],rng=random(9347);
 function face(a,b,c){
  for(const [x,y,z,u,v] of [a,b,c,c,b,a]){
   points.push(x,y,z);
   uv.push(u,v);
  }
 }
 for(let i=0;i<56;i++){
  const a=i*2.39996,r=.94*Math.sqrt(i/56),x=Math.cos(a)*r,z=Math.sin(a)*r*.68;
  const h=(.28+rng()*.48)*(1-.57*r),w=.006+rng()*.011;
  const dx=w*Math.cos(i),dz=w*Math.sin(i);
  const bend=-.16+rng()*.62+.08*Math.sin(4*a);
  const drift=.17-rng()*.61;
  const left=[x-dx,-.075,z-dz,0,0],right=[x+dx,-.075,z+dz,1,0];
  const tip=[x+h*bend,h,z+h*drift,.5,.65];
  if(i%8!==0){face(left,right,tip);continue;}
  // Each flowering stem grows through a shared knee. The seed head used
  // to be a separate floating triangle once the grass bent in the wind.
  const bx=x+h*bend*.31,bz=z+h*drift*.31;
  const m=[bx-.58*dx,.71*h,bz-.58*dz,.21,.59];
  const k=[bx+.58*dx,.71*h,bz+.58*dz,.79,.59];
  tip[1]+=.079;tip[4]=1.;
  face(left,right,m);face(m,right,k);face(m,k,tip);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 return g;
}

// Scattered bent blades with an irregular footprint. Two faces per blade
// share an upward light response with the existing hero meadow patches.
export function sedgePatch(){
 const p=[],uv=[],rng=random(4738);
 for(let i=0;i<22;i++){
  const a=2.4*i,r=1.44*Math.sqrt(rng()),x=r*Math.cos(a),z=r*.6*Math.sin(a);
  const h=.13+(.44-.17*r)*rng(),w=.012+rng()*.018;
  const dx=w*Math.sin(i),dz=w*Math.cos(i);
  const base=[x-dx,-.065,z-dz],edge=[x+dx,-.065,z+dz],tip=[x+(.25+.37*Math.cos(i*1.7))*h,h,z-.22*h+.09*Math.sin(a)];
  p.push(...base,...edge,...tip,...tip,...edge,...base);
  const head=i%5===0?1:.61;
  uv.push(0,0,1,0,.5,head,.5,head,1,0,0,0);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 return g;
}

function bankRotation(x,z,yaw){
 const normal=new T.Vector3(terrainHeight(x-.5,z)-terrainHeight(x+.5,z),1,terrainHeight(x,z-.5)-terrainHeight(x,z+.5)).normalize();
 const up=new T.Vector3(0,1,0);
 return new T.Quaternion().setFromUnitVectors(up,normal).multiply(new T.Quaternion().setFromAxisAngle(up,yaw));
}


// Low shore-pine scrub grows in the lee of broken ledges above the road.
// All roots use the actual triangulated slope. Reuse the sapling, shingle
// and ground-cover batches without adding trunks to the collision layer.
export function landingScrub(kit,data){
 const rng=random(27601);
 const beds=[[13,16,-1],[26,21,-1],[35,18,-1],[64,23,-1],[82,17,-1],
             [12,14,1],[22,19,1],[33,16,1],[51,21,1],[72,18,1]];
 const result={shrubs:0,stones:0,tussocks:0};
 for(const [metres,offset,side] of beds){
  const yaw=.29+side*.22;
  for(let i=0;i<14;i++){
   const along=metres+5.1*Math.sin(i*2.4)*rng(),across=side*(offset+3.8*Math.cos(i*2.4)-.52*i);
   const x=-748+.955*along+.296*across,z=284-.296*along+.955*across;
   const road=roadAt(x,z),y=terrainHeight(x,z);
   if(y<5||road.distance<road.width*.5+2.25||reservedPlace(x,z,2)||settlementReserved(x,z,2)||
      accessReserved(data.accessPaths||[],x,z,2)||data.buildings.some(b=>Math.abs(x-b.x)<b.w*.5+5&&Math.abs(z-b.z)<b.d*.5+5))continue;
   const r=.62+.61*rng(),a=yaw+.43*(rng()-.5);
   if(i<4){
    // Taper from one high leader to broad, wind-pruned outer sprays.
    const h=(.30-i*.053)*r,w=.43*r;
    kit.add('pine',x,y-.16,z,w,h,w*.82,[0x3f5c41,0x53663c,0x535f43,0x566741][i],a+i*1.4,null,4.25);
    kit.add('cylinder',x,y+2.7*h,z,.049*r,6.4*h,.045*r,0x574939,a,null,3);
    result.shrubs++;
   }else if(i<8){
    kit.add('shingle',x,y-.045,z,r*1.47,.49*r,.86*r,0x878679,0,bankRotation(x,z,a),.25);
    result.stones++;
   }else{
    kit.add('sedge',x,y-.035,z,1.6*r,1.53*r,1.3*r,[0x72743c,0x8b8645,0xa49255][i%3],0,bankRotation(x,z,a+.8*i),4.02);
    result.tussocks++;
   }
  }
 }
 return result;
}


// Catch shelter around the roots in small, broken colonies. Place these
// only on the approach to the coast, in the existing fern and sedge tiles.
export function coastalUnderstory(kit,data){
 const rng=random(3428);
 let count=0;
 for(const tree of data.trees){
  const {x:cx,z:cz,scale}=tree;
  if(tree.urban||cx< -815||cx> -610||cz<180||cz>357)continue;
  const outer=Math.min(4.6,2.9*scale),seed=rng()*6.28;
  // The new windbreak grows in tight groups. Only the mature leaders
  // have room for a single fern colony in their drip line.
  const colonies=tree.shoreStand?(scale>=1.44?1:0):scale>1.25?4:2;
  for(let k=0;k<colonies;k++){
   const angle=seed+2.4*k+.58*rng(),r=1.2+outer*rng();
   const x=cx+Math.sin(angle)*r,z=cz+Math.cos(angle)*r;
   for(let j=0;j<8;j++){
    const a=j*2.4+angle,d=.32*j*rng()+.1*j;
    const px=x+d*Math.cos(a),pz=z+d*.74*Math.sin(a),y=terrainHeight(px,pz);
    const road=roadAt(px,pz),size=(1.85-.12*j)*(.73+.51*rng());
    if(y<4||road.distance<road.width*.5+2.1||reservedPlace(px,pz,1.1)||
       settlementReserved(px,pz,1.15)||accessReserved(data.accessPaths||[],px,pz,1.1)||
       data.buildings.some(b=>Math.abs(b.x-px)<b.w*.5+3&&Math.abs(b.z-pz)<b.d*.5+3))continue;
    const h=Math.hypot(terrainHeight(px+.5,pz)-terrainHeight(px-.5,pz),terrainHeight(px,pz+.5)-terrainHeight(px,pz-.5));
    if(h>.44)continue;
    const turn=bankRotation(px,pz,a);
    if(j===5||j===7)kit.add('sedge',px,y-.049,pz,.87*size,.93*size,.72*size,0x777342,0,turn,4.02);
    else kit.add('fern',px,y-.042,pz,size,1.06*size,.86*size,
      [0x304830,0x385237,0x536736,0x496137,0x675f32,0x506232,0x726738][j],0,turn,4);
    count++;
   }
  }
 }
 return count;
}

// Road cuts are too steep for the open meadow placement rules. Place
// small rooted groups along the contour, including the shaded face of a cut.
export function cutBankPlants(kit,data){
 const rng=random(982344);
 let count=0;
 for(let i=0;i<662;i++){
  const cx=-787+rng()*226,cz=180+rng()*167;
  const edge=roadAt(cx,cz),offset=edge.distance-edge.width*.5;
  if(offset<1.5||offset>28)continue;
  const dx=terrainHeight(cx+.5,cz)-terrainHeight(cx-.5,cz);
  const dz=terrainHeight(cx,cz+.5)-terrainHeight(cx,cz-.5);
  const yaw=Math.atan2(dz,dx)+.45*rng();
  const size=(.72+rng()*.76)*(offset<3?.68:1);
  const dry=rng()<.34;
  for(let n=0;n<11;n++){
   const along=(n-5)*.64,across=(rng()-.5)*2.55;
   const x=cx+Math.sin(yaw)*along+Math.cos(yaw)*across;
   const z=cz-Math.cos(yaw)*along+Math.sin(yaw)*across;
   const h=terrainHeight(x,z),road=roadAt(x,z);
   const margin=road.distance-road.width*.5;
   if(margin<1.45||h<3.4||reservedPlace(x,z,1.1)||settlementReserved(x,z,1.1)||
      accessReserved(data.accessPaths||[],x,z,1.1)||
      data.buildings.some(b=>Math.abs(x-b.x)<b.w*.5+3&&Math.abs(z-b.z)<b.d*.5+3))continue;
   const slope=Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
   if(slope>1.15)continue;
   const s=(1.58-.124*Math.abs(n-5))*size*(.76+.47*rng());
   const fern=margin>2.1&&!dry&&n%3!==0;
   const colour=fern?[0x648044,0x708543,0x465d36,0x829249]:dry?[0x958357,0x83764a,0x7d8148,0x73753a]:[0x616f3a,0x808941,0x7a8642,0x5a673a];
   const q=bankRotation(x,z,yaw+6*rng());
   kit.add(fern?'fern':'sedge',x,h-(fern?.037:.056),z,s,fern?s*.94:s*.86,s*.87,colour[n%4],0,q,fern?4:4.02);
   count++;
  }
 }
 return count;
}

// Irregular banks of broadleaf evergreens occupy the space between
// grasses and first branches. They do not add invisible collision.
export function coastalThickets(kit,data){
 const rng=random(19678);
 let count=0;
 kit.geometries.thicket=new T.BoxGeometry(1,1,1);
 const palette=[0x536937,0x485f36,0x637634,0x748449,0x495d37,0x726432];
 for(let i=0;i<159;i++){
  let cx,cz;
  if(i<82){
   const side=i%2?1:-1,d=-12+rng()*110,offset=side*(7.25+Math.pow(rng(),1.7)*12.5);
   cx=-748+.955*d+.296*offset;
   cz=284-.296*d+.955*offset;
  }else{
   const tree=data.trees[Math.floor(rng()*data.trees.length)];
   if(!tree||tree.urban)continue;
   cx=tree.x;cz=tree.z;
  }
  const canopy=rng(),bearing=rng()*6.28;
  for(let j=0;j<10;j++){
   const a=j*2.39996+bearing,d=.29*j;
   const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d*.77;
   const y=terrainHeight(x,z),r=roadAt(x,z);
   const edge=r.distance-r.width*.5;
   if(y<3.5||edge<2.18||reservedPlace(x,z,1.8)||settlementReserved(x,z,1.85)||
      accessReserved(data.accessPaths||[],x,z,1.85)||
      data.buildings.some(b=>Math.abs(x-b.x)<b.w*.5+3&&Math.abs(z-b.z)<b.d*.5+3))continue;
   const s=(1.2-.045*j)*(.89+.47*canopy)*(.78+.49*rng());
   const angle=a+rng()*3.5;
   const q=bankRotation(x,z,angle).slerp(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle),.42);
   const height=Math.min(s*.99,edge<4?.68:1.44);
   kit.add('thicket',x,y-.05,z,1.19*s,height,1.13*s,palette[Math.floor(rng()*palette.length)],0,q,4);
   count++;
  }
 }
 return count;
}

export function coastalBotany(kit,data){
 kit.geometries.sedge=sedgePatch();kit.geometries.meadow=meadowPatch();kit.geometries.fern=fernGeometry();kit.geometries.tuft=tuftGeometry();const rng=random(26016);let count=0,shrubs=0,saplings=0,deadfall=0,meadows=0;
 const ground=(x,z,margin=.7)=>{const y=terrainHeight(x,z),r=roadAt(x,z);if(y<4||y>85||reservedPlace(x,z,margin)||settlementReserved(x,z,margin)||accessReserved(data.accessPaths||[],x,z,margin)||r.distance<r.width/2+1.6+margin)return null;
  if(Math.abs(terrainHeight(x+.5,z)-terrainHeight(x-.5,z))>.34||Math.abs(terrainHeight(x,z+.5)-terrainHeight(x,z-.5))>.34)return null;
  if(data.buildings.some(b=>Math.abs(x-b.x)<b.w/2+3+margin&&Math.abs(z-b.z)<b.d/2+4+margin))return null;
  return y;
 };
 const plant=(x,z,s)=>{const y=ground(x,z);if(y===null)return;
  const minY=Math.min(y,terrainHeight(x+.55,z),terrainHeight(x-.55,z),terrainHeight(x,z+.55),terrainHeight(x,z-.55));
  if(y-minY>.20)return;
  kit.add('fern',x,minY-.06,z,s,s,s,[0x495b35,0x5a683b,0x3d4f32][count++%3],rng()*6.28,null,4);
 };
 // Colonies follow actual canopy, with open trail edges and patchy gaps.
 // This is static instanced ground cover, not a per-frame particle carpet.
 for(let i=0;i<data.trees.length;i++){const t=data.trees[i];if(t.urban)continue;const angle=rng()*6.28;
  for(let j=0;j<7+(i%3);j++){const a=angle+j*2.4,r=1.2+rng()*5.6;plant(t.x+Math.cos(a)*r,t.z+Math.sin(a)*r,.7+rng()*.75);}
  // Open-ground meadow patches near one tree in five knit the floor together
  // instead of leaving cover only beneath canopies.
  if(i%5===0){const mx=t.x+Math.cos(angle+1.7)*(8+rng()*7),mz=t.z+Math.sin(angle+1.7)*(8+rng()*7);
   for(let j=0;j<5;j++){const a=angle+j*2.9,r=rng()*4.5;plant(mx+Math.cos(a)*r,mz+Math.sin(a)*r,.65+rng()*.7);}}
  if(i%3===0){const x=t.x+Math.cos(angle)*4.3,z=t.z+Math.sin(angle)*4.3,y=ground(x,z,1.4);if(y!==null){
   const s=.8+rng()*.5;
   for(let j=0;j<3;j++)kit.add('fern',x+Math.cos(j*2.4)*.42,y-.06,z+Math.sin(j*2.4)*.42,1.65*s,2.2*s,1.65*s,[0x617347,0x71824c,0x8a884c][j],angle+j,null,4);
   shrubs++;
  }}
  if(i%4===0){const x=t.x-Math.sin(angle)*6,z=t.z+Math.cos(angle)*6,y=ground(x,z,1.5);if(y!==null){
   const s=1.1+rng()*.9;kit.add('cylinder',x,y+1.1*s,z,.07*s,2.2*s,.07*s,0x695c42,0,null,3);
   kit.add('pine',x,y+.45*s,z,.29*s,.21*s,.27*s,0x5b784a,angle,null,4.25);
   saplings++;
  }}
  if(i%18===0){const x=t.x+Math.cos(angle)*3.8,z=t.z+Math.sin(angle)*3.8,dx=Math.cos(angle)*1.4,dz=Math.sin(angle)*1.4,ay=ground(x-dx,z-dz,1),by=ground(x+dx,z+dz,1);
   if(ay!==null&&by!==null&&Math.abs(ay-by)<.45){
    // An ankle-high branch rests at both ends. Passable deadwood is dressing;
    // mature trunks retain the existing physical collision ownership.
    const a=[x-dx,ay+.17,z-dz],b=[x+dx,by+.17,z+dz];kit.rod(a,b,.18,0x625b42);
    kit.rod(a,[a[0]+dx*.055,a[1]+(by-ay)*.028,a[2]+dz*.055],.185,0xb4a075);
    kit.rod(b,[b[0]-dx*.055,b[1]-(by-ay)*.028,b[2]-dz*.055],.185,0xb4a075);
    kit.rod([x,(ay+by)/2+.18,z],[x-dz*.5,(ay+by)/2+.34,z+dx*.5],.06,0x625b42);deadfall++;
   }
  }
 }
 // Smaller patches on the same sheltered forest floor as the ferns.
 const litter=random(17362);
 let forestPatches=0;
 for(const t of data.trees){
  if(t.urban)continue;
  for(let i=0;i<4;i++){
   const a=i*2.4+t.rotation,r=1.7+litter()*6.2;
   const x=t.x+Math.cos(a)*r,z=t.z+Math.sin(a)*r,y=ground(x,z,1);
   if(y===null)continue;
   const s=.74+litter()*.72;
   forestPatches++;
   kit.add(i%2?'tuft':'meadow',x,y-.025,z,s,s*.86,s,[0x89934e,0x75854b,0x9c944f][i%3],a,bankRotation(x,z,a),4.02);
  }
 }
 // Irregular outlying bands link the bare spaces between established
 // colonies. Repeat the road, slope and building checks at each root.
 for(const tree of data.trees){
  if(tree.urban)continue;
  const a=litter()*Math.PI*2;
  for(let i=0;i<5;i++){
   const r=5+litter()*8,t=a+.32*i;
   const x=tree.x+r*Math.cos(t),z=tree.z+r*Math.sin(t),y=ground(x,z,1.65);
   if(y===null)continue;
   const s=.84+litter()*.64;
   kit.add('sedge',x,y-.025,z,s,s*1.55,s,[0x697837,0x918a48,0x778247][i%3],0,bankRotation(x,z,t),4.02);
   if(i===2){
    kit.add('fern',x,y-.04,z,1.45*s,1.18*s,1.55*s,0x80924d,t,null,4);
   }
   forestPatches++;
  }
 }
 // Low, wind-combed ribbons in clearings. A separate seed preserves all
 // authored trail and landing placements. Every root uses the same exclusions.
 const heath=random(43112);
 for(const tree of data.trees){
  if(tree.urban)continue;
  const heading=heath()*Math.PI*2,radius=8+heath()*16;
  const cx=tree.x+Math.cos(heading)*radius,cz=tree.z+Math.sin(heading)*radius;
  const yaw=.54+.66*Math.sin(cx*.08+cz*.03);
  for(let j=-2;j<=2;j++){
   const x=cx+j*2.1*Math.cos(yaw),z=cz-j*2.1*Math.sin(yaw)+heath()*1.7;
   const y=ground(x,z,2);
   if(y===null)continue;
   const s=(1.9-.27*Math.abs(j))*(.82+.42*heath());
   kit.add('sedge',x,y-.03,z,s,1.15*s,s,[0x829351,0xa28b44,0x707e42][(j+2)>>1],0,bankRotation(x,z,yaw),4.02);
   forestPatches++;
  }
 }
 // Wind-scoured grassland beyond the tree line. Uneven arcs collect
 // around shallow folds. Leave the higher ridges and walking routes open.
 const grass=random(80764);
 for(let z=-610;z<610;z+=17)for(let x=-1100;x<80;x+=17){
  const u=x+17*grass(),v=z+17*grass(),h=terrainHeight(u,v);
  if(h<4||h>46||grass()<.24)continue;
  const angle=.58+.46*Math.sin(v*.071+u*.043);
  const tone=grass()<.52?0x7b8e53:0x99834c;
  for(let k=-2;k<=2;k++){
   const along=k*(1.6+grass()),across=k*k*.46+grass()*1.35;
   const px=u+along*Math.cos(angle)+across*Math.sin(angle);
   const pz=v-along*Math.sin(angle)+across*Math.cos(angle);
   const y=ground(px,pz,2.2);
   if(y===null)continue;
   const s=(1.75-.26*Math.abs(k))*(.8+.54*grass());
   kit.add('sedge',px,y-.035,pz,s,s*.96,s,tone,0,bankRotation(px,pz,angle+.23*k),4.02);
   forestPatches++;
  }
 }
 // A few coherent roadside colonies rather than an evenly filled carpet.
 for(const [cx,cz]of [[-738,269],[-723,280],[-860,153],[-843,139],[-477,177],[-486,189],[-894,145],[-885,0],[-539,-72],[-658,-30]])for(let j=0;j<14;j++)plant(cx+(rng()-.5)*13,cz+(rng()-.5)*12,.8+rng()*.9);
 // Ferns and flowering sedge across the exposed landing cut. Follow the slope at
 // each root and keep clear of access paths and road junctions.
 const bank=random(1945);
 for(let i=0;i<58;i++){
  const d=bank()*86,side=i%2?1:-1,offset=side*(7+bank()*10);
  const cx=-748+.955*d+.296*offset,cz=284-.296*d+.955*offset;
  const high=bank()>.48;
  for(let k=0;k<6;k++){
   const a=2.4*k,x=cx+Math.cos(a)*k*.29,z=cz+Math.sin(a)*k*.18;
   const y=terrainHeight(x,z),road=roadAt(x,z);
   if(road.distance<road.width*.5+1.45||y<4||reservedPlace(x,z,.65)||settlementReserved(x,z,1)||accessReserved(data.accessPaths||[],x,z,.9))continue;
   const s=Math.min(1.25,(1-k*.04)*(.94+bank()*.66));
   if(high&&k<3){
    kit.add('fern',x,y-.05,z,2.2*s,(2.75-k*.51)*s,2.12*s,[0x526637,0x778249,0x928548][k],a,null,4);
    kit.add('meadow',x,y-.025,z,s,.78*s,s,[0x526333,0x606f39,0x837736][k],0,bankRotation(x,z,a+.75),4.06);
    meadows++;
    count++;
   }else{
    // Match the root plane to the local bank so the uphill edge stays
    // buried and the downhill blades do not float.
    meadows++;
    const tilt=bankRotation(x,z,a);
    kit.add('meadow',x,y-.025,z,1.06*s,s,1.1*s,[0x849942,0xcdad65,0xb2b757,0x73883b][k%4],0,tilt,4.06);
   }
  }
 }
 // Pockets of low salt heath along the drainage strip below the tall bank.
 const ditch=random(4561);
 for(let i=0;i<12;i++){
  const cx=-714+i*4.9+ditch()*2.5,cz=269.78-(cx+682)*.208+ditch()*1.52;
  for(let j=0;j<3;j++){
   const x=cx+(ditch()-.5)*1.58,z=cz+(ditch()-.5)*1.18;
   const road=roadAt(x,z),clearance=road.distance-road.width*.5;
   if(clearance<.9||clearance>3.9||reservedPlace(x,z,.7)||settlementReserved(x,z,1)||accessReserved(data.accessPaths||[],x,z,.8))continue;
   const radius=.78+ditch()*.46;
   kit.add('fern',x,terrainHeight(x,z)-.035,z,radius,.48+ditch()*.52,radius,[0x58693c,0x828045,0x546636][j],0,bankRotation(x,z,ditch()*6.28),4);
   count++;
  }
 }
 return {thickets:coastalThickets(kit,data),banks:cutBankPlants(kit,data),understory:coastalUnderstory(kit,data),ferns:count,shrubs,saplings,deadfall,meadows,forestPatches,scrub:landingScrub(kit,data),verge:coastalVerge(kit,data)};
}

export function streetCraft(kit,data){
 const metal=0x42584e,stone=0xb6ae8b,wood=0x766342;
 for(const b of data.buildings){
  if(!['village','oldtown'].includes(b.district))continue;
  const front=b.z+b.d/2,y=b.baseY,colour=b.accent;
  // Rain follows the façade's outside corner, not the centre of a doorway.
  const side=b.seed%2?1:-1,x=b.x+side*(b.w/2-.45);
  kit.rod([x,y+.4,front+.35],[x,y+b.height-.2,front+.35],.065,metal);
  for(let h=1;h<b.height;h+=3.4)kit.box(x,y+h,front+.35,.2,.10,.18,metal);
  if(b.district==='oldtown'){
   // Capped cornices, inset lintels and rainwater heads on the ferry route.
   const port=Math.abs(b.x-605)<96&&Math.abs(b.z)<83;
   if(port){
    const cornice=y+b.height;
    // Return the fascia and floor bands around the block, including the
    // blind elevations visible across the evacuation barricade.
    for(const s of [-1,1]){
     const sideX=b.x+s*(b.w/2+.14);
     kit.box(sideX,cornice-.26,b.z,.34,.19,b.d+.44,metal);
     for(let floor=1;floor<b.floors;floor++){
      kit.box(sideX,y+floor*3.4,b.z,.28,.145,b.d+.25,stone);
     }
     const back=b.z-b.d/2;
     kit.box(b.x+s*(b.w/2-.21),y+b.height*.5,back-.11,.36,b.height-.42,.27,0x948c76);
    }
    kit.box(b.x,cornice-.24,b.z-b.d/2-.15,b.w+.42,.22,.35,metal);
    kit.box(b.x,cornice-.28,front+.21,b.w+.09,.24,.43,0x44534b);
    kit.box(b.x,cornice-.12,front+.31,b.w+.26,.115,.62,0x9f9880);
    kit.box(x,cornice-.43,front+.39,.43,.44,.38,0x35433e);
    kit.rod([x,y+.41,front+.35],[x,y+.2,front+.72],.078,metal);
    for(const edge of [-1,1]){
     const px=b.x+edge*(b.w*.5-.19);
     kit.box(px,y+b.height*.5,front+.14,.36,b.height-.42,.25,0x8d846c);
     for(let h=1;h<b.floors;h++)kit.box(px,y+3.4*h,front+.21,.5,.28,.36,stone);
    }
    // Old Town chimney stacks with clay pots, stepped flashing and a cap.
    if(b.roof!=='gable'&&b.seed%3!==1){
     const cx=b.x-side*(b.w*.32),cz=b.z+b.d*.25;
     kit.box(cx,cornice+.72,cz,1.15,1.88,.76,0x765346);
     kit.box(cx,cornice+1.63,cz,1.33,.18,.94,stone);
     for(const d of [-.29,.29]){
      kit.add('cylinder',cx+d,cornice+1.94,cz,.18,.49,.18,0x9b6040);
      kit.add('cylinder',cx+d,cornice+2.16,cz,.21,.11,.21,0x623f33);
     }
    }
    // Break up the side elevation with paired window surrounds and
    // raised trim over the occupied ground floor.
    if(b.id==='building-79'){
     const bays=Math.floor(b.d/3.4);
     for(const sign of [-1,1]){
      const edge=b.x+sign*(b.w/2+.22);
      kit.box(edge,y+.62,b.z,.32,.22,b.d+.26,metal);
      for(let i=0;i<bays;i++){
       const z=b.z+b.d*((i+.5)/bays-.5);
       for(const s of [-1,1])kit.box(edge,y+1.9,z+s*.76,.22,1.92,.135,metal);
       kit.box(edge,y+2.86,z,.43,.18,1.86,stone);
       kit.box(edge,y+1,z,.3,.16,1.72,metal);
       if(i%3===1){
        kit.box(edge,y+3.05,z,.88,.16,2.51,0x52675c);
        for(const s of [-1,1])kit.rod([edge,y+2.61,z+s*1.06],[edge+sign*.4,y+3,z+s*1.06],.054,metal);
       }
      }
     }
    }
    if(b.roof==='gable'){
     for(const s of [-1,1]){
      const end=b.x+s*(b.w*.5-.7);
      kit.rod([end,cornice+.1,front+.18],[b.x,cornice+.1,front+.18],.105,stone);
      const slope=3.4/(b.w*.5+1);
      kit.rod([end,cornice+.46,front+.16],[b.x,cornice+3.14,front+.16],.11,stone);
      for(let k=1;k<=5;k++){
       const px=b.x+s*k*b.w*.076,h=2.98-slope*Math.abs(px-b.x);
       kit.box(px,cornice+.12+h*.5,front+.092,.126,h,.15,0x8e9986);
      }
      // Deep brackets tie each eave to its corner post.
      kit.rod([end,cornice-.88,front+.24],[end,cornice-.14,front+.89],.105,metal);
     }
     const peak=cornice+1.42;
     kit.box(b.x,peak,front+.055,1.56,1.28,.10,0x2d3834);
     for(let i=-3;i<=3;i++)kit.box(b.x,peak+i*.15,front+.14,1.35,.062,.13,wood);
     for(const edge of [-1,1])kit.box(b.x,peak+edge*.65,front+.12,1.76,.12,.24,stone);
    }
   }
   const count=Math.floor(b.w/3.4),span=b.w/count;
   for(let floor=1;floor<Math.min(3,b.floors);floor++)for(let bay=0;bay<count;bay++){
    const wx=b.x+(bay+.5)*span-b.w/2,wy=y+floor*3.4+1.9;
    if(port&&!(b.id==='building-79'&&floor===1&&Math.abs(wx-b.x)<5.5)){
     kit.box(wx,wy+.91,front+.21,1.7,.19,.38,stone);
     kit.box(wx,wy+.79,front+.18,1.49,.074,.28,metal);
     // Shallow wrought-iron balconies, with clear views through the rails.
     if((b.seed+bay+floor)%4===1){
      const foot=wy-.92;
      kit.box(wx,foot,front+.5,2.22,.16,1.06,stone);
      kit.box(wx,foot+.83,front+.97,2.13,.083,.09,metal);
      for(let j=-4;j<=4;j++)kit.box(wx+j*.252,foot+.44,front+.97,.044,.79,.045,metal);
      for(const sign of [-1,1]){
       const edge=wx+sign*1.01;
       kit.box(edge,foot+.83,front+.55,.08,.083,.87,metal);
       kit.rod([edge,foot-.52,front+.1],[edge,foot-.06,front+.87],.055,metal);
      }
     }else if((b.seed+bay)%3===0){
      for(const edge of [-1,1]){
       const sx=wx+edge*.98;
       kit.box(sx,wy,front+.16,.5,1.68,.115,metal);
       for(const h of [-.6,.6])kit.box(sx,wy+h,front+.23,.48,.095,.05,0x283a34);
      }
     }
    }
    kit.box(wx,wy,front+.115,.07,1.62,.08,0x758477);
    kit.box(wx,wy+.12,front+.115,1.24,.065,.08,0x758477);
    if(!FRONTAGES[b.id]&&b.seed%3===0&&bay%2===0){kit.box(wx,wy-1.12,front+.35,1.8,.3,.7,wood);for(let j=0;j<4;j++)kit.add('rock',wx-.6+j*.4,wy-.91,front+.4,.33,.3,.3,j===1?0x9b7756:0x708451,j);}
   }
  }
  if(b.enterable){
   // Paired brackets carry small lanterns above the clear entrance width.
   for(const sign of [-1,1]){
    const lx=b.x+sign*2.4,lz=front+.8,ly=y+2.5;
    kit.rod([lx,ly+.65,front+.12],[lx,ly+.65,lz],.045,metal);
    kit.rod([lx,ly+.65,lz],[lx,ly+.38,lz],.035,metal);
    kit.box(lx,ly,lz,.26,.5,.25,0xc6b17d,0,6);
    for(const dx of [-.15,.15])for(const dz of [-.15,.15])kit.box(lx+dx,ly,lz+dz,.045,.55,.045,metal);
    kit.add('cone',lx,ly+.34,lz,.27,.22,.27,metal,Math.PI/4);
    kit.box(lx,ly-.3,lz,.38,.07,.38,metal);
   }
   if(b.district==='village'){
    // Knees and rafters make the existing porch read as constructed timber.
    for(const sign of [-1,1])kit.rod([b.x+sign*2,y+1.95,front+1.5],[b.x+sign*1.25,y+2.72,front+1.5],.08,wood);
   }
  }
  // Selected, asymmetrical ivy clings to solid corners below occupied windows.
  if(b.seed%5===0){
   const ix=b.x-side*(b.w/2-.65);for(let j=0;j<10;j++){
    const h=.5+j*.43,xx=ix+Math.sin(j*1.9)*(.25+j*.07);
    kit.rod([ix,y+.2,front+.22],[xx,y+h,front+.25],.025,0x596847);
    kit.add('sphere',xx,y+h,front+.28,.42+(j%3)*.13,.34,.13,j%3?0x647c49:0x85904c,j,null,4);
   }
  }
 }
 // Small grates sit flush with selected gutters; geometry never fills a lane.
 for(let col=0;col<10;col+=2)for(let row=0;row<12;row+=2){const x=392+col*76+6.6,z=-456+row*76+17;kit.box(x,14.065,z,.6,.02,1.1,metal);for(let i=0;i<5;i++)kit.box(x,14.08,z-.4+i*.2,.55,.015,.045,stone);}
}

// Banks sit between the flat road bed and the steep cuts rejected by the
// woodland scatter. Grow bands along the contour, with an open gravel margin.
export function coastalVerge(kit,data){
 const rng=random(73189),patch=random(7902),stats={tufts:0,stones:0,heath:0};
 const straw=[0xb09c5c,0x85934f,0x6e8349,0x979450,0x526b39];
 const slate=[0x71746a,0x585f57,0x676b5e,0x808077];
 for(const {points,width} of ROADS)for(let i=1;i<points.length;i++){
  const [x0,z0]=points[i-1],[x1,z1]=points[i],len=Math.hypot(x1-x0,z1-z0);
  const dx=(x1-x0)/len,dz=(z1-z0)/len,yaw=Math.atan2(-dz,dx);
  for(const side of [-1,1])for(let t=1;t<len;t+=3+rng()*6){
   const spread=2+rng()*3, hue=Math.floor(rng()*straw.length);
   const shelf=width*.5+1.2+rng()**2*11;
   for(let j=0;j<15;j++){
    const along=t+(rng()-.5)*spread*2,across=side*(shelf+(rng()-.5)*3.6);
    const x=x0+along*dx-across*dz,z=z0+along*dz+across*dx;
    if(x>45||x<-1050)continue;
    const road=roadAt(x,z),gap=road.distance-road.width*.5;
    if(gap<.68||reservedPlace(x,z,.65)||settlementReserved(x,z,1)||accessReserved(data.accessPaths,x,z,.9))continue;
    const y=terrainHeight(x,z);
    if(y<4||data.buildings.some(b=>Math.abs(b.x-x)<b.w*.5+2&&Math.abs(b.z-z)<b.d*.5+3))continue;
    const slope=Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
    if(slope>.72)continue;
    const s=.72+rng()*.92, angle=yaw+(rng()-.5)*.7;
    if(j%6===0||gap<1.15){
     const r=gap<1.15?.16:.34;
     // Settle the larger foreground fragments into the slope. The small
     // chips use the original batch, with the same mineral surface.
     const turn=angle+.83*j+1.7*s,thickness=r*s*(.39+rng()*.41);
     const near=r>.2&&x>-788&&x<-656&&z>228&&z<318;
     kit.add(near?'shingle':'rock',x,y-.025,z,r*s,thickness,r*s*(.5+.17*(j%3)),slate[j%4],0,bankRotation(x,z,turn),.25);
     stats.stones++;
    }else if(j===1&&gap>3){
     // Three offset crowns form one low clump of salt heath.
     for(let k=-1;k<=1;k++){
      const xx=x+dx*k*.36,zz=z+dz*k*.36,h=(k?.26:.42)*s;
      kit.add('fern',xx,terrainHeight(xx,zz)-.03,zz,.88*s,h*2.1,.81*s,[0x465638,0x5e713f,0x758246][k+1],angle+k,null,4);
      stats.heath++;
     }
    }else{
     const colour=straw[(hue+(j%4===0?1:0))%5],rotation=rng()*6.28;
     if(x>-755&&x< -660&&z>242&&z<310&&gap>1.15&&slope<.55){
      const tilt=bankRotation(x,z,rotation),radius=Math.min(gap-.15,.92*s);
      kit.add('meadow',x,y-.025,z,radius,.85*s,radius,colour,0,tilt,4.06);
     }else kit.add('tuft',x,y-.045-slope*.06,z,s*1.25,s,s*1.25,colour,rotation,null,4);
     stats.tufts++;
     // Shelter the bank behind the edge markers with wind-combed sedge.
     // A separate seed keeps placements on every other road stable.
     if(x>-765&&x< -567&&z>210&&gap>1.8&&slope<.53&&j%2===0){
      for(let k=0;k<3;k++){
       const along=(patch()-.5)*1.95,across=(patch()-.5)*.74;
       const px=x+dx*along-dz*across,pz=z+dz*along+dx*across;
       const nearest=roadAt(px,pz);
       if(nearest.distance<nearest.width*.5+.8)continue;
       if(reservedPlace(px,pz,.55)||settlementReserved(px,pz,.8)||accessReserved(data.accessPaths,px,pz,.85))continue;
       const ph=terrainHeight(px,pz),size=.82+patch()*.89;
       const turn=yaw+patch()*.47;
       if(px< -660&&pz>242){
        const radius=Math.min(nearest.distance-nearest.width*.5-.12,.73*size);
        kit.add('meadow',px,ph-.025,pz,radius,.64*size,radius,straw[(hue+k)%5],0,bankRotation(px,pz,turn+k),4.06);
       }else kit.add('tuft',px,ph-.075,pz,size*1.19,size,size,straw[(hue+k)%5],turn,null,4);
       stats.tufts++;
      }
     }
    }
   }
  }
 }
 return stats;
}
