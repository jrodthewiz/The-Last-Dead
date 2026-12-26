import * as T from '../vendor/three.module.js';

// A sealed mechanical watch. Pack the bezel, rubber, lume and hands into
// one mesh. Only the sweep hand moves, four ticks per game second.
export function rescueWatch(parent){
  const positions=[],colors=[],normals=[],indices=[];
  const tint=new T.Color();
  function add(g,c,x,y,z,angle=0){
    if(angle)g.rotateZ(angle);
    g.translate(x,y,z);
    tint.setHex(c);
    const {position:p,normal:n}=g.attributes,offset=positions.length/3;
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(tint.r,tint.g,tint.b);
    }
    for(let i=0;i<(g.index?.count??p.count);i++)indices.push(offset+(g.index?g.index.getX(i):i));
    g.dispose();
  }
  const rubber=0x23282a,alloy=0xa4a99e,lume=0xffefc5,night=0x142428,amber=0xe76b24;
  const ring=(inside,outside,z,c)=>add(new T.RingGeometry(inside,outside,40),c,0,0,z);
  const drum=(r,b,h,z,c)=>add(new T.CylinderGeometry(r,b,h,40,1,r>.01).rotateX(Math.PI/2),c,0,0,z);
  const tick=(a,r,w,h,z,c)=>add(new T.PlaneGeometry(w,h),c,-Math.sin(a)*r,Math.cos(a)*r,z,a);
  const strap=new T.LatheGeometry([[.063,-.018],[.068,-.015],[.068,.015],[.063,.018]].map(([x,y])=>new T.Vector2(x,y)),36);
  strap.scale(1,1,.922);
  add(strap,rubber,0,0,-.062);
  for(const sign of [-1,1]){
    for(const edge of [-1,1])add(new T.BoxGeometry(.012,.007,.012),alloy,sign*.030,edge*.016,-.001);
    add(new T.BoxGeometry(.014,.029,.006),rubber,sign*.035,0,-.004);
    for(let k=0;k<3;k++)add(new T.BoxGeometry(.002,.027,.003),0x3f4542,sign*(.032+k*.004),0,-.001);
  }
  drum(.030,.032,.009,.002,rubber);
  drum(.031,.028,.004,.008,alloy);
  drum(.029,.031,.002,.011,0x454946);
  ring(.0286,.0297,.0121,alloy);
  ring(.0227,.0286,.0122,0x192023);
  ring(.0216,.0227,.0123,0xd3c18c);
  ring(0,.0216,.0122,night);
  const tau=2*Math.PI;
  for(let k=0;k<60;k++){
    const a=k*tau/60;
    if(k%5===0)tick(a,.0179,k%15===0?.004:.0029,.0055,.0127,lume);
    tick(a,.0256,k%5===0?.00185:.00085,k%5===0?.004:.0017,.01265,k===0?amber:alloy);
  }
  // Machined grip around the rim, including a double-width index at
  // twelve. Keep all 36 ridges in the existing static metal batch.
  for(let k=0;k<36;k++){
    const a=k*tau/36;
    const g=new T.BoxGeometry(k?.0025:.0041,.0026,.0048);
    add(g,k%3?0x758281:alloy,-Math.sin(a)*.0306,Math.cos(a)*.0306,.0088,a);
  }
  // Long minute hand, luminous hour hand and a recessed central hub.
  tick(1.05,.0064,.0038,.014,.013,lume);
  tick(-.97,.0083,.0026,.019,.0134,lume);
  drum(.002,.0024,.001,.014,alloy);
  add(new T.CylinderGeometry(.0036,.0036,.006,12).rotateZ(Math.PI*.5),alloy,.031,-.008,.005);
  const shell=new T.BufferGeometry();
  shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shell.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  shell.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shell.setIndex(indices);
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  // Shade the domed glass on the dial itself. The world-up reflection
  // follows wrist roll and does not add a transparent shell or a depth sort.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vDial;varying vec3 vCurve;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       vDial=position;
       vCurve=normalMatrix*vec3(position.xy*8.2,0.);`);
    shader.fragmentShader='varying vec3 vDial;varying vec3 vCurve;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
       float r=length(vDial.xy);
       float crystal=(1.-smoothstep(.0208,.0222,r))*smoothstep(.011,.0121,vDial.z);
       vec3 viewRay=normalize(vViewPosition);
       vec3 lens=normalize(normal+vCurve);
       float reflected=dot(reflect(-viewRay,lens),viewMatrix[1].xyz);
       float silver=smoothstep(.13,.48,reflected)*(1.-smoothstep(.48,.69,reflected));
       float grazing=1.-max(0.,dot(viewRay,lens));
       float steel=smoothstep(.028,.030,r)*step(.006,vDial.z);
       vec3 cloud=vec3(.37,.48,.54)*(.18+.82*silver);
       outgoingLight+=cloud*(crystal*(.062+.31*grazing*grazing)+steel*.18);
       #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>'rescue-watch-crystal-v1';
  const watch=new T.Mesh(shell,mat);
  watch.name='Blackwater station watch';
  watch.position.set(-.008,.018,.0615);watch.rotation.y=-.13;
  parent.add(watch);
  const hand=new T.Mesh(new T.PlaneGeometry(.00135,.024).translate(0,.007,.0148),
    new T.MeshBasicMaterial({color:amber}));
  watch.add(hand);
  return time=>{hand.rotation.z=-Math.PI*2*(Math.floor(time*4)%240)/240;};
}
