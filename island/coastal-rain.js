import * as T from '../vendor/three.module.js';
import {random} from './data.js';
import {roomLight} from './room-light.js';

export function createCoastalRain(scene){
  const count=5100,base=new T.PlaneGeometry(1,1);base.translate(0,.5,0);
  const geo=new T.InstancedBufferGeometry();geo.index=base.index;geo.attributes.position=base.attributes.position;geo.attributes.uv=base.attributes.uv;
  const off=new Float32Array(count*3),seed=new Float32Array(count),rng=random(409);
  for(let i=0;i<count;i++){off[i*3]=(rng()-.5)*44;off[i*3+1]=rng()*28;off[i*3+2]=(rng()-.5)*44;seed[i]=rng();}
  geo.setAttribute('aOff',new T.InstancedBufferAttribute(off,3));
  geo.setAttribute('aSeed',new T.InstancedBufferAttribute(seed,1));
  geo.instanceCount=count;
  const uniforms={...roomLight,uTime:{value:0},uBox:{value:new T.Vector3(44,28,44)}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`attribute vec3 aOff;attribute float aSeed;uniform float uTime;uniform vec3 uBox;uniform vec4 uRoomBox,uRoomHeight;varying float vA;varying vec2 vStreak;
    void main(){
     // A gust bends each track and the shutter streak together. Use the
     // derivative of the lateral displacement for its instantaneous slope.
     float sp=7.6+aSeed*3.4;
     float gust=.84*uTime+.028*aOff.y;
     vec3 wind=vec3(1.13,-sp,.55);
     vec3 bend=vec3(.65,0.,.38);
     vec3 p=aOff+uTime*wind+sin(gust)*bend;
     p=mod(p-cameraPosition,uBox)-uBox*.5+cameraPosition;
     // Reject the whole drop below a roof, leaving rain outside the windows.
     if(uRoomHeight.y>0. && p.y<uRoomHeight.x+uRoomHeight.y+.32 &&
        all(lessThan(abs(p.xz-uRoomBox.xy),uRoomBox.zw+.16))){
       gl_Position=vec4(2.,2.,2.,1.);vA=0.;vStreak=vec2(0.);return;
     }
     vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
     vec3 velocity=wind+.84*cos(gust)*bend;
     float width=.012+.009*aSeed;
     float dist=length(p-cameraPosition);
     float spread=max(width,.0045*dist);
     vec3 wp=p+right*(position.x*spread)+velocity*(position.y*.018);
     float d=length(wp.xz-cameraPosition.xz);
     float altFade=1.-smoothstep(45.,85.,cameraPosition.y);
     // Drops centimetres from the lens otherwise fill the frame as bright
     // vertical bars — fade them out inside two metres.
     float nearFade=smoothstep(1.35,3.6,length(wp-cameraPosition));
     vA=(1.-smoothstep(10.,22.,d))*(.4+.60*aSeed)*altFade*nearFade*width/spread;
     vStreak=vec2(position.x*2.,position.y);
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
   fragmentShader:`varying float vA;varying vec2 vStreak;
    void main(){
     float t=vStreak.y;
     float core=1.-smoothstep(.07,.96,abs(vStreak.x));
     float tail=smoothstep(0.,.83,t)*(1.-smoothstep(.81,1.,t));
     gl_FragColor=vec4(vec3(.73,.81,.86)*(.258*vA*core*tail),1.);
    }`});
  // Each drop faces the lens and contributes additively, with no second pass.
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);base.dispose();
  return {mesh,update(t){uniforms.uTime.value=t;}};
}
