import * as T from '../vendor/three.module.js';
import {contactShadow} from './contact-shadow.js';

// Build a shared shell per type. Reuse the two colored shells across the island.
function caseGeometry(medical){
 const positions=[],colors=[],cube=new T.BoxGeometry().toNonIndexed(),p=cube.attributes.position;
 const enamel=medical?0xe1e4da:0x79988f,trim=0x34494b,brass=0xf99c48;
 function block(x,y,z,w,h,d,tint){
  const color=new T.Color(tint);
  for(let i=0;i<p.count;i++){
   positions.push(x+p.getX(i)*w,y+p.getY(i)*h,z+p.getZ(i)*d);
   // Shade the contact edge and leave a thin highlight on upward faces.
   const shade=(.78+.16*(p.getY(i)+.5)+.12*cube.attributes.normal.getY(i));
   colors.push(color.r*shade,color.g*shade,color.b*shade);
  }
 }
 block(0,.035,0,.70,.07,.40,trim);
 block(0,.195,0,.68,.28,.38,enamel);
 block(0,.328,0,.72,.034,.42,trim);
 block(0,.377,0,.714,.067,.41,medical?0xede4be:0xc2cd9c);
 // Raised grab loop, reinforced skids and canvas tie-downs.
 for(const side of [-1,1]){
  block(.123*side,.452,0,.035,.10,.055,trim);
  block(.24*side,.212,0,.061,.406,.427,trim);
  block(.24*side,.308,0,.092,.105,.444,brass);
  block(.24*side,.322,0,.048,.025,.451,0x483c2a);
  const z=.195*side;
  if(medical){
   block(0,.19,z,.185,.055,.016,0xb3322b);
   block(0,.19,z,.055,.185,.015,0xb3322b);
  }else{
   block(0,.19,z,.305,.151,.012,0xf4bd63);
   for(let j=-1;j<=1;j++)block(.066*j,.19,.205*side,.035,.092,.01,trim);
  }
 }
 block(0,.495,0,.28,.04,.06,0x8c784c);
 // Reinforcement strips on the short faces stay legible from either side.
 for(const side of [-1,1]){
  block(.343*side,.18,0,.014,.048,.28,trim);
  block(.352*side,.18,0,.009,.02,.12,brass);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 cube.dispose();
 return geometry;
}

// Cases are stationary. Only pickup and restore change the active instance list.
export function batchFieldCases(scene,supplies,floor){
 const make=fieldCases(),buckets=new Map();
 function add(id,source,matrix){
  let entries=buckets.get(source.geometry);
  if(!entries)buckets.set(source.geometry,entries={source,items:[]});
  entries.items.push({id,matrix});
 }
 supplies.forEach(({id,type,x,z},index)=>{
  const shell=make(type,index);
  shell.position.set(x,floor(x,z),z);
  shell.updateMatrixWorld(true);
  shell.traverse(o=>add(id,o,o.matrixWorld));
 });
 const meshes=[];
 for(const bucket of buckets.values()){
  const {source,items}=bucket;
  const mesh=bucket.mesh=new T.InstancedMesh(source.geometry,source.material,items.length);
  mesh.renderOrder=source.renderOrder;
  mesh.name='Field cases';
  scene.add(mesh);meshes.push(mesh);
 }
 function sync(collected){
  const gone=new Set(collected);
  for(const {mesh,items} of buckets.values()){
   mesh.count=0;
   for(const item of items)if(!gone.has(item.id))mesh.setMatrixAt(mesh.count++,item.matrix);
   mesh.instanceMatrix.needsUpdate=true;
   mesh.computeBoundingSphere();
   mesh.visible=mesh.count>0;
  }
 }
 sync([]);
 return {meshes,sync};
}

export function fieldCases(){
 const shells={ammo:caseGeometry(false),medkit:caseGeometry(true)};
 const material=new T.MeshLambertMaterial({vertexColors:true,emissive:0x181a14});
 return (type,index)=>{
  const mesh=new T.Mesh(shells[type],material);
  mesh.rotation.y=1.13+Math.sin(index*37)*.86;
  mesh.add(contactShadow(1.32,.92));
  return mesh;
 };
}
