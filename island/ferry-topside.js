// Upper works share the pier's enamel and metal batches. The bridge roof
// tops out at 23.50 m and the boat deck at 18.60 m.
export function ferryTopside(kit,x){
  const cream=0xd5d1ba,metal=0x455755,soot=0x273334,red=0xa05437;
  const z=297.45;
  // Uptake from the engine room, intake louvres and paired exhaust trunks.
  kit.box(x,19.85,z,4.6,2.5,5.1,cream);
  kit.box(x,21.22,z,4.78,.24,5.28,metal);
  kit.box(x,23.29,z,3.48,3.9,3.98,red);
  kit.box(x,24.1,z,3.51,.54,4.01,cream);
  kit.box(x,25.59,z,3.5,.70,4.0,soot);
  kit.box(x,25.99,z,3.73,.10,4.2,metal);
  for(const s of [-1,1]){
    kit.box(x+s*2.32,19.92,z,.09,1.45,3.24,soot);
    for(let i=0;i<5;i++)kit.box(x+s*2.39,19.35+.29*i,z,.1,.095,3.3,metal);
    const pipe=x+s*.87;
    kit.rod([pipe,26.04,z+.52],[pipe,26.96,z+.52],.46,soot);
    kit.rod([pipe,26.72,z+.52],[pipe,26.86,z+.52],.52,metal);
  }
  // Raked tripod supported on the wheelhouse, with a radar scanner
  // housing, spreader, radio aerials and a masthead lantern.
  const foot=23.5,top=28.35;
  for(const s of [-1,1]){
    kit.rod([x+s*1.35,foot,290.4],[x,top,289.2],.115,cream);
    kit.rod([x+s*1.65,foot,286.6],[x+s*1.65,26.35,286.6],.053,metal);
    kit.rod([x+s*1.65,26.35,286.6],[x+s*1.65,28.3,286.6],.026,cream);
    kit.rod([x+s*1.64,27,289.2],[x+s*1.64,27.5,289.2],.095,soot);
  }
  kit.rod([x,foot,288],[x,top,289.2],.154,cream);
  kit.box(x,26.95,289.2,3.84,.13,.52,metal);
  kit.box(x,top,289.2,1.4,.19,1.23,metal);
  kit.rod([x,top,289.2],[x,28.95,289.2],.32,cream);
  kit.box(x,29.08,289.2,3.74,.26,.41,cream,.60);
  kit.rod([x,23.5,292.1],[x,30.3,292.1],.085,metal);
  kit.rod([x,30.1,292.1],[x,30.48,292.1],.18,cream);
  kit.rod([x,29.1,292.1],[x,27.4,289.48],.055,metal);
}
