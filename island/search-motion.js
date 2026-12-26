export const SEARCH_DURATION=1.15;
export function searchFocused(s,c){
 const dx=c.x-s.x,dz=c.z-s.z,dy=c.y+.44-s.y-1.7,d=Math.hypot(dx,dy,dz);
 return d<.01||(dx*Math.sin(s.yaw)*Math.cos(s.pitch)+dy*Math.sin(s.pitch)-dz*Math.cos(s.yaw)*Math.cos(s.pitch))/d>.45;
}
const smooth=(t,a,b)=>{const p=Math.max(0,Math.min(1,(t-a)/(b-a)));return p*p*(3-2*p);};
// The lid and its lifting hand share this timeline. Inventory is revealed by
// the gameplay owner only after the search completes.
export const searchLidAngle=time=>-1.15*smooth(time,.22,.74);
export function punchMotion(time,active){
 const drive=smooth(time,.035,.19)*(1-smooth(time,.23,.49));
 return active?{x:.23-drive*.14,y:-.28+drive*.13,z:-.48-drive*.57,drive}:{x:.23,y:-.25+drive*.015,z:-.43-drive*.035,drive:0};
}

// Time in seconds, shared with the hit test. The non-dominant hand
// rises first, both palms arrive at contact and the right peels back first.
// All curves are absolute, so a zero-time redraw cannot accumulate drift.
export function shoveMotion(t,right,out={}){
 const side=right?1:-1;
 const raise=smooth(t,right?.021:0,right?.152:.127);
 const brace=raise*(1-smooth(t,right?.25:.30,right?.50:.55));
 const load=smooth(t,0,.056)*(1-smooth(t,.056,.151));
 const push=smooth(t,right?.052:.042,.17);
 const reach=push*(1-smooth(t,right?.192:.216,right?.399:.448));
 const release=smooth(t,.204,.322)*(1-smooth(t,.322,.52));
 const contact=smooth(t,.13,.17)*(1-smooth(t,.19,.28));
 out.x=side*(.193+.046*load+.042*release-.035*reach);
 out.y=-.298+.114*brace+.050*reach-.022*load-side*.024*brace-.064*release;
 out.z=-.483+.105*load-.37*reach+.043*release;
 out.roll=side*(.33*load+.20*brace-.16*contact+.21*release);
 out.pitch=.27*load-.075*reach+.29*release;
 out.palm=raise*(1-.60*smooth(t,right?.28:.32,.54));
 out.curl=.09+.18*load-.09*contact+.29*release;
 out.reach=reach;
 return out;
}
