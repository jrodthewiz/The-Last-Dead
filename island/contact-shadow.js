import * as T from '../vendor/three.module.js';

let texture=null,geometry=null,material=null;
function blobTexture(){
 if(texture)return texture;
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=c.height=64;
 const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);
 g.addColorStop(0,'rgba(8,12,10,.88)');g.addColorStop(.45,'rgba(8,12,10,.46)');g.addColorStop(1,'rgba(8,12,10,0)');
 x.fillStyle=g;x.fillRect(0,0,64,64);
 texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 return texture;
}
// The cars point along local Z. Bake the underbody and the four tire
// contacts into one shared mask, including the instanced parked fleet.
let carMaterial;
export function vehicleContactMaterial(){
 if(carMaterial)return carMaterial;
 const c=document.createElement('canvas');c.width=c.height=64;
 const x=c.getContext('2d');
 function patch(u,v,r,alpha){
  const g=x.createRadialGradient(u,v,r*.13,u,v,r);
  g.addColorStop(0,'rgba(7,10,13,'+alpha+')');
  g.addColorStop(.62,'rgba(7,10,13,'+alpha*.65+')');
  g.addColorStop(1,'rgba(7,10,13,0)');
  x.fillStyle=g;x.fillRect(0,0,64,64);
 }
 patch(32,32,32,.87);
 for(const u of [11,53])for(const v of [15,49])patch(u,v,9,.94);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 carMaterial=new T.MeshBasicMaterial({map,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 return carMaterial;
}
export function vehicleContactGeometry(){
 return new T.PlaneGeometry(2.5,5.4).rotateX(-Math.PI/2);
}
const up=new T.Vector3(0,1,0),yaw=new T.Quaternion();
// Drape only the two driveable masks across the road cut. Keep the mask
// on the grade when the suspension rolls or the vehicle is restored.
export function mountVehicleContact(root,floorAt){
 const geo=new T.PlaneGeometry(2.5,5.4,2,4).rotateX(-Math.PI/2);
 const mesh=new T.Mesh(geo,vehicleContactMaterial());
 mesh.renderOrder=1;root.add(mesh);
 const p=geo.attributes.position;
 let lastX=Infinity,lastZ=Infinity,lastYaw=Infinity;
 function update(){
  const {x,y,z}=root.position,a=root.rotation.y;
  mesh.quaternion.copy(root.quaternion).invert().multiply(yaw.setFromAxisAngle(up,a));
  if(Math.abs(x-lastX)+Math.abs(z-lastZ)<.1&&Math.abs(a-lastYaw)<.03)return;
  const c=Math.cos(a),s=Math.sin(a);
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getZ(i);
   p.setY(i,floorAt(x+c*u+s*v,z-s*u+c*v)-y+.019);
  }
  p.needsUpdate=true;geo.computeBoundingSphere();
  lastX=x;lastZ=z;lastYaw=a;
 }
 update();
 return update;
}
function blobGeometry(){if(!geometry){geometry=new T.PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2);}return geometry;}
function blobMaterial(){if(!material)material=new T.MeshBasicMaterial({map:blobTexture(),transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});return material;}
export function contactShadow(width,depth){
 const mesh=new T.Mesh(blobGeometry(),blobMaterial());mesh.scale.set(width,1,depth);mesh.position.y=.008;mesh.renderOrder=1;
 return mesh;
}
