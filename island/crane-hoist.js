import * as T from '../vendor/three.module.js';

// The hook bends in the same plane as the sheave. Taper the forged tip
// and bury the top end of the tube in the swivel collar.
function hookGeometry(){
  const curve=new T.CatmullRomCurve3([
    [0,.05],[0,-.125],[-.105,-.245],[-.185,-.4],[-.125,-.57],
    [.045,-.64],[.214,-.57],[.266,-.44],[.29,-.32],[.318,-.26],
  ].map(([x,y])=>new T.Vector3(x,y,0)));
  const steps=24,sides=9;
  const g=new T.TubeGeometry(curve,steps,.083,sides,false);
  const p=g.attributes.position,point=new T.Vector3(),axis=new T.Vector3();
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    curve.getPointAt(t,axis);
    const scale=1.04+.14*Math.sin(t*Math.PI)-1.035*T.MathUtils.smoothstep(t,.69,1);
    for(let j=0;j<=sides;j++){
      const k=i*(sides+1)+j;
      point.fromBufferAttribute(p,k).sub(axis).multiplyScalar(scale).add(axis);
      p.setXYZ(k,point.x,point.y,point.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function craneHoist(kit,x,z){
  const steel=0x495256,wire=0x20292b,yellow=0xb88739,pin=0x858a83;
  const box=(u,y,v,w,h,d,col)=>kit.box(x+u,y,z+v,w,h,d,col,0,0);
  const disk=(u,y,v,r,d,col)=>kit.add('dial',x+u,y,z+v,r,r,d,col,0,null,0);
  // Girder underside is at 30.15 m. Cable falls meet the pulley tangents.
  box(0,29.96,0,1.68,.38,1.46,steel);
  box(0,29.72,0,1.43,.17,1.25,wire);
  disk(0,29.57,0,.30,1.05,steel);
  for(const side of [-1,1]){
    box(side*.735,30.16,0,.18,.73,1.68,yellow);
    disk(0,29.57,side*.55,.178,.077,pin);
    kit.rod([x+side*.36,29.75,z],[x+side*.36,18.40,z],.023,wire);
  }
  disk(0,18.40,0,.37,.19,wire);
  const diagonal=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-.48);
  for(const side of [-1,1]){
    box(0,18.4,side*.135,.89,.69,.083,yellow);
    for(const u of [-.255,0,.255]){
      kit.add('box',x+u,18.40,z+side*.179,.098,.702,.014,wire,0,diagonal,0);
    }
    disk(0,18.4,side*.193,.137,.044,steel);
    disk(0,18.4,side*.224,.072,.035,pin);
    for(const u of [-.365,.365])for(const y of [18.141,18.659])disk(u,y,side*.192,.034,.037,pin);
  }
  box(0,18.025,0,.68,.119,.351,steel);
  kit.add('cylinder',x,17.886,z,.145,.21,.145,steel,0,null,0);
  kit.add('cylinder',x,17.811,z,.161,.06,.161,pin,0,null,0);
  kit.geometries['gantry-hook']??=hookGeometry();
  kit.add('gantry-hook',x,17.79,z,1,1,1,steel,0,null,0);
  kit.rod([x+.03,17.66,z],[x+.29,17.49,z],.019,pin);
}
