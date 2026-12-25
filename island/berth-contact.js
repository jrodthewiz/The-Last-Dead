import * as T from '../vendor/three.module.js';

// Keep footprints with the objects that own them. Only continuous receivers
// take a shadow, so an upper case never paints across a gap in the slats.
export function quayContact(kit,x,floor,z,w,d,spread,opacity,yaw=0,radius=.05){
  (kit.quayContacts??=[]).push({x,floor,z,w,d,spread,opacity,yaw,radius});
}

// One batch of feathered outlines for the entire berth. Vertex alpha
// preserves the asphalt detail and lets the wet reflection fall off too.
export function quayShadowMesh(contacts){
  const positions=[],colors=[],indices=[];
  for(const {x,floor,z,w,d,spread,opacity,yaw,radius} of contacts){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const r=Math.min(w/2,d/2,radius),a=w/2-r,b=d/2-r;
    const circle=a===0&&b===0,segments=circle?16:20;
    const base=positions.length/3;
    function point(u,v,alpha){
      positions.push(x+c*u+s*v,floor+.005,z-s*u+c*v);
      colors.push(1,1,1,opacity*alpha);
    }
    point(0,0,1);
    for(const [ring,[offset,alpha]] of [[0,1],[.24,.46],[.58,.15],[1,0]].entries()){
      const start=positions.length/3;
      for(let k=0;k<segments;k++){
        const q=Math.floor(k/5);
        const t=circle?k*Math.PI/8:(q+(k%5)/4)*Math.PI/2;
        const reach=r+spread*offset;
        point((q===0||q===3?a:-a)+Math.cos(t)*reach,(q<2?b:-b)+Math.sin(t)*reach,alpha);
        const j=start+k,next=start+(k+1)%segments;
        if(!ring)indices.push(base,next,j);
        else indices.push(j-segments,next,j,next-segments,next,j-segments);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({color:0x040809,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Freight contact shadows';
  mesh.renderOrder=1;
  return mesh;
}
