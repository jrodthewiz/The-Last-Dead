import * as T from '../vendor/three.module.js';
import {createShoulderStock} from '../weapon-stock-geometry.js';

// Fit the hardware to the actual loft. Keep it on the stock or the
// moving bolt, never on the camera, grip targets or aiming reference.
function piece(parent,name,material,geometry,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material);
 mesh.name='workshop-'+name;
 mesh.position.set(x,y,z);
 parent.add(mesh);
 return mesh;
}

function plate(part,m,name,z,y,w,h){
 // Recessed heel, ribs and two countersunk slotted pins.
 const loft=(dz,k)=>[z+dz,y,w*k,h*k];
 piece(part,name+'-heel',m.black,createShoulderStock([loft(-.012,1.03),loft(.002,1.04),loft(.012,.96)]));
 for(let i=-5;i<=5;i++){
  if(Math.abs(i)===3)continue;
  const half=w*(Math.abs(i)===5?.57:.78);
  piece(part,name+'-tread-'+i,m.panel,new T.BoxGeometry(half*2,.004,.005),0,y+i*h*.15,z+.013);
 }
 for(const side of [-1,1]){
  const py=y+side*h*.45;
  piece(part,name+'-seat-'+side,m.black,new T.CylinderGeometry(.017,.015,.005,16),0,py,z+.014).rotation.x=Math.PI/2;
  piece(part,name+'-pin-'+side,m.steel,new T.CylinderGeometry(.010,.012,.005,16),0,py,z+.017).rotation.x=Math.PI/2;
  piece(part,name+'-slot-'+side,m.black,new T.BoxGeometry(.018,.003,.002),0,py,z+.020).rotation.z=side*.64;
 }
}

// A shaped cheek wrap, two turned edges and a single contrasting keeper.
function wrap(parent,m,name,section,a,b,body){
 const fit=(z,extra)=>{
  const [y,w,h]=section(z);
  return [z,y,w+extra,h+extra];
 };
 const strip=(id,mat,x,y,e)=>piece(parent,name+'-'+id,mat,createShoulderStock([fit(x,e*.6),fit(x+.003,e),fit(y-.003,e),fit(y,e*.6)]));
 strip('saddle',body,a,b,.007);
 strip('binding',m.black,a+.007,a+.021,.010);
 strip('keeper',m.brass,a+.023,a+.032,.009);
 strip('welt',m.black,b-.022,b-.008,.010);
 for(const s of [-1,1]){
  const z=b-.037,[y,w,h]=section(z);
  piece(parent,name+'-stud-'+s,m.brass,new T.CylinderGeometry(.009,.009,.006,12),s*(w+.007),y+h*.32,z).rotation.z=Math.PI/2;
 }
}

export function fitWorkshopHardware(breach,carrion,mourning){
 const b=breach.parts.stock,bm=breach.materials;
 plate(b,bm,'breach',.69,-.11,.056,.111);
 wrap(b,bm,'breach',z=>{const t=(z-.50)/.14;return [-.075-.035*t,.051+.004*t,.096+.015*t];},.502,.634,bm.panel);
 const c=carrion.parts['rear-brace'],cm=carrion.materials;
 for(let j=0;j<9;j++){
  piece(c,'comb-'+j,cm.panel,new T.BoxGeometry(.142,.006,.008),0,.113,.337+.017*j);
 }
 for(const s of [-1,1]){
  piece(c,'comb-rail-'+s,cm.steel,new T.BoxGeometry(.008,.010,.168),s*.077,.102,.405);
  piece(c,'comb-key-'+s,cm.brass,new T.BoxGeometry(.009,.011,.012),s*.077,.103,.436);
 }
 const r=mourning.parts,mm=mourning.materials;
 plate(r['wood-stock'],mm,'mourning',.725,-.09,.092,.127);
 wrap(r['wood-stock'],mm,'mourning',z=>{const t=(z-.35)/.23;return [-.055-.035*t,.08+.01*t,.095+.03*t];},.399,.577,mm.accent);
 // The end cap travels with the bolt during cycling.
 const bolt=r['bolt-carrier'];
 for(const [name,radius,z,mat] of [['boss',.064,.191,mm.steel],['ring',.051,.198,mm.brass],['hub',.043,.202,mm.black],['head',.025,.206,mm.edge]]){
  piece(bolt,name,mat,new T.CylinderGeometry(radius,radius,.012,24),0,.22,z).rotation.x=Math.PI/2;
 }
 piece(bolt,'indicator',mm.black,new T.BoxGeometry(.007,.04,.004),0,.22,.213).rotation.z=.39;
}
