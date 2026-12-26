import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
import {rolledBox} from './prop-finish.js';

// One shared surface for the camp tables. The old prop's extent is also
// the collision volume, so the shelf, not the worktop, owns its height.
// Below a pixel of bevel width the same pieces can use flat edges. The
// shelf, feet, supplies, collision envelope and shadow caster stay intact.
export function campTable(bounds,feet,distant=false){
  const parts=[],wood=0x956243,rail=0x594331,metal=0x334549,linen=0xd5c9a4;
  function add(shape,x,y,z,tint){
    const g=shape.toNonIndexed(),p=g.attributes.position,c=new T.Color(tint);
    const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3);
    for(let i=0;i<p.count;i++){
      const light=.83+.17*g.attributes.normal.getY(i)+.08*Math.sin(p.getX(i)*31+y*43);
      rgb.setXYZ(i,c.r*light,c.g*light,c.b*light);
    }
    g.setAttribute('color',rgb);g.translate(x,y,z);parts.push(g);
  }
  const box=(x,y,z,w,h,d,tint,round=false)=>add(round&&!distant?rolledBox(w,h,d):new T.BoxGeometry(w,h,d),x,y,z,tint);
  const tin=(x,y,z,r,h,tint)=>add(new T.CylinderGeometry(r,r,h,distant?8:16),x,y,z,tint);
  const size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
  const W=size.x/2,H=size.y/1.76,D=size.z/1.8;
  for(const f of feet){
    const x=(f.centre.x-centre.x)/W,z=(f.centre.z-centre.z)/D;
    box(x,.49,z,.14,.98,.14,rail);
    box(x,.11,z,.15,.22,.15,metal);
  }
  for(const side of [-1,1]){
    box(0,.92,side*.738,1.94,.16,.12,rail);
    box(side*.87,.9,0,.13,.17,1.59,rail);
    box(0,.32,side*.68,1.84,.11,.11,wood);
    box(side*.82,1.36,-.62,.095,.8,.10,metal);
    for(const x of [-.82,.82]){
      box(x,.91,side*.807,.21,.166,.023,metal);
      for(const dx of [-.06,.06])box(x+dx,.91,side*.824,.025,.025,.02,linen);
    }
  }
  for(let i=0;i<7;i++)box(0,1.04,(i-3)*.255,2,.098,.249,[wood,0xa47750,0x856044][i%3],true);
  for(let j=0;j<4;j++)box(0,.395,(j-1.5)*.36,1.8,.06,.352,rail);
  for(let i=0;i<3;i++)box(0,1.30+i*.15,-.64,1.68,.14,.06,i===1?rail:wood);
  box(0,1.735,-.62,1.85,.05,.32,wood,true);
  // Folded dressings, enamel tin, amber bottles and painted shop mark.
  for(const side of [-1,1]){
    const z=-.64+side*.062;
    box(-.47,1.46,z,.46,.40,.05,0x2b5550,true);
    for(const [w,h] of [[.27,.081],[.081,.27]])box(-.47,1.46,z+side*.032,w,h,.018,linen);
    box(0,.86,side*.816,.40,.29,.028,0x2b5550,true);
    for(const [w,h] of [[.18,.058],[.058,.18]])box(0,.86,side*.837,w,h,.02,linen);
  }
  for(let i=0;i<3;i++)box(-.54+i*.018,1.12+i*.057,.24,.56-i*.035,.056,.39,i===1?0xb1a583:linen,true);
  box(-.54,1.177,.24,.082,.18,.408,0x405d60);
  box(.49,1.21,.35,.56,.24,.36,0x44635a,true);
  box(.49,1.33,.35,.58,.04,.37,0x849384,true);
  box(.49,1.25,.54,.095,.10,.04,0xc09053);
  for(const [x,z] of [[.36,-.21],[.58,-.16],[-.09,-.23]]){
    tin(x,1.21,z,.074,.24,0x75411e);tin(x,1.23,z,.076,.106,linen);
    tin(x,1.35,z,.04,.048,0x55361d);tin(x,1.39,z,.046,.038,metal);
  }
  const g=mergeGeometries(parts);
  g.scale(W,H,D);g.translate(centre.x,bounds.min.y,centre.z);
  return g;
}
