import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {makeHarborCourse} from './harbor-course.js';
import {buildBlackwaterDistrict} from './blackwater-district-visuals.js';
import {buildWeather,directions} from './blackwater-study-weather.js';
import {chaseMotion} from './blackwater-study-motion.js';
import {streetSound} from './blackwater-study-sound.js';

// Baseline from blackwater-review, then Gemini free-tier directions A–C.
const options = [
  ['Original','#80969b','#ffdfa5',2.5,1.15,270,1,0,0,0],
  ['Amber Dawn','#6e4c3a','#ffad5c',2.8,1.15,95,.85,.14,7,12],
  ['Storm Squall','#1c2d42','#8fb8e6',2.2,1.35,68,1.24,.28,-12,19],
  ['Phosphor Fog','#1d382d','#7be89e',1.75,.95,54,.98,.34,14,16],
].map(([name,sky,sun,intensity,fill,fog,speed,lurch,tilt,pitch]) =>
  ({name,sky,sun,intensity,fill,fog,speed,lurch,tilt,pitch}));
options.push(...directions);
const $ = selector => document.querySelector(selector);
const report = $('output');
async function study(){
  const canvas = $('canvas');
  const renderer = new T.WebGLRenderer({canvas,antialias:true});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(47,1,.08,500);
  camera.position.set(219,1.36,59);
  camera.lookAt(196,-1.6,47);
  const slice = makeHarborCourse({openWorld:true,lowTide:true}).coastal.blackwaterSlice;
  const district = buildBlackwaterDistrict(scene,slice);
  const [textures,model] = await Promise.all([district.materials.ready,
    new GLTFLoader().loadAsync('./assets/models/afterlife-ash-witness-motion-v07.glb')]);
  if(textures.failures.length) throw Error(textures.failures.join(', '));
  const road = new T.PlaneGeometry(108,12);
  const uv = road.attributes.uv;
  const metres = district.materials.asphalt.userData.textureMeters || 2;
  for(let i=0;i<uv.count;i++) uv.setXY(i,108*uv.getX(i)/metres,12*uv.getY(i)/metres);
  const ground = new T.Mesh(road,district.materials.asphalt);
  ground.rotation.x = -Math.PI/2;
  ground.position.set(190,.05,56);
  ground.receiveShadow = true;
  scene.add(ground);
  const stripe = new T.MeshStandardMaterial({color:0xbab291,roughness:.92});
  const markings=[];
  function slab(x,z,width,depth,height,material){
    const geometry = new T.BoxGeometry(width,height,depth);
    const uv = geometry.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*width/2,uv.getY(i)*depth/2);
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x,.048+height/2,z);
    mesh.receiveShadow = true;
    if(depth===.13) markings.push(mesh);
    scene.add(mesh);
  }
  for(const sign of [-1,1]){
    slab(190,56+sign*7.3,108,2.6,.06,district.materials.paving);
    slab(190,56+sign*6.08,108,.16,.09,stripe);
  }
  for(let x=140;x<241;x+=9) slab(x,56,3,.13,.01,stripe);
  for(const b of slice.buildings) slab(b.x,b.z,b.width+.35,b.depth+.35,.015,district.materials.paving);
  const sun = new T.DirectionalLight();
  sun.position.set(189,70,39);
  sun.target.position.set(219,0,57);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:140});
  sun.shadow.normalBias = .018;
  const fill = new T.HemisphereLight(0xc5dee3,0x4a493d);
  scene.add(sun,sun.target,fill);

  const actor = model.scene;
  actor.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=o.receiveShadow=true;
    // The source model reuses its albedo as full-strength emission.
    o.material.emissiveIntensity=.14;
    o.material.metalness=0;
    o.material.roughness=.87;
  });
  const bounds = new T.Box3().setFromObject(actor,true);
  const scale = 1.83/(bounds.max.y-bounds.min.y);
  actor.scale.multiplyScalar(scale);
  actor.position.set(216,.05-bounds.min.y*scale,58.4);
  const facing=1.14;
  actor.rotation.y = facing;
  scene.add(actor);
  const weather=buildWeather({scene,camera,renderer,ground,sun,fill,actor,markings});
  const clip = T.AnimationClip.findByName(model.animations,'AshWitness_Chase');
  const pose=chaseMotion(actor,scene,clip);
  const sound=streetSound($('#sound'));
  const slider = $('input');
  const codes = '0ABCDEFG';
  const key = 'blackwater-study-v1';
  const valid=code=>/^[0A-G]{2}$/.test(code);
  const hash=location.hash.slice(1),saved=localStorage.getItem(key);
  const initial = valid(hash)?hash:valid(saved)?saved:'GG';
  const pick = {map:Math.max(0,codes.indexOf(initial[0])),motion:Math.max(0,codes.indexOf(initial[1]))};
  let phase=0, playing=true,approach=false,previous=null,dirty=true;
  const pair = ()=>codes[pick.map]+codes[pick.motion];
  function select(){
    dirty=true;
    const p=options[pick.map];
    scene.background=new T.Color(p.sky);
    if(!p.key){
      scene.fog=new T.Fog(p.sky,pick.map?3:100,p.fog);
      sun.color.set(p.sun);
      sun.intensity=p.intensity;
      fill.intensity=p.fill;
    }
    weather.set(p);
    for(const type of Object.keys(pick)){
      $('#'+type).querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===pick[type]));
    }
    $('#compare').textContent=previous?'Restore '+previous:'Compare DE';
    $('#compare').setAttribute('aria-pressed',!!previous);
    const m=options[pick.motion];
    report.textContent=pair()+' · '+p.name+' / '+(m.motionName||m.name)+' · '+m.speed+'×';
  }
  for(const type of Object.keys(pick)) options.forEach((p,i)=>{
    const button=document.createElement('button');
    const name=type==='motion'&&p.motionName?p.motionName:p.name;
    button.title=codes[i]+'  '+name;
    button.setAttribute('aria-label',type+' '+button.title);
    const letter=document.createElement('b'),word=document.createElement('span');
    letter.textContent=codes[i];
    word.textContent=name;
    button.append(letter,word);
    button.onclick=()=>{previous=null;pick[type]=i;select()};
    $('#'+type).append(button);
  });
  select();
  addEventListener('hashchange',()=>{
    const code=location.hash.slice(1);
    if(!valid(code))return;
    previous=null;
    pick.map=codes.indexOf(code[0]);
    pick.motion=codes.indexOf(code[1]);
    select();
  });
  $('#compare').onclick=()=>{
    const next=previous||'DE';
    previous=previous?null:pair();
    pick.map=codes.indexOf(next[0]);
    pick.motion=codes.indexOf(next[1]);
    select();
  };
  $('#save').onclick=()=>{
    localStorage.setItem(key,pair());
    history.replaceState(null,'','#'+pair());
    report.textContent='Saved here · Pair '+pair();
  };
  $('#actor').onclick=e=>{
    dirty=true;
    actor.visible=!actor.visible;
    e.target.textContent=actor.visible?'Hide actor':'Show actor';
  };
  function play(value){
    dirty=true;
    playing=value;
    $('#pause').textContent=playing?'Pause':'Play';
  }
  $('#pause').onclick=()=>play(!playing);
  $('#turn').onclick=e=>{
    if(approach){
      approach=false;
      phase=(phase*4)%1;
      $('#approach').setAttribute('aria-pressed','false');
    }
    const turn=e.target.getAttribute('aria-pressed')!=='true';
    actor.rotation.y=facing+(turn?1.15:0);
    e.target.setAttribute('aria-pressed',turn);
    dirty=true;
  };
  $('#approach').onclick=e=>{
    actor.rotation.y=facing;
    $('#turn').setAttribute('aria-pressed','false');
    approach=!approach;
    e.target.setAttribute('aria-pressed',approach);
    phase=approach?0:(phase*4)%1;
    play(true);
  };
  slider.oninput=()=>{
    play(false);
    phase=slider.value/1000;
    seconds=phase*(approach?4:1)*clip.duration;
  };
  function resize(){
    dirty=true;
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.updateProjectionMatrix();
    weather.resize();
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  let watching=false,restoreView;
  function watch(value){
    if(value===watching)return;
    if(value){
      restoreView={approach,phase,playing,turn:actor.rotation.y,visible:actor.visible,seconds};
      actor.visible=true;
      actor.rotation.y=facing;
      approach=true;
      phase=0;
      play(true);
    }else{
      ({approach,phase,seconds}=restoreView);
      actor.visible=restoreView.visible;
      actor.rotation.y=restoreView.turn;
      play(restoreView.playing);
      canvas.style.opacity='';
    }
    watching=value;
    document.body.classList.toggle('watching',value);
    $('#watch').textContent=value?'Return to study':'Watch chase';
    resize();
  }
  $('#watch').onclick=()=>watch(!watching);
  addEventListener('keydown',e=>{
    if(e.key==='Escape')watch(false);
    if(watching&&e.code==='Space'&&!e.repeat){
      e.preventDefault();
      play(!playing);
    }
  });
  if(new URLSearchParams(location.search).get('watch')==='1')watch(true);
  let last=performance.now(),seconds=0;
  renderer.setAnimationLoop(now=>{
    if(!playing&&!dirty){last=now;return}
    dirty=false;
    const p=options[pick.motion];
    const cycles=approach?4:1;
    if(playing){
      const dt=Math.min(.1,Math.max(0,(now-last)/1000));
      seconds+=dt;
      phase=(phase+dt*p.speed/(cycles*clip.duration))%1;
    }
    last=now;
    slider.value=Math.round(phase*1000);
    if(watching)canvas.style.opacity=String(T.MathUtils.smoothstep(phase,0,.075)*(1-T.MathUtils.smoothstep(phase,.963,1)));
    const stride=(phase*cycles)%1;
    const contact=pose(p,stride,approach?cycles*(1-phase):0);
    const sampled=stride+p.lurch*Math.sin(stride*Math.PI*2)/(2*Math.PI);
    sound(playing,actor.visible,sampled,camera.position.distanceTo(actor.position),!!options[pick.map].key);
    weather.update(seconds,contact);
    weather.renderMirror();
    renderer.render(scene,camera);
  });
}
study().catch(error=>{report.textContent=error.message;console.error(error)});
