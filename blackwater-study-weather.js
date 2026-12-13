import * as T from './vendor/three.module.js';
import {brokenRush} from './island/chase-pose.js';
import {streetLights} from './blackwater-study-street.js';
import {squall} from './blackwater-study-rain.js';
import {ferryQueue} from './blackwater-study-queue.js';

// Gemini round two. Paired by default, independently selectable in the study.
export const directions = [
  {name:'Sodium Undertow',sky:'#3b5978',zenith:'#0f1a26',key:'#6d94b8',lamp:'#ff9922',
    density:.038,speed:1.02,motionName:'Dragging Limp',tilt:-9,swing:12,lurch:.14,pitch:12},
  {name:'Copper Fever',sky:'#b85635',zenith:'#24110b',key:'#e07a48',lamp:'#7df5c8',
    density:.031,speed:1.18,motionName:'Feral Twitch',tilt:11,swing:16,lurch:.18,pitch:21},
  {name:'Pale Alarm',sky:'#a6cfc1',zenith:'#1c2b27',key:'#cce8de',lamp:'#e6192e',
    density:.044,speed:.94,motionName:'Swaying Drift',tilt:-6,swing:8,lurch:.07,pitch:9},
  {...brokenRush,name:'Last Ferry',sky:'#486684',zenith:'#101928',key:'#8eb2d5',lamp:'#ffac49',
    density:.035,speed:1.13},
];

const noise = `
float hash21(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float valueNoise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
             mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
}
float broken(vec2 p){
  return .52*valueNoise(p)+.27*valueNoise(p*2.71)+.14*valueNoise(p*6.07)+.07*valueNoise(p*15.8);
}`;

