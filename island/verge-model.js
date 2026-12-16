import * as T from '../vendor/three.module.js';

// Local dimensions come from the original bounds so navigation and the
// physical support surface keep their authored extent.
export function vergeModel(name,bounds){
  const grass=name.includes('grass');
  if(!grass&&!name.startsWith('tree-log'))return null;
  const pos=[],colors=[],v=(x,y,z)=>new T.Vector3(x,y,z);
  function face(a,b,c,tone){
    for(const p of [a,b,c]){
      pos.push(p.x,p.y,p.z);
      colors.push(tone.r*p.light,tone.g*p.light,tone.b*p.light);
    }
  }
  const point=(p,light)=>Object.assign(p,{light});
  if(grass){
    const clump=name==='grass-large',n=clump?32:22;
    for(let i=0;i<n;i++){
      const a=i*2.39996,x=Math.cos(a),z=Math.sin(a),r=.39*Math.sqrt(i/n);
      const h=(clump?.43:.26)*(1-r)*(.79+.24*Math.cos(i*4.5));
      const w=.007+.006*(i%3),bend=.05+.13*(i%5)/4;
      const blade=(s,t)=>point(v(x*(r+bend*t*t)-z*w*s+.1*t*t,h*t,z*(r+bend*t*t)+x*w*s),.52+t*.70);
      const l=blade(-1,0),b=blade(1,0),m=blade(-.61,.64),k=blade(.61,.64),tip=blade(0,1);
      const tone=new T.Color([0x788047,0x95924f,0x515e35,0xb0985c,0x667843][i%5]);
      face(l,b,m,tone);face(m,b,k,tone);face(m,k,tip,tone);
    }
  }else{
    const alongX=bounds.max.x-bounds.min.x>bounds.max.z-bounds.min.z;
    function stem(base,delta,radius,end,n){
      const dir=delta.clone().normalize(),u=v(0,0,1);
      if(Math.abs(dir.z)>.9)u.set(1,0,0);
      u.cross(dir).normalize();
      const w=dir.clone().cross(u),rings=[];
      for(const t of (n>8?[0,.12,.56,1]:[0,.53,1])){
        const ring=[];
        for(let j=0;j<n;j++){
          const a=j*2*Math.PI/n+Math.sin(t*6)*.072;
          const r=radius*(1-(1-end)*t)*(1+.077*Math.cos(j*4.1)+.04*Math.sin(j+t*5));
          const p=base.clone().addScaledVector(delta,t+((t===1||!t) ? .012*Math.sin(j*4):0))
            .addScaledVector(u,r*Math.cos(a)).addScaledVector(w,r*Math.sin(a));
          ring.push(point(p,.86+.15*Math.sin(j*4.24)+.12*t));
        }
        rings.push(ring);
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        for(let i=1;i<rings.length;i++){
          const a=rings[i-1],b=rings[i],tone=new T.Color([0x645444,0x514938,0x74614a,0x504737,0x736645][j%5]);
          face(a[j],a[k],b[j],tone);face(b[j],a[k],b[k],tone);
        }
        for(const t of [0,1]){
          const edge=rings[t*(rings.length-1)],center=point(base.clone().addScaledVector(delta,t),.63);
          face(center,edge[j],edge[k],new T.Color(0xb19167));
        }
      }
    }
    stem(v(-.5,0,0),v(1,.012,0),.087,.69,20);
    stem(v(-.24,.026,0),v(-.075,.112,.064),.032,.42,8);
    stem(v(.17,.013,0),v(.07,.11,-.13),.023,.39,7);
    if(!alongX)for(let i=0;i<pos.length;i+=3)[pos[i],pos[i+2]]=[pos[i+2],pos[i]];
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingBox();
  const center=bounds.getCenter(v()),local=g.boundingBox.getCenter(v()),size=bounds.getSize(v());
  const scale=Math.max(size.x,size.z);
  g.translate(-local.x,-g.boundingBox.min.y,-local.z);
  g.scale(scale,scale,scale);
  g.translate(center.x,bounds.min.y-(grass?.035:.014)*scale,center.z);
  return g;
}
