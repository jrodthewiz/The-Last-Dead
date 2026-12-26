import * as T from '../vendor/three.module.js';

const card = new T.PlaneGeometry(2, 2);

// A short, local light pulse. Read the socket only once after all shoulder
// and wall offsets. A shared uniform avoids a scene light or another pass.
export function createFlashBounce(socket,camera){
  const point=new T.Vector3(),uniform={value:new T.Vector4(0,0,0,0)};
  function sync(age){
    const output=uniform.value;
    output.w=1-T.MathUtils.smoothstep(age,.008,.062);
    if(!output.w)return;
    camera.worldToLocal(socket.getWorldPosition(point));
    output.set(point.x,point.y,point.z,output.w);
  }
  return {uniform,sync};
}


// A camera-facing chamber pulse gives the same read from the hip or through
// the sights. Fixed geometry and uniforms carry the fire and the residual gas.
export function createMuzzleFlare(socket, radius, energy = false){
 const material=new T.ShaderMaterial({
  uniforms:{age:{value:1},radius:{value:radius},phase:{value:0},energy:{value:energy?1:0}},
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
    uniform float radius, age;
    varying vec2 flameUV;
    void main(){
      flameUV=uv*2.-1.;
      vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      float scale=length(modelMatrix[0].xyz);
      float gas=smoothstep(.025,.23,age);
      center.xy+=vec2(-.14,.32)*gas*radius*scale;
      center.xy+=position.xy*radius*scale*(.83+gas*.48);
      gl_Position=projectionMatrix*center;
    }`,
  fragmentShader:`
    uniform float age, phase, energy;
    varying vec2 flameUV;
    void main(){
      vec2 p=flameUV;
      float r=length(p), a=atan(p.y,p.x)+phase;
      float tongues=.52+.23*sin(5.*a+3.*r)+.13*sin(9.*a-5.*r);
      float flame=(1.-smoothstep(tongues*.47,tongues,r))*(1.-smoothstep(.012,.046,age));
      float core=(1.-smoothstep(.05,.34,r))*(1.-smoothstep(.012,.037,age));
      vec3 flameColor=mix(vec3(1.,.17,.025),vec3(.17,.59,1.),energy);
      flameColor=mix(flameColor,vec3(1.,.94,.69),clamp(core*.97+(1.-r)*.40,0.,1.));
      float wisps=sin(a*6.+r*8.-age*13.)*.105+sin(a*3.-r*13.)*.09;
      float gas=(1.-smoothstep(.14,.63,r+wisps))*smoothstep(.022,.07,age)*(1.-smoothstep(.08,.23,age));
      float alpha=max(flame,core)*.98+gas*.19;
      vec3 color=mix(vec3(.33,.35,.36),flameColor,smoothstep(.02,.24,flame+core));
      gl_FragColor=vec4(color,alpha);
      #include <colorspace_fragment>
    }`
 });
 const plume=new T.Mesh(card,material);plume.name='Muzzle combustion and gas';
 plume.position.z=-.028;plume.frustumCulled=false;plume.renderOrder=6;plume.visible=false;
 plume.userData.weaponBatchIgnore=true;socket.add(plume);
 return {plume,update(age,sequence){
  plume.visible=age<.23;
  if(plume.visible){material.uniforms.age.value=age;material.uniforms.phase.value=sequence*2.39996;}
 }};
}