function skyDome(){
  const material = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:{
      horizon:{value:new T.Color()},zenith:{value:new T.Color()},key:{value:new T.Color()},
    },
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noise+`
      varying vec3 dir;
      uniform vec3 horizon,zenith,key;
      void main(){
        vec3 d=normalize(dir);
        vec2 coord=d.xz/(max(0.,d.y)+.06);
        float cloud=broken(coord*vec2(.9,1.7)+broken(coord)*1.2);
        float gap=pow(max(0.,dot(d,normalize(vec3(-1.,.14,-.09)))),28.);
        vec3 c=mix(horizon,zenith,smoothstep(.0,.39,d.y));
        c*=1.+smoothstep(.01,.22,d.y)*(cloud-.5)*1.7;
        c+=key*gap*(.45+cloud)*(.25+smoothstep(.0,.09,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky=new T.Mesh(new T.SphereGeometry(320,40,24),material);
  sky.renderOrder=-10;
  return sky;
}

// World coordinates keep the wet wheel ruts, islands of paint and drain line
// stationary when the camera or aspect ratio changes.
function rainRoad(source,reflection,water){
  const mat=source.clone();
  mat.normalScale.set(.65,.65);
  mat.roughness=.78;
  mat.color.set(0x9ea3a5);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.streetMirror={value:reflection};
    Object.assign(shader.uniforms,water);
    shader.vertexShader='varying vec3 streetWorld; varying vec4 roadClip;\n'+shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      streetWorld=(modelMatrix*vec4(position,1.)).xyz;
      roadClip=gl_Position;`);
    shader.fragmentShader=noise+`
      uniform sampler2D streetMirror;
      uniform sampler2D runnerMirror;
      uniform float stormTime, liveWater;
      uniform vec3 footWave;
      varying vec3 streetWorld;
      varying vec4 roadClip;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=streetWorld.xz-vec2(215.,56.);
      float grain=texture2D(normalMap,vNormalMapUv).r-.5;
      float pool=broken(p*vec2(.63,1.65)+vec2(33.,51.));
      float lanes=abs(abs(p.y)-2.8+.12*sin(p.x*.61));
      float wheel=1.-smoothstep(.06,.27,abs(lanes-.77));
      float gutter=smoothstep(5.38,5.95,abs(p.y));
      float aggregate=valueNoise(p*63.);
      float wet=smoothstep(.44,.67,pool+.085*wheel+grain*.72+.13*gutter+.09*(aggregate-.5));
      vec2 ripple=vec2(0.);
      if(liveWater>.5){
        // A small ring field in world metres, attenuated before it aliases.
        vec2 cell=p*3.;
        float seed=hash21(floor(cell));
        vec2 local=fract(cell)-.5+.23*vec2(seed-.5,fract(seed*77.)-.5);
        float age=fract(stormTime*1.94+seed*137.);
        float d=length(local)-age*.34;
        float fade=1.-smoothstep(.04,.19,fwidth(cell.x)+fwidth(cell.y));
        float ring=exp(-abs(d)*42.)*sin(d*81.)*(1.-age)*fade;
        ripple=ring*local*.16;
        vec2 bootDelta=streetWorld.xz-footWave.xy;
        float radius=length(bootDelta);
        float band=radius-footWave.z*.72;
        float splash=exp(-abs(band)*25.)*max(0.,1.-footWave.z);
        ripple+=bootDelta*vec2(.16,.35)*sin(band*76.)*splash;
        wet=max(wet,.6*(1.-smoothstep(.0,.62,radius)));
        float channel=abs(p.y-(2.2+.36*p.x));
        wet=max(wet,(.67+.24*pool)*(1.-smoothstep(.26,1.27,channel)));
        diffuseColor.rgb+=vec3(.18,.26,.32)*(splash+abs(ring)*.37);
      }
      float dash=(1.-smoothstep(.056,.074,abs(p.y)))*step(6.,mod(p.x+7.5,9.));
      float edge=1.-smoothstep(.032,.05,abs(abs(p.y)-5.61));
      float paint=max(edge*.55,dash)*smoothstep(.27,.71,pool+grain*1.5+(aggregate-.5)*.55);
      diffuseColor.rgb*=mix(1.,.31,wet)*(1.-.28*wheel)*(1.-.8*gutter)*(.65+.65*aggregate);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.46,.31),paint);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.81,.31,wet);
    `).replace('#include <opaque_fragment>',`
      vec2 st=roadClip.xy/roadClip.w*vec2(.5,-.5)+.5;
      vec2 ridges=texture2D(normalMap,vNormalMapUv).xy-.5;
      float grazing=1.-clamp(dot(normalize(cameraPosition-streetWorld),vec3(0.,1.,0.)),0.,1.);
      vec2 smear=(ridges*vec2(.07,.48)+vec2(.008,.086)*(aggregate-.5))*(1.-.78*wet);
      vec2 sampleUV=clamp(st+smear+ripple,.001,.999);
      vec3 reflected=texture2D(streetMirror,sampleUV).rgb;
      float strength=(.035+.47*wet)*(.45+.55*pow(grazing,3.))*(1.-.77*paint);
      if(liveWater>.5){
        vec4 figure=texture2D(runnerMirror,st+smear*.59+ripple);
        reflected=mix(reflected,figure.rgb,figure.a);
        strength=mix(strength,.44+.37*wet,figure.a);
      }
      outgoingLight=mix(outgoingLight,reflected,strength);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function buildWeather({scene,camera,renderer,ground,sun,fill,actor,markings}){
  const root=new T.Group();
  const rain=squall(root);
  const lightStreet=streetLights(root);
  const queue=ferryQueue(root);
  const van=scene.getObjectByName('Blackwater-blackwater-evacuation-van-authored-wreck');
  const vanY=van?.position.y;
  const rimColor={value:new T.Color()};
  const actorMaterials=new Set();
  actor.traverse(o=>{if(o.isMesh)actorMaterials.add(o.material)});
  for(const material of actorMaterials){
    material.onBeforeCompile=shader=>{
      shader.uniforms.streetRim=rimColor;
      shader.fragmentShader='uniform vec3 streetRim;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.1);
        float sideLight=max(0.,dot(normal,normalize(vec3(.95,.56,-.17))));
        outgoingLight+=streetRim*(.055+edge*.46)*sideLight*(diffuseColor.rgb+.11);
        #include <opaque_fragment>`);
    };
  }
  const sky=skyDome();
  root.add(sky);
  scene.add(root);
  const original=ground.material;
  const target=new T.WebGLRenderTarget(768,432,{type:T.HalfFloatType});
  const mirror=camera.clone();
  const runner=new T.WebGLRenderTarget(480,270);
  const water={
    runnerMirror:{value:runner.texture},liveWater:{value:0},stormTime:{value:0},
    footWave:{value:new T.Vector3(0,0,2)}
  };
  const wet=rainRoad(original,target.texture,water);
  const exterior=actor.getObjectByName('Ash_Witness_Articulated_Exterior_And_Oral_Anatomy');
  exterior.layers.enable(27);
  const reflectionMaterial=new T.MeshBasicMaterial({map:exterior.material.map,color:0x52483f,fog:true});
  const clearColor=new T.Color();
  let dirty=true;
  let current=null;

  function frameCamera(){
    const hero=current?.finalist;
    camera.position.y=hero?1.61:1.36;
    const portrait=T.MathUtils.smoothstep(camera.aspect,.66,1.48);
    camera.lookAt(196,hero?-3.18:-1.6,T.MathUtils.lerp(52,47,portrait));
    dirty=true;
  }

  function set(p){
    const enabled=!!p.key;
    if(current!==p){
      current=p;
      frameCamera();
    }
    water.liveWater.value=p.finalist?1:0;
    if(van)van.position.y=enabled?.05:vanY;
    rimColor.value.set(enabled?p.lamp:0);
    root.visible=enabled;
    ground.material=enabled?wet:original;
    for(const stripe of markings) stripe.visible=!enabled;
    if(!enabled){
      sun.position.set(189,70,39);
      fill.color.set(0xc5dee3);
      fill.groundColor.set(0x4a493d);
      current=null;
      return;
    }
    rain.set(p);
    rimColor.value.lerp(new T.Color(0xffdfb7),.35);
    lightStreet(p);
    queue.set(p);
    const u=sky.material.uniforms;
    u.horizon.value.set(p.sky);
    u.zenith.value.set(p.zenith);
    u.key.value.set(p.key);
    scene.fog=new T.FogExp2(p.sky,p.density);
    sun.position.set(162,p.finalist?31:24,61);
    sun.color.set(p.key);
    sun.intensity=p.finalist?2.6:3.2;
    fill.color.set(p.key);
    fill.groundColor.set('#474244');
    fill.intensity=1.05;
  }

  function cacheStreet(){
    if(!current||!dirty) return;
    mirror.copy(camera);
    mirror.position.y=2*ground.position.y-camera.position.y;
    const aim=camera.getWorldDirection(new T.Vector3());
    aim.y*=-1;
    mirror.lookAt(aim.add(mirror.position));
    sky.position.copy(mirror.position);
    const visible=actor.visible;
    actor.visible=false;
    rain.visible(false);
    ground.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    actor.visible=visible;
    rain.visible(true);
    ground.visible=true;
    sky.position.copy(camera.position);
    dirty=false;
  }
  // Cache the expensive buildings. Only the skinned exterior needs a fresh
  // reflection each frame. Keep the primary shadow map owned by the main pass.
  function renderMirror(){
    cacheStreet();
    if(!current?.finalist)return;
    // The previous main shadow pass can mark this skeleton as updated for
    // the next frame. Rebuild the palette after a seek, before the mirror.
    actor.updateMatrixWorld(true);
    exterior.skeleton.update();
    const background=scene.background,alpha=renderer.getClearAlpha();
    renderer.getClearColor(clearColor);
    const shadows=renderer.shadowMap.autoUpdate;
    const previous=scene.overrideMaterial;
    const mask=mirror.layers.mask;
    try{
      mirror.layers.set(27);
      renderer.shadowMap.autoUpdate=false;
      scene.overrideMaterial=reflectionMaterial;
      scene.background=null;
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(runner);
      renderer.render(scene,mirror);
    }finally{
      renderer.setRenderTarget(null);
      renderer.setClearColor(clearColor,alpha);
      scene.background=background;
      scene.overrideMaterial=previous;
      mirror.layers.mask=mask;
      renderer.shadowMap.autoUpdate=shadows;
    }
  }
  function update(seconds,contact){
    rain.update(seconds);
    if(current?.finalist)queue.update(seconds);
    water.stormTime.value=seconds;
    if(contact&&actor.visible)water.footWave.value.copy(contact);
    else water.footWave.value.set(0,0,2);
  }
  return {set,renderMirror,update,resize:frameCamera};
}
