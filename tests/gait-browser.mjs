import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import fs from 'node:fs';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
let errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
const r=await build({entryPoints:['tests/gait-preview.js'],bundle:true,write:false});
await p.addScriptTag({content:r.outputFiles[0].text});
if(errors.length)throw Error(errors.join('\n'));
fs.mkdirSync('artifacts',{recursive:true});
for(let dt=0;dt<72;dt++){
const data=await p.evaluate(t=>window.frame(),dt);
if(errors.length)throw Error(errors.join('\n'));
fs.writeFileSync('artifacts/run'+String(dt).padStart(3,'0')+'.jpg',Buffer.from(data.split(',')[1],'base64'));
}
}finally{await b.close()}
