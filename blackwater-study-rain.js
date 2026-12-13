import {ferryTickets} from './island/ferry-queue.js';
import * as T from './vendor/three.module.js';

// One deterministic field for the entire street. Each segment is a shutter
// interval in a slanting shower. Near drops are sparse to keep the face clear.
export function squall(root){
  let seed=11204;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const positions=[],weights=[];
  for(let i=0;i<2400;i++){
    const x=184+random()*35,z=49+random()*14,y=random()*8;
    const speed=6+random()*4;
    for(const end of [0,1]){
      positions.push(x,y,z);
      weights.push(speed,end);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('motion',new T.Float32BufferAttribute(weights,2));
  const time={value:0};
  const amount={value:1};
  const drops=new T.LineSegments(geometry,new T.ShaderMaterial({
    uniforms:{time,amount},
    vertexShader:`
      attribute vec2 motion;
      uniform float time,amount;
      varying float strength;
      void main(){
        vec3 p=position;
        float h=mod(p.y-time*motion.x,8.)-motion.y*motion.x*.022;
        p.z+=(8.-h)*.18;
        p.y=h;
        float lit=1.-smoothstep(0.,4.,length(p.xz-vec2(207.4,51.4)));
        float dist=distance(cameraPosition,p);
        strength=amount*(.105+lit*.26)*smoothstep(1.6,4.,dist)*(1.-smoothstep(12.,32.,dist))
          *smoothstep(.05,.3,h)*(.96-motion.y*.8);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){gl_FragColor=vec4(.79,.9,.99,strength);}
    `,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  root.add(drops);

  // Scattered ferry stubs, wet leaves and grit accumulate near the two drains.
  const litter=ferryTickets(random);
  const grit=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.85}),520);
  const pose=new T.Object3D(),tint=new T.Color();
  for(let i=0;i<grit.count;i++){
    const x=196+random()*23;
    const z=i<395?50.03+Math.pow(random(),3)*1.63:59.37+random()*2.58;
    const size=.014+.086*random()**2;
    pose.position.set(x,.052+size*.09,z);
    pose.scale.set(size,size*(.08+.25*random()),size*(.35+random()));
    pose.rotation.set(0,random()*6.28,.13);
    pose.updateMatrix();
    grit.setMatrixAt(i,pose.matrix);
    grit.setColorAt(i,tint.setHSL(.06+random()*.06,.18+.3*random(),.06+.36*random()));
  }
  for(let i=0;i<litter.count;i++){
    const x=205+random()*13;
    const z=i<26?50.2+random()**2*2.3:53.3+(x-205)*.31+random()*1.3;
    pose.position.set(x,.053,z);
    pose.rotation.set(0,random()*6.28,0);
    pose.scale.setScalar(.55+.53*random());
    pose.updateMatrix();
    litter.setMatrixAt(i,pose.matrix);
    litter.setColorAt(i,tint.setScalar(.42+random()*.56));
  }
  litter.receiveShadow=grit.receiveShadow=true;
  root.add(litter,grit);

  // Low spray breaking up the hard horizon. Fade to zero at all four edges.
  const vapor=new T.Mesh(new T.PlaneGeometry(19,2.8),new T.ShaderMaterial({
    uniforms:{time,veil:{value:new T.Color()}},
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform float time;
      uniform vec3 veil;
      void main(){
        float x=vUv.x;
        float low=.23+.08*sin(18.*x+time*.55)+.04*cos(43.*x-time*.42);
        float field=exp(-13.*abs(vUv.y-low))+.36*exp(-10.*abs(vUv.y-low-.23));
        float a=smoothstep(.0,.15,x)*smoothstep(.0,.15,1.-x)*smoothstep(0.,.16,vUv.y);
        gl_FragColor=vec4(veil,field*a*.31);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,side:T.DoubleSide
  }));
  vapor.position.set(197,1.43,56);
  vapor.rotation.y=1.34;
  root.add(vapor);
  return {
    set(p){
      amount.value=p.name==='Copper Fever'?.34:p.name==='Pale Alarm'?.77:1;
      vapor.material.uniforms.veil.value.set(p.key);
    },
    update(seconds){time.value=seconds},
    visible(value){drops.visible=vapor.visible=value},
  };
}
