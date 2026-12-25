import {execFileSync} from 'node:child_process'
import {startServer} from '../server.mjs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url)),output=process.env.JROD_EVIDENCE_DIR,phase=process.argv[2]
assert(output&&['before','after','tailored','seal','leather','web'].includes(phase),'Run from the hub QA lease, with before, after, tailored, seal, leather or web')
const {chromium}=createRequire(resolve('package.json'))('playwright-core')
const path=key=>resolve(output,phase+'-'+key)
const hashes=()=>Object.fromEntries(['assets/survivor/fps-arms.js','weapon-rifles.js','island/armory-models.js','island/breach-presentation.js','island/game.js','island/prop-finish.js'].map(file=>[file,createHash('sha256').update(readFileSync(resolve(root,file))).digest('hex')]))
const sources=hashes(),errors=[]
const {server,port}=await startServer({root,host:'127.0.0.1',port:0})
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 page.on('console',message=>{
  if(/shader error|shader failed|failed to compile|validate_status|invalid_operation: useprogram/i.test(message.text())){
   const reason=message.text().slice(0,1200)
   if(!errors.length)console.error(reason)
   if(errors.length<3)errors.push(reason)
  }
 })
 page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
 await page.goto('http://127.0.0.1:'+port+'/?debug&lighting-review',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>!!window.__BLACKWATER__||document.getElementById('begin')?.textContent==='Reload to try again',null,{timeout:100000})
 const frames=await page.evaluate(async()=>{
  const g=window.__BLACKWATER__,T=await import('/vendor/three.module.js'),{fpsGripDiagnostics}=await import('/assets/survivor/fps-arms.js')
  await g.armoryModels.ready
  g.lightingReview.beginWalk(170,0,Math.PI/2)
  g.collectWeapon('carrion')
  if(!g.selectWeapon('carrion'))throw Error('Cannot equip Carrion')
  const get=()=>g.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
  const out={}
  for(const pose of ['hip','ads']){
   g.holdAim(pose==='ads')
   const shot=g.lightingReview.step(1000/60,48,64)
   const group=g.armoryModels.groups.find(o=>o.visible)
   if(g.mode!=='playing'||group.name!=='carrion')throw Error('Wrong weapon or mode')
   const points={}
   for(const arm of group.userData.authoredFPS.arms){
    const bones=group.userData.authoredFPS.rig
    for(const part of ['Hand','Index0','Index1','Index2','Middle0','Middle1','Middle2','Ring0','Ring1','Ring2','Little0','Little1','Little2','Thumb0','Thumb1','Thumb2']){
     const p=bones.getObjectByName('FPS_carrion_'+arm.side+'_'+part).getWorldPosition(new T.Vector3())
     points[arm.side+part]=group.worldToLocal(p).toArray()
    }
   }
   out[pose]={image:get(),position:g.camera.position.toArray(),orientation:g.camera.quaternion.toArray(),fov:g.camera.fov,weapon:group.matrixWorld.toArray(),points,contact:fpsGripDiagnostics(group),sceneTime:shot.camera.sceneTime,seed:shot.camera.environmentSeed,steps:64,dt:1/60}
   if(pose==='ads'){
    for(const [name,center,eye] of [
     ['side',[0,-.07,-.47],[-1.09,.17,.22]],
     ['support',[0,-.06,-.50],[.55,-.13,-.14]],
     ['trigger',[0,-.191,.14],[-.62,-.105,.04]],
     ['trigger-back',[0,-.191,.14],[.62,-.105,-.14]]
    ]){
     const camera=new T.PerspectiveCamera(42,16/9,.01,4800)
     camera.layers.mask=g.camera.layers.mask
     const target=group.localToWorld(new T.Vector3(...center))
     camera.position.copy(group.localToWorld(new T.Vector3(...center).add(new T.Vector3(...eye))))
     camera.up.set(0,1,0).applyQuaternion(group.getWorldQuaternion(new T.Quaternion()))
     camera.lookAt(target)
     g.renderer.render(g.scene,camera)
     out[name]={image:get(),position:camera.position.toArray(),orientation:camera.quaternion.toArray(),fov:camera.fov}
    }
   }
  }
  g.holdAim(false)
  g.lightingReview.step(1000/60,48,40)
  const ammo=g.state.ammo
  g.shoot()
  g.lightingReview.step(1000/60,48,2)
  if(g.state.ammo===ammo-1)out.fire={image:get(),ammoBefore:ammo,ammoAfter:g.state.ammo,position:g.camera.position.toArray(),orientation:g.camera.quaternion.toArray(),fov:g.camera.fov}
  return out
 })
 assert.deepEqual(errors,[])
 assert.deepEqual(sources,hashes())
 const controls={},stream=[]
 const before=phase==='before'?null:JSON.parse(readFileSync(resolve(output,phase==='web'?'leather-report.json':phase==='leather'?'seal-report.json':phase==='seal'?'tailored-report.json':phase==='tailored'?'after-report.json':'before-report.json'))).frames
 for(const [name,data] of Object.entries(frames)){
  const bytes=Buffer.from(data.image,'base64')
  assert(bytes.length>22000,'undersized '+name)
  if(phase==='web')stream.push(bytes)
  else writeFileSync(path(name+'.jpg'),bytes)
  data.image=createHash('sha256').update(bytes).digest('hex')
  if(before&&(name!=='fire'||phase==='leather'||phase==='web'))for(const key of ['position','orientation','fov','weapon']){
   const old=[before[name][key]].flat(),next=[data[key]].flat()
   if(old[0]===undefined&&next[0]===undefined)continue
   controls[name+' '+key]=Math.max(...old.map((x,i)=>Math.abs(x-next[i])))
  }
 }
 if(phase==='web'){
  assert.deepEqual(Object.keys(frames),['hip','ads','side','support','trigger','trigger-back','fire'])
  execFileSync('ffmpeg',['-v','error','-y','-f','mjpeg','-framerate','1','-i','pipe:0','-c:v','copy',path('poses.mkv')],{input:Buffer.concat(stream),windowsHide:true})
 }
 writeFileSync(path('report.json'),JSON.stringify({sources,frames,controls},null,2))
 for(const [key,error] of Object.entries(controls))assert.ok(error<1e-8,key+' mismatch '+error)
 console.log(phase,Object.keys(frames),frames.hip.fov,frames.ads.fov)
 await page.close()
}finally{
 await browser?.close()
 server.closeAllConnections?.()
 await new Promise(done=>server.close(done))
}
