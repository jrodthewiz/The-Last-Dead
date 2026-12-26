// Find the nearest street wall facing this side, once per facade at
// construction. Long sightlines fade into the same bright harbour haze.
// The room itself is still rendered by the existing parallax shader.
export function acrossStreet(buildings,b,side){
 const axis=side<2?'z':'x',along=side<2?'x':'z';
 const depth=side<2?'d':'w',length=side<2?'w':'d';
 const sign=side%2?-1:1;
 let distance=64,roof=14;
 for(const other of buildings){
  if(other===b||other.district==='village')continue;
  const d=sign*(other[axis]-b[axis])-(other[depth]+b[depth])*.5;
  if(d<=1||d>=distance||Math.abs(other[along]-b[along])>=(other[length]+b[length])*.5-1)continue;
  distance=d;
  const t=other.tiers.at(-1);
  roof=other.baseY+t.y+t.h;
 }
 return {distance,roof};
}

export const streetGlazing=/* glsl */`
 // Only sealed city panes have a street cross-section in artMeta.xy.
 // Reproject onto the opposite facade; camera movement moves the
 // reflected floor lines across panes. Keep the tint behind the sash.
 if(vArtMeta.y>2.&&abs(nW.y)<.2){
  vec3 rayW=reflect(vDir,nW);
  float run=vArtMeta.x/max(.12,dot(rayW,nW));
  vec3 hit=vArtWorld+rayW*run;
  float u=dot(hit,tAx);
  vec2 course=vec2(u,hit.y-14.)/3.4;
  vec2 per=abs(fract(course)-.5);
  vec2 footprint=fwidth(course);
  vec2 cell=1.-smoothstep(vec2(.16,.21),vec2(.24,.29)+footprint*.25,per);
  float glass=cell.x*cell.y*(1.-smoothstep(.08,.28,max(footprint.x,footprint.y)));
  float band=.093*(1.-smoothstep(.39,.50,per.y));
  vec3 facing=vec3(.11,.106,.096)*(1.+band-.64*glass);
  float spread=clamp(fwidth(hit.y)+.29,.3,8.);
  float skyline=smoothstep(vArtMeta.y-spread,vArtMeta.y+spread,hit.y);
  vec3 daylight=mix(vec3(.71,.72,.71),vec3(.20,.33,.47),smoothstep(.05,.84,rayW.y));
  float haze=smoothstep(29.,108.,run);
  vec3 view=mix(facing,mix(daylight,vec3(.52,.58,.62),haze),max(skyline,haze));
  float atEye=clamp(-dot(vDir,nW),0.,1.);
  float fres=.083+.46*pow(1.-atEye,3.);
  float salt=artNoise(vec2(wf.x*11.+seed,wf.y*1.8));
  float draw=smoothstep(.03,.18,wf.y+.054*salt);
  vec3 sheen=view*vec3(.80,.94,1.)*fres*(.71+.29*draw)*(.83+.23*salt);
  rEmit=rEmit*(1.-fres*.83)+sheen;
 }
`;
