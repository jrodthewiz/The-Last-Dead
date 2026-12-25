import {terrainHeight} from './data.js';
import {EAST_FERRY_X} from './ferry-shell.js';

export function ferryPier(kit){
  const steel=0x465455,band=0x68503a,concrete=0x797b71,rope=0xb3a27b,rubber=0x292f31;
  // The pier slab has a 12 m soffit. Drive every pile into the actual
  // sloping bank, including the short inshore row.
  for(const x of [1232,1239,1246,1253]){
    kit.box(x,11.58,300,1.24,.84,23.7,concrete);
    for(const z of [289.6,296.5,303.5,310.4]){
      const foot=terrainHeight(x,z)-1.25;
      kit.rod([x,foot,z],[x,11.16,z],.52,steel);
      kit.rod([x,10.84,z],[x,11.16,z],.63,band);
    }
  }
  for(const side of [-1,1]){
    const edge=300+side*10.4;
    for(const x of [1239,1246]){
      const y=terrainHeight(x+7,edge)+.48;
      kit.rod([x,10.93,edge],[x+7,y,edge],.19,band);
    }
    kit.box(1254.23,11.26,edge,.46,5.38,1.35,rubber);
    for(const y of [9.5,12.73])kit.box(1254.48,y,edge,.095,.23,1.46,band);
    // Double bitts are mounted on pads on the ship and on shore.
    const shore=[1253.08,14,300+side*10.67];
    const ship=[EAST_FERRY_X-11.39,12.55,300+side*15.7];
    for(const [x,y,z] of [shore,ship]){
      kit.box(x,y+.074,z,1.11,.148,1.74,steel);
      for(const end of [-1,1]){
        const center=z+end*.43;
        kit.rod([x,y+.148,center],[x,y+.78,center],.244,rubber);
        kit.rod([x,y+.78,center],[x,y+.88,center],.324,band);
      }
    }
    const point=t=>[
      shore[0]+t*(ship[0]-shore[0]),
      shore[1]+.53+t*(ship[1]-shore[1])-4.4*t*(1-t),
      shore[2]+t*(ship[2]-shore[2])+side*.43
    ];
    for(let i=0;i<10;i++)kit.rod(point(i/10),point((i+1)/10),.068,rope);
  }
}
