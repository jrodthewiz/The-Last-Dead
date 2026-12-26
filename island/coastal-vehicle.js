import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

// Metres, +Z forward. One opaque surface for all trim, glass and bodywork.
export function coastalVehicle(pickup){
 const parts=[],paint=pickup?0x78877c:0x78433a,seal=0x10191b,steel=0x78817d,glass=0x183041;
 function add(g,c,x,y,z,rz=0,rx=0){
   g.rotateX(rx);g.rotateZ(rz);g.translate(x,y,z);
   const p=g.attributes.position,col=new T.Color(c),colors=[];
   for(let i=0;i<p.count;i++){
     const a=.58+.42*T.MathUtils.smoothstep(p.getY(i),.2,1.12);
     colors.push(col.r*a,col.g*a,col.b*a);
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   // Use the same eight bytes as the primitive UVs. There is no atlas on
   // these shells. Keep signed local metres after the parking tile merge.
   const surface=new Int16Array(p.count*4);
   const finish=c===glass?1:c===paint?2:c===0x171b1d?(pickup?6:3):c===0xc7ba93||c===0x991f16?4:c===steel?5:0;
   for(let i=0;i<p.count;i++){
     surface[i*4]=Math.round(p.getX(i)*8192);
     surface[i*4+1]=Math.round(p.getY(i)*8192);
     surface[i*4+2]=Math.round(p.getZ(i)*8192);
     surface[i*4+3]=finish;
   }
   g.deleteAttribute('uv');
   g.setAttribute('vehicleSurface',new T.BufferAttribute(surface,4));
   parts.push(g);
 }
 // Folded perimeter and rolled shoulder for stamped sheet metal. Each
 // ring runs clockwise from above, so the cap and sides share one index.
 function panel(w,h,d){
   const v=[],indices=[],uv=[],lip=Math.min(.047,h*.31,w*.09,d*.12);
   for(const [y,inset] of [[-h/2,lip*.48],[-h/2+lip,0],[h/2-lip,0],[h/2,lip]]){
     const x=w*.5-inset,z=d*.5-inset,r=Math.min(.092,x*.37,z*.32);
     for(const [a,b] of [[x-r,z],[x,z-r],[x,-z+r],[x-r,-z],[-x+r,-z],[-x,-z+r],[-x,z-r],[-x+r,z]]){
       v.push(a,y,b);uv.push(a,b);
     }
   }
   for(let j=0;j<24;j++){
     const k=j%8===7?j-7:j+1;
     indices.push(j,k,j+8,k,k+8,j+8);
   }
   for(let i=1;i<7;i++)indices.push(0,i+1,i,24,24+i,25+i);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(indices);g.computeVertexNormals();return g;
 }
 const box=(x,y,z,w,h,d,c,rz,rx)=>add(w>1.4&&h>.03&&d>.16?panel(w,h,d):new T.BoxGeometry(w,h,d),c,x,y,z,rz,rx);
 function rod(a,b,r,c){
   const u=new T.Vector3(...a),v=new T.Vector3(...b),d=v.clone().sub(u),m=u.lerp(v,.5);
   const g=new T.CylinderGeometry(r,r,d.length(),5);
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
   add(g,c,m.x,m.y,m.z);
 }
 const top=pickup?1.77:1.51,base=pickup?1.09:.95,rear=pickup?-.62:-1.53,back=pickup?-.53:-.99;
 // The glasshouse narrows towards the roof on both axes.
 const cab=new T.BoxGeometry(2,2,2),p=cab.attributes.position;
 for(let i=0;i<p.count;i++){
   const high=p.getY(i)>0,front=p.getZ(i)>0;
   p.setXYZ(i,p.getX(i)*(high?.727:.836),high?top:base,front?(high?.51:1.14):(high?back:rear));
 }
 cab.computeVertexNormals();add(cab,glass,0,0,0);
 box(0,top+.02,(back+.51)/2,1.52,.069,.57-back,paint);
 box(0,base-.22,0,1.76,.44,4.48,paint);
 box(0,.485,0,1.6,.34,4.28,seal);
 box(0,base+.022,1.69,1.72,.058,1.1,paint,0,.033);
 box(0,base+.03,1.157,1.64,.036,.105,seal);
 for(const s of [-1,1]){
   for(const [a,b] of [[1.14,.51],[rear,back],[-.23,-.23]]){
     rod([s*.84,base,a],[s*.732,top,b],.047,a===-.23?seal:paint);
   }
   box(s*.846,base+.005,(rear+1.14)/2,.046,.055,1.14-rear,seal);
   box(s*.89,base-.33,0,.034,.046,4.4,seal);
   box(s*.89,.61,0,.03,.22,1.93,paint);
   box(s*.902,.46,0,.104,.065,1.99,steel);
   box(s*.889,base-.20,.972,.024,.37,.014,seal);
   box(s*.882,base-.074,1.678,.025,.036,.117,0xcf823c);
   for(const z of (pickup?[-.47]:[-.23,-1.17])){
     box(s*.887,base-.207,z,.022,.39,.013,seal);
     box(s*.91,base-.12,z+.17,.045,.04,.18,steel);
   }
   rod([s*.82,base+.08,.91],[s*1.02,base+.15,.88],.026,seal);
   box(s*1.02,base+.18,.87,.19,.145,.094,seal);
   box(s*1.02,base+.18,.819,.15,.107,.012,steel);
   rod([s*.4,base+.049,1.14],[s*.4-.49,base+.143,1.034],.014,seal);
   // Recessed headlamp bezels and hood shut lines.
   box(s*.652,base+.053,1.69,.012,.004,1.027,seal,0,.033);
   box(s*.647,base-.14,2.25,.422,.207,.082,seal);
   box(s*.651,base-.138,2.294,.358,.154,.014,steel);
   box(s*.64,base-.134,2.303,.32,.125,.016,0xc7ba93);
   // Separate the two reflectors and wrap the bead around their bezel.
   box(s*.641,base-.136,2.317,.015,.138,.016,seal);
   box(s*.654,base-.217,2.297,.40,.016,.026,steel);
   box(s*.84,base-.138,2.288,.068,.14,.031,0xc3752e);
   box(s*.641,.548,2.365,.239,.084,.014,0x3d4544);
   box(s*.641,.548,2.375,.183,.047,.012,0x9e9271);
   if(!pickup){
     // Separate boot cut, rear light trough and wraparound indicator.
     // Lamp lenses share the headlight shader and the same opaque batch.
     box(s*.64,base+.003,-1.87,.015,.008,.64,seal);
     box(s*.615,base-.14,-2.252,.485,.204,.071,seal);
     box(s*.615,base-.139,-2.287,.464,.176,.019,steel);
     box(s*.617,base-.139,-2.299,.444,.153,.014,0x991f16);
     box(s*.80,base-.14,-2.31,.074,.15,.014,0xda6c23);
     box(s*.441,base-.17,-2.31,.085,.068,.014,0xcac4a2);
     box(s*.616,base-.13,-2.319,.46,.012,.008,seal);
     box(s*.874,base-.14,-2.103,.026,.136,.176,0xb23e20);
     box(s*.831,base-.337,-2.36,.102,.038,.018,0x841f17);
     // A channel along the gutter and a polished window surround.
     rod([s*.735,top+.029,back],[s*.735,top+.029,.53],.016,steel);
     rod([s*.803,base+.03,rear],[s*.718,top,back],.022,seal);
     box(s*.862,base+.033,(rear+1.14)/2,.014,.018,1.14-rear,steel);
   }else{
     box(s*.78,base-.166,-2.253,.15,.274,.067,0x991f16);
     box(s*.78,base-.2,-2.29,.14,.052,.012,0xe1bd80);
     box(s*.826,base+.065,-1.43,.11,.132,1.65,paint);
     box(s*.826,base+.14,-1.43,.12,.03,1.67,seal);
   }
   for(const z of [-1.46,1.47]){
     const r=pickup?.402:.36;
     // One turned profile instead of stacked discs and overlapping caps.
     // Local Y is distance from the axle centre towards the outside face.
     // Shared radii describe the rolled shoulder, rim lip and dished wheel.
     const section=[[.07,-.11],[r-.033,-.122],[r,-.083],[r,.082],
       [r-.021,.115],[.242,.131],[.214,.142],[.192,.112],
       [.109,.119],[.083,.151],[0,.152]];
     const turned=new T.LatheGeometry(section.map(([a,b])=>new T.Vector2(a,b)),20);
     add(turned,0x171b1d,s*.823,r,z,-s*Math.PI/2);
     const arch=new T.TorusGeometry(r+.026,.043,3,14,Math.PI);
     arch.rotateY(Math.PI/2);add(arch,seal,s*.895,r,z);
     // The mud flap sits behind the tread, with a folded fixing strip.
     box(s*.804,.275,z-r-.056,.228,.284,.032,seal,0,-.10);
     box(s*.804,.389,z-r-.069,.239,.042,.041,0x434640);
   }
 }
 if(!pickup){
   box(0,base+.017,-1.538,1.66,.044,.059,seal);
   box(0,base+.008,-2.208,1.59,.042,.084,paint);
   box(0,base-.026,-2.242,1.64,.015,.023,steel);
   box(0,base-.143,-2.251,.75,.191,.045,seal);
   box(0,base-.148,-2.277,.475,.126,.023,steel);
   box(0,base-.148,-2.293,.445,.106,.012,0xc8bfa1);
   box(0,base-.047,-2.293,.227,.034,.071,0x454c4e);
   box(0,base-.043,-2.33,.064,.042,.009,0xb5a170);
   box(0,base-.255,-2.256,1.69,.019,.05,steel);
   rod([-.65,.38,-2.03],[-.65,.332,-2.37],.06,0x404341);
   rod([-.65,.337,-2.36],[-.65,.331,-2.387],.046,seal);
 }else{
   box(0,base+.008,-1.425,1.54,.016,1.55,0x252e30);
   for(let i=-5;i<=5;i++)box(i*.132,base+.024,-1.44,.028,.02,1.5,0x435051);
   box(0,base+.065,-2.18,1.6,.134,.12,paint);
   box(0,base-.063,-2.255,.31,.074,.036,seal);
   box(0,base-.057,-2.278,.23,.019,.016,steel);
 }
 for(const s of [-1,1]){
   box(0,.548,s*2.264,1.84,.166,.203,seal);
   box(0,.619,s*2.361,1.78,.026,.024,steel);
   if(s>0||pickup)box(0,.53,s*2.372,.441,.109,.024,0xb5ae8a);
 }
 // A recessed air intake below the impact strip, clear of the plate.
 box(0,.416,2.181,1.655,.147,.229,paint);
 box(0,.399,2.30,.854,.079,.012,seal);
 for(const s of [-1,1]){
   box(s*.607,.402,2.307,.235,.063,.016,0x313a3a);
   box(s*.653,base+.054,1.72,.049,.019,.95,paint,0,.033);
 }
 box(0,base-.168,2.257,.91,.272,.078,seal);
 for(let j=0;j<5;j++)box(0,base-.062-j*.052,2.308,.877,.014,.023,steel);
 box(0,base-.16,2.332,.115,.081,.022,0xa2936e);
 // Blackwater municipal stamp and die-cut numerals, both ends. Use flat
 // strips in the body batch so the license needs no texture or extra draw.
 function stamp(sign,y,z){
   const strip=(x,h,w,d,c=seal)=>{
     const g=new T.PlaneGeometry(w,d);
     if(sign<0)g.rotateY(Math.PI);
     add(g,c,x*sign,y+h,z);
   };
   strip(0,.042,.434,.015,0x315364);
   strip(0,-.044,.434,.009,0x86401f);
   // Seven-segment tooling on a worn fleet plate.
   const bars=[[0,.026,.033,.008],[.017,.013,.008,.027],[.017,-.013,.008,.027],
     [0,-.026,.033,.008],[-.017,-.013,.008,.027],[-.017,.013,.008,.027],[0,0,.033,.008]];
   for(const [i,bits] of (pickup?[0x07,0x6d,0x66,0x3f,0x5b,0x4f]:[0x66,0x5b,0x07,0x7d,0x6f,0x06]).entries()){
     const x=(i-2.5)*.057+(i<3?-.011:.011);
     for(let j=0;j<7;j++)if(bits&(1<<j)){
       const [u,v,w,h]=bars[j];
       strip(x+u,v-.004,w,h);
     }
   }
   strip(0,-.004,.018,.009);
 }
 stamp(1,.53,2.386);
 stamp(-1,pickup?.53:base-.148,pickup?-2.386:-2.301);
 const g=mergeGeometries(parts);for(const part of parts)part.dispose();
 const scene=new T.Group(),body=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.26}));
 body.name=pickup?'Harbour pickup':'Coastal sedan';scene.add(body);
 return {scene};
}

// Simulation yaw is clockwise from north (-Z). The model faces +Z,
// so increasing yaw must subtract from the Three.js rotation. Apply
// pitch and roll in the local chassis frame after the heading is set.
export function presentVehicle(v,y,pitch=0,roll=0,reset=false){
 const {root,x,z,angle,wheelTurn}=v;
 if(wheelTurn){
  const dx=x-root.position.x,dz=z-root.position.z;
  const distance=dx*Math.sin(angle)-dz*Math.cos(angle);
  // The wheel face is a surface detail on an axially symmetric mesh.
  // Use signed displacement, including partial steps into a wall.
  if(reset)wheelTurn.value=0;
  else if(dx*dx+dz*dz<25)wheelTurn.value=(wheelTurn.value+distance/v.wheelRadius)%(2*Math.PI);
 }
 root.position.set(x,y,z);
 root.rotation.set(pitch,Math.PI-angle,roll,'YXZ');
 v.updateContact();
}
