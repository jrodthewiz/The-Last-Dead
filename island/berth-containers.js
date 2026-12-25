import {Color} from '../vendor/three.module.js';
import {quayContact} from './berth-contact.js';
import {effectFloorHeight,groundHeight} from './data.js';

// The crane deck rises above the apron. Each course bears on the
// corner fittings of the previous one, starting from the local deck.
export const berthLoads=[
  [1160,192,0x2e585a,0,0],[1160,192,0x7d4537,0,1],
  [1163.2,193,0x967e46,.08,0],[1195,222,0x3b5b5c,-.06,0],
  [1198.2,223,0x7d4537,.04,0],[1201,188,0x49615a,0,0],
  [1164,218,0x334e50,.10,0],
];

export function berthContainers(kit){
  for(const [cx,cz,paint,yaw,course] of berthLoads){
    const floor=effectFloorHeight(cx,cz,groundHeight(cx,cz));
    if(!course)quayContact(kit,cx,floor,cz,2.47,6.06,.55,.78,yaw);
    const cy=floor+2.6*(course+.5),c=Math.cos(yaw),s=Math.sin(yaw);
    const x=(u,v)=>cx+c*u+s*v,z=(u,v)=>cz-s*u+c*v;
    const box=(u,y,v,w,h,d,col)=>kit.box(x(u,v),cy+y,z(u,v),w,h,d,col,yaw,0);
    const tint=f=>new Color(paint).multiplyScalar(f).getHex();
    const lip=tint(.68),recess=tint(.52),edge=tint(1.14),rubber=0x1a2426;
    // Shared ribs extend through the core to both long sides. Rotate
    // every offset with the load, including the end that faces the quay.
    box(0,0,-.02,2.38,2.42,5.86,recess);
    for(let i=0;i<18;i++){
      box(0,0,(i-8.5)*.32,2.47,2.38,.179,i%5===2?edge:paint);
    }
    for(const sign of [-1,1]){
      box(0,sign*1.23,0,2.5,.14,6.1,lip);
      for(const end of [-1,1]){
        box(sign*1.184,0,end*2.982,.132,2.33,.136,edge);
        for(const y of [-1.224,1.224]){
          box(sign*1.173,y,end*2.97,.172,.152,.18,0x404544);
          box(sign*1.173,y,end*3.062,.088,.053,.008,rubber);
        }
      }
    }
    for(let i=-3;i<=3;i++)box(i*.312,0,-2.979,.183,2.32,.084,paint);

    // Paired pressed doors, gasket, galvanized locking bars and cam shoes.
    box(0,0,2.938,2.25,2.33,.054,rubber);
    for(const sign of [-1,1]){
      box(sign*.557,0,2.978,1.07,2.27,.046,lip);
      for(let j=0;j<5;j++)box(sign*.557,(j-2)*.432,3.008,.97,.345,.035,paint);
      for(const y of [-.91,-.36,.36,.91])box(sign*1.078,y,3.047,.205,.067,.037,0x555953);
      for(const u of [.225,.876]){
        const a=sign*u;
        kit.add('cylinder',x(a,3.064),cy,z(a,3.064),.019,2.39,.019,0x939791,yaw,null,0);
        for(const y of [-1.136,-.48,.48,1.136]){
          box(a,y,3.054,.074,.09,.076,0x656a62);
        }
        const dir=u>.5?-sign:sign;
        box(a+dir*.116,-.378,3.095,.254,.034,.038,0x8e9188);
        box(a+dir*.19,-.378,3.068,.062,.117,.085,0x555953);
      }
    }
    // Worn inspection plate and small amber safety placard.
    box(-.56,-.848,3.034,.397,.216,.021,0x7e837c);
    box(-.56,-.848,3.047,.332,.155,.008,0x394044);
    box(.56,.526,3.038,.216,.146,.025,0xc79739);
  }
}
