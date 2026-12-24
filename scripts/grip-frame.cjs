const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const {chromium}=require(require.resolve('playwright-core',{paths:[__dirname,os.homedir()]}))
const sharp=require('sharp')
const root=path.resolve(__dirname,'..')
const [role,step,view,base]=process.argv.slice(2)
const frame=Number(step),out=process.env.JROD_EVIDENCE_DIR
if(!out||!['mara','iven','nell'].includes(role)||!['grip','front','side'].includes(view)||!Number.isInteger(frame)||frame<0||frame>539||(base&&!/^[a-f0-9]{7,40}$/.test(base)))throw Error('Use QA run: grip-frame.cjs mara|iven|nell 0..539 grip|front|side [baseline SHA]')
const cache=new Map()
const changed=base?new Set(execFileSync('git',['diff','--name-only',base,'--'],{cwd:root,encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/)):null
async function review(){
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
  const page=await browser.newPage({viewport:{width:760,height:640},deviceScaleFactor:1})
  const errors=[],images=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),[,v,...parts]=u.pathname.split('/'),file=parts.join('/')
   if(u.origin!=='http://localhost'||!['a','b'].includes(v))return route.abort()
   if(!file)return route.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><body style="margin:0">'})
   if(!/^(assets|island|vendor)\/[\w./-]+$|^[\w-]+\.js$/.test(file)||file.includes('..'))return route.abort()
   const filename=path.resolve(root,file)
   const old=v==='a'&&changed.has(file)
   try{
    if(old&&!cache.has(file))cache.set(file,execFileSync('git',['show',base+':'+file],{cwd:root,maxBuffer:8000000,windowsHide:true}))
    return route.fulfill({contentType:file.endsWith('.js')?'application/javascript':'application/octet-stream',...(old?{body:cache.get(file)}:{path:filename})})
   }catch(e){errors.push(e.message);return route.abort()}
  })
  for(const mode of base?['a','b']:['b']){
   await page.goto('http://localhost/'+mode+'/')
   const info=await page.evaluate(async({role,frame,view})=>{
    const T=await import('./vendor/three.module.js'),{createSurvivorNPCs}=await import('./island/survivor-npcs.js'),{loadGlb}=await import('./assets/load-glb.js'),{createWorldData}=await import('./island/data.js')
    const source=await loadGlb(new URL('./assets/survivor/tld-survivor-v02.glb',location.href).href)
    const scene=new T.Scene(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    r.setSize(760,640)
    scene.background=new T.Color(0x152333)
    const population=createSurvivorNPCs(scene,source,createWorldData()),n=population.people.find(p=>p.id===role)
    const origin=new T.Vector3(n.x,n.floor,n.z)
    for(let i=0;i<=frame;i++)population.update(1/60,i>=396&&i<480?{x:n.x+.8,y:n.floor,z:n.z-1}:{x:0,y:0,z:0},origin)
    scene.add(new T.HemisphereLight(0xd7e6d1,0x516b65,1.6))
    for(const [color,strength,x,y,z] of [[0xffe0ad,2.2,-3,5,4],[0x8cccff,2.4,3,2,-2]]){
     const light=new T.DirectionalLight(color,strength)
     light.position.set(x,y,z).add(origin);light.target.position.copy(origin);scene.add(light,light.target)
    }
    const cam=new T.PerspectiveCamera(32,760/640,.01,20)
    const grip=view==='grip'
    const aim=grip?new T.Vector3(role==='nell'?0:.16,role==='iven'?1.06:1.23,-.48):new T.Vector3(0,1.22,0)
    const delta=grip?new T.Vector3(.56,.4,-.75):view==='side'?new T.Vector3(2.2,.32,-.45):new T.Vector3(.25,.31,-2.5)
    for(const v of [aim,delta])v.applyAxisAngle(T.Object3D.DEFAULT_UP,n.yaw)
    aim.add(origin);cam.position.copy(aim).add(delta);cam.lookAt(aim)
    r.render(scene,cam)
    const result={image:r.domElement.toDataURL('image/png').split(',')[1],draws:r.info.render.calls,triangles:r.info.render.triangles,activity:n.activity}
    r.dispose();return result
   },{role,frame,view})
   const {image,...stats}=info
   console.log(mode,stats)
   images.push({input:Buffer.from(image,'base64'),left:images.length*760,top:0})
  }
  if(errors.length)throw Error(errors.join(';').slice(0,500))
  const target=path.join(out,[role,frame,view].join('-')+'.jpg')
  await sharp({create:{width:760*images.length,height:640,channels:3,background:'#152333'}}).composite(images).jpeg({quality:97}).toFile(target)
  console.log(target)
 }finally{await browser.close()}
}
review().catch(e=>{console.error(e);process.exitCode=1})
