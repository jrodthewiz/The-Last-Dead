import * as T from '../vendor/three.module.js';
import {contactShadow} from './contact-shadow.js';
import {rolledBox} from './prop-finish.js';

// Build a shared shell per type. Reuse the two colored shells across the island.
function caseGeometry(medical){
 const positions=[],colors=[],indices=[],normals=[],cube=new T.BoxGeometry();
 const enamel=medical?0xe1e4da:0x79988f,trim=0x34494b,brass=0xf99c48;
 function block(x,y,z,w,h,d,tint,round=false){
  const color=new T.Color(tint);
  const geometry=round?rolledBox(w,h,d):cube;
  const {position:a,normal}=geometry.attributes;
  const slots=[],seams=new Map();
  for(let i=0;i<a.count;i++){
   // Rolled corners have continuous normals and no UV seam on a painted case.
   const key=round&&[a.getX(i),a.getY(i),a.getZ(i)].join(',');
   if(round&&seams.has(key)){slots.push(seams.get(key));continue;}
   if(round)seams.set(key,positions.length/3);
   slots.push(positions.length/3);
   normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   positions.push(x+a.getX(i)*(round?1:w),y+a.getY(i)*(round?1:h),z+a.getZ(i)*(round?1:d));
   // Shade the contact edge and leave a thin highlight on upward faces.
   const shade=(.78+.16*(a.getY(i)/(round?h:1)+.5)+.12*geometry.attributes.normal.getY(i));
   colors.push(color.r*shade,color.g*shade,color.b*shade);
  }
  for(const index of geometry.index.array)indices.push(slots[index]);
 }
 block(0,.035,0,.70,.07,.40,trim);
 block(0,.195,0,.68,.28,.38,enamel,true);
 block(0,.328,0,.72,.034,.42,trim);
 block(0,.377,0,.714,.067,.41,medical?0xede4be:0xc2cd9c,true);
 // Read the contents from above even when the case is beside the boots.
 if(medical){
  block(0,.413,.116,.128,.005,.04,0xb3322b);
  block(0,.414,.116,.04,.005,.128,0xb3322b);
 }else{
  for(let j=-1;j<=1;j++)block(j*.06,.413,.116,.031,.005,.102,trim);
 }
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
 block(0,.495,0,.28,.04,.06,0x8c784c,true);
 // Reinforcement strips on the short faces stay legible from either side.
 for(const side of [-1,1]){
  block(.343*side,.18,0,.014,.048,.28,trim);
  block(.352*side,.18,0,.009,.02,.12,brass);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 cube.dispose();
 return geometry;
}

// Keep the pickup list independent of visibility. The camera only changes
// which live instances are submitted, including partially visible shadows.
export function batchFieldCases(scene,supplies,floor){
 const make=fieldCases(),buckets=new Map();
 function add(id,source,matrix){
  let entries=buckets.get(source.geometry);
  if(!entries)buckets.set(source.geometry,entries={source,items:[]});
  if(!source.geometry.boundingSphere)source.geometry.computeBoundingSphere();
  const bounds=source.geometry.boundingSphere.clone().applyMatrix4(matrix);
  entries.items.push({id,matrix,bounds,active:true,shown:true});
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
 const frustum=new T.Frustum(),projection=new T.Matrix4();
 function update(camera,gone=null){
  if(camera)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
  for(const {mesh,items} of buckets.values()){
   let dirty=!!gone;
   for(const item of items){
    if(gone)item.active=!gone.has(item.id);
    const shown=item.active&&(!camera||frustum.intersectsSphere(item.bounds));
    if(item.shown!==shown){item.shown=shown;dirty=true;}
   }
   if(!dirty)continue;
   mesh.count=0;
   for(const item of items)if(item.shown)mesh.setMatrixAt(mesh.count++,item.matrix);
   mesh.instanceMatrix.needsUpdate=true;
   mesh.computeBoundingSphere();
   mesh.visible=mesh.count>0;
  }
 }
 function sync(collected){update(null,new Set(collected));}
 sync([]);
 return {meshes,sync,update};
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
