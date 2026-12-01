// Deterministic lighting review. Build dist first, then run:
// node scripts/blackwater-lighting-review.mjs --out .codex-temp/lighting-review [--scenes waterfront,keeper-door]
// PLAYWRIGHT_PATH points to playwright-core's package entry or directory; CHROME_PATH selects Chromium.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server.mjs';
import { sourceFingerprint } from '../build.mjs';
import { lightingDefaults } from '../island/lighting-tuning.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name, fallback) { const i = args.indexOf(name); if (i < 0) return fallback; if (!args[i+1] || args[i+1].startsWith('--')) throw new Error(`${name} requires a value`); return args[i+1]; }
const out = path.resolve(option('--out', path.join(root, '.codex-temp', 'lighting-review')));
const filter = option('--scenes', '').split(',').filter(Boolean);
const variantFilter = option('--variants', '').split(',').filter(Boolean);
const motionOnly = args.includes('--motion-only');
const includeMotion = motionOnly || args.includes('--with-motion');
const motionRoutes = option('--motion-routes','keeper-crossing,zombie-crossing,waterfront-pan').split(',');
const validMotionRoutes = ['keeper-crossing','zombie-crossing','waterfront-pan'];
if (motionRoutes.some(route=>!validMotionRoutes.includes(route))) throw new Error(`Unknown motion route. Available: ${validMotionRoutes.join(', ')}`);
const approved = args.includes('--approved');
const defaultComparison = approved ? 'final' : 'combined';
const baseline = {fill:0,lamp:0,wet:0,door:0};
const customFinal = option('--final-look', null);
const finalLook = customFinal ? JSON.parse(customFinal) : approved ? {...lightingDefaults} : {fill:.06,lamp:1,wet:1,door:1};
if (approved && (Object.keys(finalLook).length!==Object.keys(lightingDefaults).length || Object.entries(lightingDefaults).some(([key,value])=>finalLook[key]!==value))) throw new Error('--approved requires --final-look to match shipped lighting defaults');
const looks = {
  baseline, fill06:{...baseline,fill:.06}, fill12:{...baseline,fill:.12},
  lamp:{...baseline,lamp:1}, wet:{...baseline,wet:1}, door:{...baseline,door:1},
  [defaultComparison]:finalLook,
};
// Historical camera fixtures from .codex-temp/ib-capture.mjs; keeper house is
// at (-795,-280) in island/data.js. Lamp and zombie fixture are fixed in world space.
const scenes = [
 {id:'waterfront',pose:[1174,16,235,1188,19,178],variants:['fill06','fill12','wet','combined']},
 {id:'waterfront-low',pose:[1171,14.7,234,1171.95,15.0,215],variants:['wet','combined']},
 {id:'generator',pose:[1005,16,-289,1000,16,-302],variants:['fill06','combined']},
 {id:'generator-close',pose:[1000,16,-296.5,1000,15,-300],variants:['combined']},
 {id:'spawn-road',pose:[-745,16.5,282,-700,15,200],variants:['fill06','fill12','combined']},
 {id:'spawn-road-reverse',pose:[-715,16,270,-765,14,301],variants:['combined']},
 {id:'keeper-road',pose:[-800,39,-247,-795,41,-280],variants:['fill06','fill12','combined']},
 {id:'keeper-under',pose:[-785,35,-267,-795,37,-275],variants:['combined']},
 {id:'keeper-door',pose:[-795,39.5,-272.4,-795,39.3,-281],variants:['door','combined']},
 {id:'keeper-fuse',pose:[-795.4,39.5,-278.1,-791.8,39,-279],variants:['door','combined']},
 {id:'zombie-open',pose:[1168,16,230,1170.1,15.2,228.2],zombie:{x:1170.1,z:228.2,yaw:0,animationTime:.45},variants:['lamp','combined']},
 {id:'zombie-side',pose:[1168,16,222,1170.1,15.4,223],zombie:{x:1170.1,z:223,yaw:0,animationTime:.45},variants:['lamp','combined']},
 {id:'zombie-back',pose:[1173.8,16,220.5,1170.1,15.4,223],zombie:{x:1170.1,z:223,yaw:0,animationTime:.45},variants:['combined']},
 {id:'zombie-boots',pose:[1167.5,14.65,225,1170.1,14.5,223],zombie:{x:1170.1,z:223,yaw:0,animationTime:.25,walk:true},variants:['lamp','combined']},
];
const selected = scenes.filter(s=>!filter.length || filter.includes(s.id));
if (!selected.length || filter.some(id=>!scenes.some(s=>s.id===id))) throw new Error(`Unknown scene filter. Available: ${scenes.map(s=>s.id).join(', ')}`);
if (variantFilter.some(name=>!Object.hasOwn(looks,name))) throw new Error('Unknown variant filter');
let buildInfo;
try { buildInfo=JSON.parse(await readFile(path.join(root,'dist','build-info.json'),'utf8')); }
catch { throw new Error('Missing or invalid dist/build-info.json; build dist before review'); }
const fingerprint=await sourceFingerprint();
if (buildInfo.sourceFingerprint!==fingerprint) throw new Error('dist is stale for the current source fingerprint; rebuild before review');
if (args.includes('--validate-only')) { console.log(`Lighting review inputs valid; source fingerprint ${fingerprint}`); process.exit(0); }
await mkdir(out,{recursive:true});
const require = createRequire(import.meta.url);
const playwright = process.env.PLAYWRIGHT_PATH ? require(path.resolve(process.env.PLAYWRIGHT_PATH)) : require('playwright-core');
const flags=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-shader-disk-cache','--mute-audio','--disable-background-timer-throttling'];
let headSha=null;
try{headSha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();}catch{}
const baseSha=process.env.BLACKWATER_BASE_SHA||headSha;
let dirty=null;
try{dirty=!!execFileSync('git',['status','--porcelain','--untracked-files=normal'],{cwd:root,encoding:'utf8'}).trim();}catch{}
const report={createdAt:new Date().toISOString(),sha:dirty===false&&!process.env.BLACKWATER_OVERLAY_SHA256&&baseSha===headSha?headSha:null,baseSha,dirty,sourceFingerprint:fingerprint,overlaySha256:process.env.BLACKWATER_OVERLAY_SHA256||null,node:process.version,platform:process.platform,arch:process.arch,flags,chromePath:process.env.CHROME_PATH||null,playwrightPath:process.env.PLAYWRIGHT_PATH||null,viewport:{width:640,height:360},sceneTime:48,fov:74,scenes:motionOnly?[]:selected,gl:null,errors:[],captures:[]};
const checkpoint=()=>writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
function verifyActor(sample, expected) {
 if (!expected) return;
 const actor=sample.actor;
 if (!actor?.clip || !Number.isFinite(actor.clipTime) || !Number.isFinite(actor.floor) || Math.abs(actor.position[1]-actor.floor)>1e-6) {
  throw new Error('Posed actor is missing an animation sample or is off the gameplay floor');
 }
}
let server, browser;
try {
 server=await startServer({root:path.join(root,'dist'),port:0});
 browser=await playwright.chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:flags});
 report.browserVersion=browser.version();
 const page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:1});
 page.setDefaultTimeout(300000);
 page.on('pageerror',e=>{report.errors.push({type:'pageerror',message:e.message});process.exitCode=1;});
 page.on('console',m=>{if(m.type()==='error'){report.errors.push({type:'console',message:m.text()});process.exitCode=1;}});
 await page.addInitScript(()=>{try{localStorage.setItem('blackwater-settings',JSON.stringify({sensitivity:1,volume:0,quality:'retro',motion:false,pictureRevision:4}));}catch{} const noop=()=>Promise.resolve();Element.prototype.requestPointerLock=noop;HTMLElement.prototype.requestPointerLock=noop;document.exitPointerLock=()=>{};window.focus=()=>{};});
 await page.goto(`http://127.0.0.1:${server.port}/?debug&lighting-review`,{waitUntil:'load',timeout:180000});
 await page.waitForSelector('#begin:not([disabled])',{timeout:300000});
 await page.evaluate(()=>document.getElementById('begin').click());
 await page.waitForFunction(()=>window.__BLACKWATER__?.lightingReview?.render,undefined,{timeout:300000});
 report.gl=await page.evaluate(()=>{const gl=window.__BLACKWATER__.renderer.getContext(); const ext=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),version:gl.getParameter(gl.VERSION)};});
 if(includeMotion){
  const references=new Map();
  for(const variant of ['baseline',defaultComparison]){
   await page.evaluate(look=>window.__BLACKWATER__.lightingReview.setLook(look),looks[variant]);
   for(const route of motionRoutes){
    if(route==='keeper-crossing'){
     await page.evaluate(()=>window.__BLACKWATER__.lightingReview.beginWalk(-795,-271,0));
     await page.keyboard.down('KeyW');
    }
    try{
     for(let i=0;i<6;i++){
      const rendered=await page.evaluate(({route,i})=>{
       const review=window.__BLACKWATER__.lightingReview;
       if(route==='keeper-crossing')return review.step(1000/30,48,i===0?1:8);
       const progress=i/5;
       if(route==='zombie-crossing'){
        const z=228-11*progress;
        return review.render([1166.5,15.9,224,1170,15,z],{zombie:{x:1170.1,z,yaw:Math.PI,animationTime:i*.19,walk:true}});
       }
       return review.render([1174,15.6,237,1172+17*progress,15.4,216-18*progress]);
      },{route,i});
      const filename=`${route}-${variant}-${i}.png`;
      const bytes=Buffer.from(rendered.image.split(',')[1],'base64');
      const key=`${route}-${i}`;
      verifyActor(rendered,route==='zombie-crossing');
      const projection=JSON.stringify(rendered.camera,(_,value)=>typeof value==='number'?Math.round(value*1e6)/1e6:value);
      const actorPose=JSON.stringify(rendered.actor);
      if(variant==='baseline')references.set(key,{projection,actorPose});
      const cameraMatchesBaseline=references.get(key).projection===projection;
      if(bytes.length<9000||!cameraMatchesBaseline||actorPose!==references.get(key).actorPose)throw new Error(`Invalid motion sample ${filename}`);
      await writeFile(path.join(out,filename),bytes);
      report.captures.push({scene:route,variant,look:looks[variant],frame:i,filename,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),camera:rendered.camera,cameraMatchesBaseline,actor:rendered.actor});
      await checkpoint();
      console.log(filename);
     }
    }finally{
     if(route==='keeper-crossing')await page.keyboard.up('KeyW');
    }
   }
  }
 }
 for (const scene of motionOnly?[]:selected) {
  let reference,referenceActor;
  const variants=scene.variants.map(v=>v==='combined'?defaultComparison:v);
  for (const variant of ['baseline',...variants.filter(v=>!variantFilter.length||variantFilter.includes(v))]) {
   const result=await page.evaluate(({scene,look})=>{const review=window.__BLACKWATER__.lightingReview;review.setLook(look);return review.render(scene.pose,{fov:74,sceneTime:48,zombie:scene.zombie||null});},{scene,look:looks[variant]});
   if (!result?.image?.startsWith('data:image/png;base64,')) throw new Error(`Invalid image for ${scene.id}/${variant}`);
   const bytes=Buffer.from(result.image.split(',')[1],'base64');
   const pixelStats=await page.evaluate(async data=>{const image=new Image();image.src=data;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const p=ctx.getImageData(0,0,image.width,image.height).data;let min=255,max=0,sum=0;for(let i=0;i<p.length;i+=4){const l=(p[i]+p[i+1]+p[i+2])/3;min=Math.min(min,l);max=Math.max(max,l);sum+=l;}return {width:image.width,height:image.height,min,max,mean:sum/(p.length/4),blank:max-min<2};},result.image);
   const camera=result.camera ?? null;
   verifyActor(result,scene.zombie);
   if(variant==='baseline'){reference=JSON.stringify(camera);referenceActor=JSON.stringify(result.actor);}
   const cameraMatchesBaseline=camera!==null && JSON.stringify(camera)===reference;
   const filename=`${scene.id}-${variant}.png`;
   await writeFile(path.join(out,filename),bytes);
   report.captures.push({scene:scene.id,variant,look:looks[variant],filename,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),pixels:pixelStats,camera,cameraMatchesBaseline,actor:result.actor});
   await checkpoint();
   if(pixelStats.blank||!cameraMatchesBaseline||JSON.stringify(result.actor)!==referenceActor)throw new Error(`Invalid A/B evidence for ${filename}`);
   console.log(`${filename}: ${bytes.length} bytes, blank=${pixelStats.blank}, cameraMatch=${cameraMatchesBaseline}`);
  }
 }
} catch(error) {report.errors.push({type:'harness',message:error.stack||String(error)});process.exitCode=1;}
finally {await checkpoint();if(browser)await browser.close();if(server)await new Promise(resolve=>server.server.close(resolve));}
