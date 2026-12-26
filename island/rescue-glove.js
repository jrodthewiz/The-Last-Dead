import * as T from '../vendor/three.module.js';

// Work in the bind pose of the grip, so every joint is specified relative
// to the stock. Keep the opposition and index joints through batching.
export function rescueGlove(parent,side,leather,reinforcement){
  const hand=new T.Group(),fingers=new T.Group();
  parent.add(hand);hand.add(fingers);
  const left=side<0;
  const bind=new T.Quaternion().setFromEuler(left?new T.Euler(0,0,-1.1):new T.Euler(-.45,0,.27));
  const inverse=bind.clone().invert();
  const joint=left?new T.Vector3(-.013,-.012,0):new T.Vector3(.016,-.008,0);
  const index=new T.Group(),opposition=new T.Group();
  hand.add(index,opposition);
  const pivots=new Map();
  function hinge(part,pivot){
    pivots.set(part,pivot);
    part.position.copy(pivot).applyQuaternion(inverse);
    part.quaternion.copy(inverse);
  }
  hinge(fingers,joint);
  hinge(index,left?new T.Vector3(-.024,.001,-.027):new T.Vector3(.022,.010,-.005));
  function stitch(part,geometry,mat=leather){
    if(part===hand)geometry.applyQuaternion(inverse);
    else{
      const anchor=pivots.get(part);
      geometry.translate(-anchor.x,-anchor.y,-anchor.z);
    }
    const surface=new T.Mesh(geometry,mat);
    part.add(surface);
    return surface;
  }
  function pad(center,size,turn=0,mat=leather){
    const geo=new T.SphereGeometry(1,14,9).scale(...size).rotateX(turn).translate(...center);
    return stitch(hand,geo,mat);
  }
  function piping(part,points,r,mat=leather,seg=9){
    const ends=points.map(x=>new T.Vector3(...x));
    const path=new T.CatmullRomCurve3(ends);
    stitch(part,new T.TubeGeometry(path,seg,r,8,false),mat);
  }
  // Taper the palm toward the cuff. The dorsal panel is sewn over the
  // metacarpals rather than balanced on top of the thumb.
  const palm=new T.SphereGeometry(1,20,12);
  const p=palm.attributes.position;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),x=p.getX(i),y=p.getY(i);
    p.setXYZ(i,side*(.009+.006*z)+x*(.022+.004*z),.003+y*(.034-.006*z)-.009*z,.049*z);
  }
  palm.computeVertexNormals();
  stitch(hand,palm);
  pad([side*.025,.004,.002],[.011,.028,.039],.12,reinforcement);
  pad([side*.031,.006,.005],[.007,.024,.034],.10);
  // Folded welts along the thumb side and tapered padded knuckles.
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.018;
    pad([side*(.029-.002*Math.abs(i-1)),.003,z],[.009,.017-i*.001,.0081],-.14);
    if(!left&&i===0)continue;
    const drop=.030-.001*i,wrap=left?.041-.004*i:.037-.002*i;
    const points=[[side*.024,.001,z],[side*.021,-.015,z],
      [side*.003,-drop,z-.002],[-side*(wrap*.66),-drop+.001,z-.003],
      [-side*wrap,-drop+.013,z-.004]];
    const hingeGroup=i===0?index:fingers;
    piping(hingeGroup,points,.0097-.00043*i);
    stitch(hingeGroup,new T.SphereGeometry(.0097-.00043*i,10,6).translate(...points[4]));
  }
  for(const d of [-1,1]){
    piping(hand,[[side*.024,d*.018,.032],[side*.032,d*.022,.015],
      [side*.031,d*.023,-.014],[side*.024,d*.017,-.033]],.00145,reinforcement,6);
  }
  const thumb=left?[[-.02,.014,.032],[-.023,.029,.008],[-.016,.033,-.017],[-.011,.026,-.038]]:
    [[.009,.008,.025],[-.004,.020,.016],[-.020,.017,.013],[-.029,.004,.012]];
  const tip=thumb[3];
  hinge(opposition,new T.Vector3(...thumb[0]));
  piping(opposition,thumb,.0118);
  stitch(opposition,new T.SphereGeometry(1,14,9).scale(.010,.011,.012).translate(...tip));
  piping(opposition,[thumb[0],thumb[1],thumb[2]].map(([x,y,z])=>[x+side*.010,y+.004,z]),.0018,reinforcement);
  if(!left){
    // In the closed pose the fingertip rests inside the guard. Hinge from
    // the first knuckle so the finger can lift clear before charging.
    const path=[[.022,.010,-.005],[.031,.026,-.040],[-.003,.017,-.070],[-.021,.012,-.076]];
    piping(index,path,.0075,leather,13);
    stitch(index,new T.SphereGeometry(.0075,10,7).translate(...path[3]));
  }
  return {hand,fingers,index,opposition,open(value,travel=.5,press=0){
    // Open the web early, let the index find the new contact first, then
    // close the remaining fingers. Travel always runs from zero to one.
    const lead=value*(1.29-.58*travel);
    fingers.quaternion.copy(inverse);
    fingers.rotateZ(side*value*.71);
    index.quaternion.copy(inverse);
    if(left){
      index.rotateZ(-.80*lead);
      index.rotateX(.19*value);
    }else{
      index.rotateY(-.54*lead+.077*press);
      index.rotateX(.11*lead);
    }
    opposition.quaternion.copy(inverse);
    opposition.rotateZ(-side*.47*lead);
    opposition.rotateX(.19*value);
  }};
}
