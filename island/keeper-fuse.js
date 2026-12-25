import * as T from '../vendor/three.module.js';
import {createInteriorContactMaterial} from './interior-contact.js';

// A ceramic cartridge rests on its two crimped metal ferrules. Its contact
// belongs to the pickup group so taking the fuse clears the floor as well.
export function createKeeperFuse({x,z},floor){
 const group=new T.Group(),radius=.09;
 group.name='Keeper spare fuse';
 group.position.set(x,floor,z);
 group.rotation.y=-.19;

 const body=new T.Mesh(new T.CylinderGeometry(.074,.074,.26,24),new T.MeshStandardMaterial({
  color:0xecd69a,roughness:.38,metalness:0
 }));
 body.rotation.z=Math.PI/2;
 body.position.y=radius;
 group.add(body);

 const profile=[[.071,-.03],[.085,-.03],[radius,-.026],[radius,-.018],
  [.086,-.015],[.086,-.011],[radius,-.008],[radius,.023],[.083,.03],[.065,.03],[.062,.026],[0,.026]];
 const caps=new T.InstancedMesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24),
  new T.MeshStandardMaterial({color:0xb39868,metalness:.63,roughness:.36}),2);
 for(const [index,side] of [-1,1].entries()){
  caps.setMatrixAt(index,new T.Matrix4().makeRotationZ(-side*Math.PI/2).setPosition(side*.15,radius,0));
 }
 group.add(caps);

 const shade=new T.Mesh(new T.PlaneGeometry(.47,.20).rotateX(-Math.PI/2),createInteriorContactMaterial(T));
 shade.material.color.setHex(0x201c15);
 shade.position.y=.004;
 group.add(shade);
 return group;
}
