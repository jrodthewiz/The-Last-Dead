// The playable pier stops at x=1254. Its former slip was uphill of the
// waterline. Keep the flared shell over the deep side of the bank.
export const EAST_FERRY_X=1282;
const beam=26,length=66,height=14.05;

// Half breadth along the keel. A fine entry forward and a broad transom aft.
const stations=[[-33,.032],[-32,.23],[-30,.48],[-27,.72],[-23,.9],[-18,.98],[-13,1],[19,1],[25,.98],[29,.9],[31,.79],[32,.62]];
// The hull is convex in plan. Express each side plate as an inward
// half-plane in normalized section space, so the water can follow the
// actual taper at any wave height without a wake mesh or a depth pass.
export function ferryWaterline(){
 const cuts=[[0,-1,33],[0,1,32]];
 for(let i=1;i<stations.length;i++){
  const [z,r]=stations[i-1],[end,tip]=stations[i];
  const slope=(tip-r)/(end-z),k=1/Math.hypot(1/10.68,slope/.9);
  cuts.push([k,-k*slope,k*(r-z*slope)]);
 }
 return cuts;
}
export const hullDistanceGLSL=ferryWaterline().map(([a,b,c])=>
 '   hullGap=max(hullGap,dot(section,vec2('+a.toFixed(6)+','+b.toFixed(6)+'))-('+c.toFixed(6)+'));'
).join('\n');

export function ferryShell(T){
  const perimeter=[...stations,...stations.slice().reverse().map(([z,x])=>[z,-x])];
  const pos=[],uv=[],index=[];
  function vertex(x,y,z,finish){
    pos.push(x/beam,(y+1.5)/height-.5,z/length);
    // The first UV component selects a paint band. The second stays in
    // hull height for the existing salt and seam weathering.
    uv.push(finish,(y+1.5)/height);
    return pos.length/3-1;
  }
  function ring(y,width,reach,finish){
    return perimeter.map(([z,k])=>vertex(k*width,y,z*reach,finish));
  }
  function plate(low,high,finish){
    const a=ring(...low,finish),b=ring(...high,finish);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      index.push(a[i],b[i],b[j],a[i],b[j],a[j]);
    }
  }
  function lid(shape,up,finish){
    const center=vertex(0,shape[0],0,finish),rim=ring(...shape,finish);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      index.push(center,rim[up?j:i],rim[up?i:j]);
    }
  }
  const keel=[-1.5,9.2,.858],boot=[.85,11.25,.92],chine=[2.8,12.1,.97];
  const rub=[5.42,12.58,.989],lip=[5.54,13,1],belt=[5.94,13,1],deck=[6.35,12.83,.997];
  plate(keel,boot,1);
  plate(boot,chine,0);
  plate(chine,rub,0);
  plate(rub,lip,2);
  plate(lip,belt,2);
  plate(belt,deck,3);
  lid(deck,true,4);lid(keel,false,0);
  // The passenger deck overhangs the open vehicle lanes below it.
  const sole=[11.88,12.78,.912],rim=[12.36,12.78,.912],top=[12.55,12.78,.912];
  lid(sole,false,4);plate(sole,rim,3);plate(rim,top,0);lid(top,true,4);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function berthFerry(kit,T){
  const x=EAST_FERRY_X;
  kit.geometries['ferry-shell']=ferryShell(T);
  kit.add('ferry-shell',x,height/2-1.5,300,beam,height,length,0x315e61,0,null,.375);
  const ivory=0xc8c7ae,green=0x445e59,tar=0x253539;
  // Load-bearing engine casing and web frames under the saloon.
  kit.box(x,9.115,300,7.9,5.53,36,green);
  for(const side of [-1,1]){
    kit.box(x+side*10.86,11.51,300,.46,.74,38,green);
    for(let z=282;z<=318;z+=6){
      const u=x+side*10.86;
      kit.box(u,8.745,z,.44,4.79,.56,ivory);
      kit.box(u,6.66,z,.57,.62,.72,tar);
      for(const dir of [-1,1])kit.rod([u,9.79,z],[u,11.37,z+dir*1.43],.16,ivory);
    }
    kit.box(x+side*10.88,6.96,300,.35,1.22,36.6,ivory);
    kit.box(x+side*10.88,7.64,300,.44,.14,36.6,green);
  }
  return x;
}
