@echo off
cd /d "%~dp0"
node --input-type=module -e "import {startLocalServer} from './server.mjs'; import {execFile} from 'node:child_process'; const s=await startLocalServer({root:process.cwd(),port:57138}); const url='http://127.0.0.1:'+s.port+'/blackwater-study.html'; console.log(url); execFile('explorer.exe',[url]);"
if errorlevel 1 pause
