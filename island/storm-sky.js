import * as T from '../vendor/three.module.js';

// The upper hemisphere is stored north-up. The same projection is used for
// looking into the sky and tracing the skyward lobe of wet surfaces.
export const storm={uStorm:{value:null},uStormReady:{value:false}};
if(typeof document!=='undefined'){
  new T.TextureLoader().load(new URL('../assets/pbr/kloppenheim-clouds.webp',import.meta.url).href,texture=>{
    texture.wrapS=T.RepeatWrapping;
    texture.colorSpace=T.SRGBColorSpace;
    storm.uStorm.value=texture;
    storm.uStormReady.value=true;
  },undefined,()=>{}); // The procedural rain sky is always available.
}
export const stormLight=`
 uniform sampler2D uStorm;
 uniform bool uStormReady;
 vec3 cloudRadiance(vec3 dir,float seconds,float blur){
   // Slow, bounded advection. Keep the broad break facing the sun while
   // the cloud deck moves and avoid sampling across the azimuth seam.
   vec3 d=normalize(dir+vec3(.038,0.,-.023)*sin(.011*seconds)*dir.y);
   vec2 uv=vec2(atan(d.z,d.x+1e-7)*.15915494+.187,asin(clamp(d.y,0.,1.))*.63661977);
   vec3 film=textureLod(uStorm,uv,blur).rgb;
   float lum=dot(film,vec3(.2126,.7152,.0722));
   float slit=1.-smoothstep(.025,.26,d.y);
   // The overcast retains a blue shoulder. A thinner edge near the
   // horizon admits low, amber skylight into both wet stone and water.
   vec3 cold=mix(film,vec3(lum),.68)*vec3(.55,.74,.91);
   vec3 backlight=vec3(.80,.74,.61)*smoothstep(.31,.98,lum);
   vec3 sky=cold*(.39+lum*.92)+backlight*(.92+.51*slit);
   float low=1.-smoothstep(.035,.41,d.y);
   float breakLight=smoothstep(.062,.45,lum)*low;
   float sunFacing=max(0.,dot(dir,vec3(-.5999,.7042,.3756)));
   float forward=sunFacing*sunFacing;
   forward*=forward*forward;
   sky+=vec3(.17,.15,.121)*slit*(.52+lum);
   sky+=vec3(.96,.65,.34)*breakLight*breakLight;
   sky+=vec3(1.48,1.15,.78)*forward*smoothstep(.08,.67,lum);
   // Match the waterline to the fog covering the far coast. Thin
   // aerosol scattering also lifts the base of the storm to leeward.
   float veil=1.-smoothstep(.01,.33,d.y);
   sky+=vec3(.032,.044,.061)*veil;
   return mix(vec3(.565,.587,.585),sky,smoothstep(-.012,.188,d.y));
 }
`;
