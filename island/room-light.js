import {Vector2,Vector4} from '../vendor/three.module.js';
import {isCoastalCafe} from './city-identity.js';
import {cafeServicePoint,businessRoomLayout} from './business-spaces.js';

// One nearby shell, selected by its exterior distance. Fade at the threshold
// between rooms so a neighbour cannot turn off a visible patch abruptly.
export const roomLight={uRoomBox:{value:new Vector4()},uRoomHeight:{value:new Vector4(0,0,0,0)},
 uRoomFinish:{value:new Vector4(.12,.074,.033,0)},uRoomService:{value:new Vector2()},uRoomMood:{value:new Vector4()}};
export function createRoomLight(buildings,uniforms=roomLight){
 const rooms=buildings.filter(b=>b.enterable);
 const cafes=new Map(rooms.filter(isCoastalCafe).map(b=>[b,cafeServicePoint(b)]));
 const halls=new Map(rooms.filter(b=>b.cityInterior&&b.district==='oldtown'&&!cafes.has(b))
  .map(b=>[b,businessRoomLayout(b,{id:'office'}).ticket]));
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
  if(!room){height.set(0,0,0,0);uniforms.uRoomMood?.value.set(0,0,0,0);return;}
  const {x:cx,z:cz,w,d,baseY,interiorHeight,id}=room;
  uniforms.uRoomBox.value.set(cx,cz,w*.5,d*.5);
  const customFront=['building-54','building-55','building-78'].includes(id);
  height.set(baseY,interiorHeight||3.4,customFront?1:0,Math.min(1,(Math.sqrt(next)-Math.sqrt(best))*.35));
  const finish=uniforms.uRoomFinish?.value;
  const service=cafes.get(room),bookshop=id==='building-54';
  if(service){
   finish?.set(.146,.105,.068,1);
   uniforms.uRoomService?.value.set(service.x,service.z);
  }
  else if(halls.has(room)){
   const booth=halls.get(room);
   finish?.set(.074,.082,.096,0);
   uniforms.uRoomService?.value.set(booth.x,booth.z);
  }
  else if(bookshop)finish?.set(.072,.080,.078,0);
  else finish?.set(.12,.074,.033,0);
  uniforms.uRoomMood?.value.set(bookshop?1:0,id==='arrival-house'?1:0,(service||halls.has(room))&&!bookshop?1:0,0);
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
   vec2 opening=1.-smoothstep(vec2(.50),.64+spread,abs(q-bay));
   float windowY=1.9+3.4*floor(h/3.4);
   vec2 rise=abs(vec2(h-windowY)+reach*.54);
   vec2 windowHeight=1.-smoothstep(vec2(.58),.87+spread*.86,rise);
   opening*=windowHeight;
   if(h<3.4 && q.y>-.65){
    float door=1.-smoothstep(.50,.64+spread.x,max(0.,abs(q.x)-.86));
    door*=1.-smoothstep(.58,.87+spread.x*.86,abs(h-1.25+reach.x*.4)*.58);
    float frontBay=abs(bay.x);
    if(frontBay<2.8)frontBay+=span.x;
    float frontWindow=1.-smoothstep(.50,.64+spread.x,abs(abs(q.x)-frontBay));
    if(uRoomHeight.z>.5 || frontBay>=uRoomBox.z)frontWindow=0.;
    opening.x=mix(opening.x,max(door,frontWindow*windowHeight.x),smoothstep(-.65,.65,q.y));
   }
   vec2 facing=.55+.45*clamp(artWorldNormal.xz*sign(q)+artWorldNormal.y*.68,vec2(-1.),vec2(1.));
   vec2 skyFlux=opening*facing.yx/(1.+.19*reach*reach);
   float skyLight=skyFlux.x+skyFlux.y;
   float corner=smoothstep(.08,1.45,min(edge.x,edge.y));
   vec3 skylightTint=mix(vec3(.52,.65,.78),vec3(.49,.79,.81),uRoomFinish.w);
   vec3 indirect=skylightTint*skyLight+uRoomFinish.rgb*(.48+.52*corner)*mix(vec3(1.),mix(vec3(.74,.82,.90),vec3(.92,.96,.98),smoothstep(0.,uRoomHeight.y,h)),uRoomMood.x);
   if(uRoomFinish.w>0.){
    vec2 serviceLocal=(q-uRoomService)*vec2(.46,.71);
    float serviceLight=exp(-dot(serviceLocal,serviceLocal))*(1.-smoothstep(2.02,2.74,h));
    indirect+=vec3(.37,.24,.14)*serviceLight;
   }
   // R65 interior vertical light hierarchy: window-lit rooms are not evenly
   // luminous boxes. Ceilings and upper wall corners fall off first, while a
   // narrow floor/wall contact band keeps furniture and thresholds grounded.
   vec3 roomGeoN=normalize(vArtNormal);
   float ceilingFace=smoothstep(.35,.75,abs(roomGeoN.y));
   float ceilingBand=smoothstep(uRoomHeight.y-1.05,uRoomHeight.y-.12,h);
   float floorBand=1.-smoothstep(.08,.62,h);
   float ceilingStain=artNoise(vArtWorld.xz*vec2(.19,.23)+vArtWorld.y*.07);
   indirect*=1.-ceilingBand*(.24+.24*ceilingFace)-floorBand*.07*(1.-corner);
   indirect*=1.-ceilingBand*ceilingFace*(.08+.18*ceilingStain);
   float shadeFalloff=1.;
   if(uRoomMood.z>.5){
    // Tag the existing line of fixtures, including the final short bay.
    // The same 6 m spacing is used by cityInteriorPlan's ceiling frames.
    float extent=uRoomBox.w;
    float count=ceil((2.*extent-6.)/6.);
    float centre=3.-extent+6.*clamp(floor((q.y+extent)/6.),0.,count-1.);
    vec2 toPanel=q-vec2(0.,centre);
    float panelFall=1./(1.+dot(toPanel,toPanel)*.35);
    float lens=(1.-smoothstep(.008,.025,abs(h-3.0825)))*
      (1.-smoothstep(.60,.62,abs(q.x)))*(1.-smoothstep(.235,.25,abs(toPanel.y)));
    float ceiling=1.-smoothstep(.08,.35,3.24-h);
    float splash=(.19+.81*max(artWorldNormal.y,0.))*panelFall;
    vec2 service=q-uRoomService;
    float cafe=uRoomFinish.w;
    vec2 across=mix(service.yx,service.xy,cafe);
    float down=1.-smoothstep(1.92,2.79,h);
    float counter=1./(1.+dot(across*vec2(.36,.92),across*vec2(.36,.92)));
    float cornerFade=smoothstep(.14,.76,min(edge.x,edge.y));
    // Clear glass and the counter lamps are separate light sources.
    // Their spill is modulated by the receiving albedo, never a flat tint.
    indirect*=vec3(.56,.64,.76);
    indirect+=vec3(.39,.54,.72)*skyLight;
    indirect+=vec3(.64,.54,.36)*splash+vec3(.98,.57,.24)*counter*counter*down;
    float slat=1.-smoothstep(.024,.081+.032*reach.y,abs(q.y-bay.y));
    indirect*=1.-.42*slat*opening.y*(1.-smoothstep(.3,3.45,reach.y));
    shadeFalloff=(.59+.32*cornerFade)*(1.-ceiling*.38);
    outgoingLight+=vec3(1.85,1.48,.92)*lens;
   }
   if(uRoomMood.y>.5){
    // Use the same centres as the two lamp cages. Warm spill reaches the
    // panelling while the broad window lobes retain the blue of the rain.
    vec2 lamp=vec2(3.14,2.16);
    vec2 da=q-lamp,db=q+lamp;
    float dy=2.53-h;
    float d2=min(dot(da,da),dot(db,db));
    float shade=.23+.77*smoothstep(-.21,.41,dy);
    float pool=shade/(.76+.38*d2+.22*dy*dy);
    vec3 spill=vec3(1.02,.51,.19)*pool*pool;
    float seam=smoothstep(.00,.21,min(edge.x,edge.y)-.17);
    indirect=(indirect+spill)*mix(.53,1.,seam);
    shadeFalloff=mix(.62,.9,corner)*(.93-.35*ceilingBand);
   }
   float wallFace=step(1.79,vArtMeta.z)*step(vArtMeta.z,9.49);
   float interiorFace=wallFace<.5?1.:max(step(.5,artInRoom),step(.5,artCottageIn));
   float blend=uRoomHeight.w*smoothstep(.08,.22,min(edge.x,edge.y))*interiorFace;
   outgoingLight=mix(outgoingLight,outgoingLight*(.75+.18*corner)*shadeFalloff+diffuseColor.rgb*indirect*artSemAO,blend);
  }
 }`;
