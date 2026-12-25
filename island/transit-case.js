import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import {rolledBox} from './prop-finish.js';
import {createInteriorContactMaterial} from './interior-contact.js';

export const CACHE_ORIGIN=.20;
export const CACHE_TOP=.32;

// A single shared shell and footprint for all finds. Rivets and latches
// use the same vertex-colour batch as the moulding, ribs and gasket.
function transitShell(){
 const parts=[],olive=0x758169,skid=0x414c44,seal=0x323733,gold=0xc89b4f,steel=0xb2b6a3;
 const block=(x,y,z,w,h,d,tint,round=false)=>{
  const g=round?rolledBox(w,h,d):new T.BoxGeometry(w,h,d);
  const {position:p,normal:n}=g.attributes,colours=[],c=new T.Color(tint);
  for(let i=0;i<p.count;i++){
   const wear=.79+.20*y/CACHE_TOP+.10*n.getY(i)+.06*Math.sin(i*29+x*165+z*202);
   colours.push(c.r*wear,c.g*wear,c.b*wear);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  parts.push(g.translate(x,y,z));
 };
 block(0,.036,0,1.226,.068,.437,skid,true);
 block(0,.139,0,1.256,.186,.457,olive,true);
 block(0,.229,0,1.296,.031,.488,seal,true);
 block(0,.268,0,1.285,.064,.481,0x7b8060,true);
 block(0,.308,0,1.219,.022,.437,0x687157,true);
 for(const side of [-1,1]){
  block(side*.591,.027,0,.106,.054,.48,skid);
  block(side*.602,.149,0,.068,.215,.479,0x4d5944);
  block(side*.636,.135,0,.027,.066,.296,seal);
  block(side*.648,.153,0,.026,.032,.26,0x878872);
  for(const end of [-1,1]){
   for(const u of [.186,.255,.519]){
    block(side*u,.138,end*.232,.034,.177,.02,0x556249);
   }
   const x=side*.402,z=end*.242;
   block(x,.168,z,.105,.23,.023,skid);
   block(x,.21,z+end*.014,.078,.117,.023,gold);
   block(x,.245,z+end*.026,.081,.02,.021,steel);
   block(x,.18,z+end*.027,.039,.019,.012,seal);
   block(x,.14,z+end*.014,.094,.016,.024,steel);
   block(x,.092,z+end*.017,.016,.016,.009,steel);
  }
  // Retaining bands wrap over the lid alongside the recessed pad.
  block(side*.404,.309,0,.067,.022,.485,0xb3955a);
  block(side*.118,.136,.252,.043,.084,.069,seal);
  block(side*.118,.14,.289,.029,.033,.028,steel);
 }
 block(0,.14,.295,.216,.035,.037,0x3d4440);
 block(0,.143,-.234,.27,.074,.014,0xbbb49a);
 for(let i=-3;i<=3;i++)block(.028*i,.143,-.244,.01,.043,.008,skid);
 const geometry=mergeGeometries(parts);
 for(const g of parts)g.dispose();
 geometry.computeBoundingBox();
 return geometry;
}

export function transitCaseFactory(){
 const body=transitShell(),finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.62});
 // Match the warm indirect fill of the surrounding indoor kit. Direct
 // light, the rim glint and the directional shadow stay scene-driven.
 finish.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
   '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=vec3(2.75,2.54,2.25);');
 };
 const footprint=new T.PlaneGeometry(1.594,.665).rotateX(-Math.PI/2);
 const shadow=createInteriorContactMaterial(T);shadow.color.setHex(0x1d1a14);
 return ({x,z},floorAt)=>{
  const root=new T.Group(),shell=new T.Mesh(body,finish),shade=new T.Mesh(footprint,shadow);
  shell.name='Ribbed transit case';shell.castShadow=true;shell.receiveShadow=true;
  shell.position.y=-CACHE_ORIGIN;shade.position.y=.006-CACHE_ORIGIN;
  // Turn the long side along an abrupt kerb. For a continuous grade
  // fit the plane to the four skid samples instead of a single centre.
  const along=Math.abs(floorAt(x+.59,z)-floorAt(x-.59,z))>.08;
  const u=along?.20:.59,v=along?.59:.20;
  const a=floorAt(x-u,z-v),b=floorAt(x+u,z-v),c=floorAt(x-u,z+v),d=floorAt(x+u,z+v);
  const dx=(b+d-a-c)/(4*u),dz=(c+d-a-b)/(4*v);
  const normal=new T.Vector3(-dx,1,-dz).normalize();
  root.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);
  if(along)root.rotateY(Math.PI/2);
  root.position.set(x,(a+b+c+d)/4,z).addScaledVector(normal,CACHE_ORIGIN);
  root.add(shell,shade);
  return root;
 };
}
