import {chromium} from 'playwright-core';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

// Render the same saved position in both offline releases, in isolated origins.
const save=JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json'));
Object.assign(save.player,{staff:true,first:save.active,sound:false,night:false});
const before=process.argv.includes('--before');
const html=readFileSync(before?'Maze-Planet-7.9C.html':'dist/index.html','utf8');
const folder='artifacts/terrain-'+(before?'before':'after');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']}).catch(()=>chromium.launch({channel:'msedge',args:['--enable-gpu','--use-angle=d3d11']}));
try{
  const p=await browser.newPage({viewport:{width:960,height:600}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
  await p.addInitScript(data=>localStorage.setItem('mazePlanet.progress',JSON.stringify(data)),save);
  await p.goto('http://localhost/#'+save.active);
  await p.waitForFunction(()=>window.__mazeBooted && !document.body.classList.contains('seeking'));
  const shot=async name=>{
    await p.evaluate(async()=>{for(let i=0;i<42;i++)await new Promise(requestAnimationFrame)});
    await p.screenshot({path:folder+'/'+name+'.png'});
  };
  await shot('planet');
  await p.mouse.move(480,300);
  await p.mouse.wheel(0,-1100);
  await p.mouse.down();
  await p.mouse.move(549,330,{steps:5});
  await p.mouse.up();
  await shot('orbit');
  await p.click('#bCam');
  await shot('chase');
  assert.deepEqual(errors,[]);
  console.log(folder);
}finally{await browser.close()}
