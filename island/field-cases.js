import * as T from '../vendor/three.module.js';
import {contactShadow} from './contact-shadow.js';
import {rolledBox} from './prop-finish.js';

// Build a shared shell per type. Reuse the two colored shells across the island.
function caseGeometry(medical,distant=false){
 const positions=[],colors=[],indices=[],normals=[],cube=new T.BoxGeometry();
 const enamel=medical?0xe1e4da:0x79988f,trim=0x34494b,brass=0xf99c48;
 function block(x,y,z,w,h,d,tint,round=false){
  round=round&&!distant;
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
 if(distant){
  // Keep the high-contrast signs on the front and back below ten pixels.
  for(const side of [-1,1]){
   block(0,.19,side*.195,.22,.14,.012,medical?0xb3322b:0xf4bd63);
   block(side*.24,.212,0,.061,.406,.427,trim);
   block(side*.24,.308,0,.092,.105,.444,brass);
  }
  block(0,.47,0,.28,.09,.06,trim);
 }else{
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
 }
 const geometry=new T.BufferGeometry();
 geometry.userData.caseMedical=medical;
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
  const y=floor(x,z);
  shell.position.set(x,y,z);
  // Align the skids with the bank. Reject discontinuities at doorsteps
  // and curbs rather than interpolating across two different floors.
  const left=floor(x-.25,z),right=floor(x+.25,z);
  const back=floor(x,z-.25),front=floor(x,z+.25);
  const normal=new T.Vector3(left-right,.5,back-front);
  if(Math.abs(left+right-2*y)<.028&&Math.abs(front+back-2*y)<.028&&
     normal.x**2+normal.z**2<.055){
   shell.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(shell.up,normal.normalize()));
   // Preserve the contact offset along world up, including the tilted patch.
   shell.children[0].position.applyQuaternion(shell.quaternion.clone().invert());
  }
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
  // A second draw pays for itself on the island-wide groups. Small local
  // sets and contact patches stay in a single batch.
  if(items.length>=8&&typeof source.geometry.userData.caseMedical==='boolean'){
   const far=bucket.far=new T.InstancedMesh(caseGeometry(source.geometry.userData.caseMedical,true),source.material,items.length);
   far.name='Distant field cases';far.count=0;far.visible=false;
   scene.add(far);meshes.push(far);
  }
 }
 const frustum=new T.Frustum(),projection=new T.Matrix4();
 function update(camera,gone=null){
  if(camera)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
  for(const {mesh,items,far} of buckets.values()){
   let dirty=!!gone;
   for(const item of items){
    if(gone)item.active=!gone.has(item.id);
    const shown=item.active&&(!camera||frustum.intersectsSphere(item.bounds));
    // Use projected size so aiming and changing FOV preserve detail.
    const distant=!!(shown&&camera&&far&&camera.isPerspectiveCamera&&
     item.bounds.center.distanceToSquared(camera.position)>(39*camera.projectionMatrix.elements[5])**2);
    if(item.shown!==shown||item.distant!==distant){item.shown=shown;item.distant=distant;dirty=true;}
   }
   if(!dirty)continue;
   mesh.count=0;
   if(far)far.count=0;
   for(const item of items)if(item.shown){
    const target=item.distant?far:mesh;
    target.setMatrixAt(target.count++,item.matrix);
   }
   if(far){
    far.visible=far.count>0;
    if(far.visible){far.instanceMatrix.needsUpdate=true;far.computeBoundingSphere();}
   }
   mesh.instanceMatrix.needsUpdate=true;
   mesh.computeBoundingSphere();
   mesh.visible=mesh.count>0;
  }
 }
 function sync(collected){update(null,new Set(collected));}
 sync([]);
 return {meshes,sync,update};
}

// Shade in the case's own metres. Dirt stays under the skids, buckles
// stay on the two strap centres and the broad panels keep the pickup tint.
function finishCase(material){
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vCasePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvCasePoint=position;');
  shader.fragmentShader='varying vec3 vCasePoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 cp=vCasePoint;
   vec2 cuv=abs(cp.x)>.328?cp.zy:cp.xy;
   if(cp.y>.407)cuv=cp.xz;
   float pixel=max(length(dFdx(cuv)),length(dFdy(cuv)));
   float closeCase=1.-smoothstep(.012,.045,pixel);
   if(closeCase>.0){
    float front=step(.18,abs(cp.z));
    float strap=abs(abs(cp.x)-.24);
    float web=1.-smoothstep(.028,.033,strap);
    float trim=1.-smoothstep(.012,.022,abs(cp.y-.328));
    float muck=1.-smoothstep(.025,.173,cp.y);
    float stains=fract(52.982*fract(dot(floor(cuv*248.),vec2(.06711,.005838))));
    float fibres=sin(760.*cuv.y)*sin(530.*cuv.x)*(1.-smoothstep(.001,.007,pixel));
    float grit=(stains-.5)*(1.-smoothstep(.002,.009,pixel));
    vec3 body=outgoingLight*(.97+.24*grit+.14*web*fibres);
    // Stamped ribs and the gasket's narrow shadow.
    float ridge=abs(abs(cuv.x)-.135);
    float rolled=(1.-smoothstep(.004,.012,ridge))*smoothstep(.062,.084,cp.y)*(1.-smoothstep(.258,.282,cp.y));
    body*=1.-.31*(1.-smoothstep(.001,.028,abs(cp.y-.303)))-.39*muck;
    body+=vec3(.065,.074,.079)*rolled*(.51+22.*(abs(cuv.x)-.135));
    body+=vec3(.048,.033,.018)*muck*(.43+grit);
    vec3 look=normalize(vViewPosition);
    float grazing=1.-clamp(dot(normal,look),0.,1.);
    float rayY=dot(reflect(-look,normal),viewMatrix[1].xyz);
    float sky=smoothstep(-.14,.34,rayY);
    body+=vec3(.062,.081,.097)*(.08+grazing*grazing)*sky*(1.-.6*web);
    body+=vec3(.06,.066,.07)*trim*sky;
    // Oxidised catches, rivet recesses and thread along the webbing.
    float stitch=(1.-smoothstep(.0007,.0024,abs(strap-.022)))*smoothstep(-.16,.14,sin(cuv.y*423.));
    body+=vec3(.11,.096,.065)*stitch*front*(1.-smoothstep(.002,.011,pixel));
    float catchFace=step(.22,abs(cp.z))*step(strap,.046);
    float stud=length(vec2(strap-.028,cp.y-.279));
    body*=1.-.38*catchFace*(1.-smoothstep(.006,.011,stud));
    body+=vec3(.32,.263,.162)*catchFace*(1.-smoothstep(.002,.006,stud));
    body+=vec3(.14,.124,.084)*catchFace*(.34+.5*sky)*(.4+.6*sin(cp.y*167.));
    outgoingLight=mix(outgoingLight,body,closeCase);
   }
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>'coastal-case-v1';
 return material;
}

export function fieldCases(){
 const shells={ammo:caseGeometry(false),medkit:caseGeometry(true)};
 const material=finishCase(new T.MeshLambertMaterial({vertexColors:true,emissive:0x161a16}));
 return (type,index)=>{
  const mesh=new T.Mesh(shells[type],material);
  mesh.rotation.y=1.13+Math.sin(index*37)*.86;
  mesh.add(contactShadow(1.32,.92));
  return mesh;
 };
}
