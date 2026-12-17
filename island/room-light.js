import {Vector4} from '../vendor/three.module.js';

// One nearby shell, selected by its exterior distance. Fade at the threshold
// between rooms so a neighbour cannot turn off a visible patch abruptly.
export const roomLight={uRoomBox:{value:new Vector4()},uRoomHeight:{value:new Vector4(0,0,0,0)}};
export function createRoomLight(buildings,uniforms=roomLight){
 const rooms=buildings.filter(b=>b.enterable);
 return ({x,z})=>{
  let best=144,next=144,room;
  for(const b of rooms){
   const dx=Math.max(0,Math.abs(x-b.x)-b.w*.5);
   if(dx*dx>=next)continue;
   const dz=Math.max(0,Math.abs(z-b.z)-b.d*.5),d=dx*dx+dz*dz;
   if(d<best){next=best;best=d;room=b;}
   else if(d<next)next=d;
  }
  const height=uniforms.uRoomHeight.value;
  if(!room){height.set(0,0,0,0);return;}
  const {x:cx,z:cz,w,d,baseY,interiorHeight,id}=room;
  uniforms.uRoomBox.value.set(cx,cz,w*.5,d*.5);
  const customFront=['building-54','building-55','building-78'].includes(id);
  height.set(baseY,interiorHeight||3.4,customFront?1:0,Math.min(1,(Math.sqrt(next)-Math.sqrt(best))*.35));
 };
}

// Mirror houseShell's 1.25m windows, rows and three-metre entrance. Project
// soft skylight inward from the nearest bay on each axis. No extra lights or
// reflection passes. All lighting here is scene-linear, before the film pass.
export const roomLightGLSL=`
 if(uRoomHeight.w>0.){
  vec2 q=vArtWorld.xz-uRoomBox.xy;
  float h=vArtWorld.y-uRoomHeight.x;
  vec2 edge=uRoomBox.zw-abs(q);
  if(min(edge.x,edge.y)>.08 && h>.16 && h<uRoomHeight.y-.12){
   vec2 size=2.*uRoomBox.zw;
   vec2 span=size/max(vec2(1.),floor(size/3.4));
   vec2 bay=(floor((q+uRoomBox.zw)/span)+.5)*span-uRoomBox.zw;
   vec2 reach=edge.yx;
   vec2 spread=.26+reach*.44;
   vec2 gap=abs(q-bay);
   bool front=q.y>0. && h<3.4;
   bool door=front && abs(q.x)<2.8;
   if(door)gap.x=max(0.,abs(q.x)-.86);
   vec2 opening=1.-smoothstep(vec2(.50),.64+spread,gap);
   if(front && !door && (abs(bay.x)<2.8 || uRoomHeight.z>.5))opening.x=0.;
   float windowY=1.9+3.4*floor(h/3.4);
   vec2 rise=abs(vec2(h-windowY)+reach*.54);
   if(door)rise.x=abs(h-1.25+reach.x*.4)*.58;
   opening*=1.-smoothstep(vec2(.58),.87+spread*.86,rise);
   vec2 facing=.55+.45*clamp(artWorldNormal.xz*sign(q)+artWorldNormal.y*.68,vec2(-1.),vec2(1.));
   vec2 skyFlux=opening*facing.yx/(1.+.19*reach*reach);
   float skyLight=skyFlux.x+skyFlux.y;
   float corner=smoothstep(.08,1.45,min(edge.x,edge.y));
   vec3 indirect=vec3(.52,.65,.78)*skyLight+vec3(.12,.074,.033)*(.48+.52*corner);
   float blend=uRoomHeight.w*smoothstep(.08,.22,min(edge.x,edge.y));
   outgoingLight=mix(outgoingLight,outgoingLight*(.75+.18*corner)+diffuseColor.rgb*indirect*artSemAO,blend);
  }
 }`;
