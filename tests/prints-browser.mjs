import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import fs from 'node:fs';
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
let errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
const r=await build({entryPoints:['tests/print-preview.js'],bundle:true,write:false});
await p.addScriptTag({content:r.outputFiles[0].text});
if(errors.length)throw Error(errors.join('\n'));
fs.mkdirSync('artifacts',{recursive:true});
for(const dt of [.09,.26,.68,10]){
const data=await p.evaluate(t=>window.shot(t),dt);
if(errors.length)throw Error(errors.join('\n'));
fs.writeFileSync('artifacts/prints-'+dt+'.png',Buffer.from(data.split(',')[1],'base64'));
}
}finally{await b.close()}
