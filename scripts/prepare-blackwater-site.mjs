import {build} from '../build.mjs';
import {mkdir,cp,rename,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const site=resolve(root,'sites/blackwater'),publicDir=resolve(site,'public');
const staging=resolve(root,'dist/sites-stage');
const portable=process.argv.includes('--build-portable');
const exclusions=['assets/models/bloodworks-warden.glb','legacy.html'];
if(relative(root,staging).startsWith('..')||relative(site,publicDir).startsWith('..'))throw Error('Unsafe staging path');

const {outputRoot}=await build(portable ? {} : {dist:staging});
await mkdir(site,{recursive:true});
if(portable){
  // CI uploads dist separately. Filter on copy, without mutating that tree.
  const skip=new Set(exclusions.map(file=>resolve(outputRoot,file)));
  await rm(publicDir,{recursive:true,force:true});
  await cp(outputRoot,publicDir,{recursive:true,filter:src=>!skip.has(src)});
}else{
  // Only the dedicated standalone stage may be filtered in place and moved.
  for(const file of exclusions)await rm(resolve(staging,file),{force:true});
  await rm(publicDir,{recursive:true,force:true});
  try{
    await rename(staging,publicDir);
  }catch(error){
    if(error.code!=='EXDEV')throw error;
    await cp(staging,publicDir,{recursive:true});
    await rm(staging,{recursive:true,force:true});
  }
}

await mkdir(resolve(site,'lib'),{recursive:true});
await writeFile(resolve(site,'lib/game-shell.ts'),'export default '+JSON.stringify(await readFile(resolve(root,'index.html'),'utf8'))+';\n');
await cp(resolve(root,'coop/rooms.js'),resolve(site,'lib/blackwater-rooms.js'));
console.log(JSON.stringify({publicDir,entryBytes:(await stat(resolve(publicDir,'index.html'))).size}));
