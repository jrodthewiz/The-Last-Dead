import {clearShot} from './simulation.js';
export function canReachBench(player,b,grid){
 const dx=b.x-player.x,dz=b.z-player.z,d=Math.hypot(dx,dz);
 if(d>=2.65||Math.abs(player.y-b.y)>1.45||d<.01)return false;
 if((dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/d<.35)return false;
 // Stop at the near face of the bench, even on steep ground. Other
 // colliders between the player and this surface still block the reach.
 const t=Math.max(0,1-Math.min(b.w/(2*Math.abs(dx)),b.d/(2*Math.abs(dz))));
 const y=b.y+Math.min(1,b.h)-player.y-1.7,length=Math.hypot(dx*t,y,dz*t);
 return clearShot([player.x,player.y+1.7,player.z],[dx*t/length,y/length,dz*t/length],length,grid);
}
export function canReachPickup(player,target,grid,radius=2.6){
 const dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz);if(d>=radius||Math.abs(player.y-target.y)>3)return false;
 if(d>.65&&(dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/d<.25)return false;
 const origin=[player.x,player.y+1.7,player.z],dy=target.y+.5-origin[1],length=Math.hypot(dx,dy,dz);if(length<.01)return true;
 return clearShot(origin,[dx/length,dy/length,dz/length],Math.max(0,length-.05),grid);
}
