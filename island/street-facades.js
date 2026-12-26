// Fractional wall roles use the existing per-instance channel. The same
// finish spans cut window pieces, stair cores and the solid floors above.
export function streetFinish(b){
  if(b.district==='village')return 1;
  const pick=(b.seed^(b.seed>>>6))>>>0;
  if(b.district==='oldtown')return [1.10,1.18,1.10,1.26,1.10,1.18][pick%6];
  if(b.district==='industrial')return pick%2?1.10:1.26;
  if(b.district==='downtown')return [1.34,1.42,1.26,1.34][pick%4];
  return pick%3===0?1.18:1.34;
}

export const streetMasonry=/* glsl */`
    // All city foundations share a 14 m datum. Do not use the height or
    // UV of a cut box to calculate the damp course around an opening.
    float streetHeight=vArtWorld.y-14.;
    float courseY=mod(streetHeight,3.4);
    float groundWet=1.-smoothstep(.1,1.08,streetHeight+.38*patina);
    float belt=1.-smoothstep(0.,.45,3.4-courseY);
    float soot=artNoise(uv*vec2(1.65,.15)+patina*.74);
    float wetRun=smoothstep(.49,.86,soot)*(.45+.55*patina);
    float shade=1.-groundWet*.34-belt*.19-.22*wetRun;
    if(vArtRole<1.3){
      // 14 rows of running bond per scan. World coordinates keep the
      // mortar registered on lintels and across the seams in houseShell.
      vec2 masonryUV=uv*vec2(.768,.78125);
      vec3 scan=texture2D(uBrickD,masonryUV).rgb;
      pbrN=texture2D(uBrickN,masonryUV);
      pbrA=texture2D(uBrickA,masonryUV);
      pbrD=vec4(scan,1.); pbrOn=1.;
      float value=dot(scan,vec3(.23,.68,.09));
      float lime=smoothstep(.16,.28,value)*.82;
      vec3 tint=vArtRole<1.14?vec3(1.75,1.25,1.06):
                vArtRole<1.22?vec3(1.82,1.97,1.70):vec3(.74,1.13,1.33);
      vec3 clay=mix(scan*tint,vec3(1.48,1.44,1.32)*value,lime);
      vec3 salt=mix(clay,vec3(.36,.34,.265),.27*smoothstep(.55,.82,patina+.2*soot));
      diffuseColor.rgb=salt*shade*(.85+.31*patina);
      artSemAO=1.-.16*groundWet;
      artRough=.81-.25*wetRun;
    }else{
      // Light cast stone on civic buildings. Dark spandrels run between
      // the sill and head courses of the taller office blocks.
      pbrOn=1.;pbrUv=uv*.315;
      pbrD=texture2D(uPlasterD,pbrUv);pbrN=texture2D(uPlasterN,pbrUv);pbrA=texture2D(uPlasterA,pbrUv);
      vec2 block=uv*vec2(.565,1./.85);
      block.x+=.5*mod(floor(block.y),2.);
      vec2 edge=abs(fract(block+.5)-.5),aa=max(fwidth(block),vec2(.0005));
      vec2 line=(1.-smoothstep(vec2(.003),.009+aa,edge))*(1.-smoothstep(.04,.23,aa));
      float joint=max(line.x,line.y);
      float vein=artHash(floor(block));
      vec3 stone=mix(diffuseColor.rgb,vec3(.355,.334,.28),.37);
      if(vArtRole>1.38){
        float panel=smoothstep(.77,.81,courseY)*(1.-smoothstep(2.85,2.89,courseY));
        stone=mix(vec3(.082,.108,.128),stone,.9*panel);
      }
      diffuseColor.rgb=stone*(.80+.16*vein-.41*joint)*shade;
      artSemAO=1.-.19*joint;
      artRough=.74-.27*wetRun;
    }
`;
