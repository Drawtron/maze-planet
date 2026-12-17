import {discover} from './discovery.mjs';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try{
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 p.setDefaultTimeout(15000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   window.count=0;
   const original=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...args){window.count++;return original.apply(this,args)};
 });
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/index.html','utf8')}));
 await p.goto('http://localhost/#MP1-FB46C2A7');
 await discover(p);
 await p.tap('#bMenu');await p.tap('#instruments summary');
 const keys=p.locator('#keys button');
 assert.deepEqual(await keys.allTextContents(),['C','D','E','G','A','C']);
 const count=()=>p.evaluate(()=>window.count);
 for (const id of ['glass','wood','tide','basalt']){
   await p.selectOption('#voice',id);
   const n=await count();
   await p.tap('#listen');assert.equal(await count(),n+8);
   for(let i=0;i<6;i++)await keys.nth(i).tap();
   assert.equal(await count(),n+20);
 }
 await p.screenshot({path:'artifacts/voices.png'});
 await p.tap('#bSound');const n=await count();await keys.first().tap();assert.equal(await count(),n);
 await p.tap('#bSound');
 await p.locator('#musicLevel').press('Home');
 assert.equal(await p.textContent('#musicValue'),'Off');
 await p.tap('#resume');await p.tap('#bPing');
 assert.equal(await count(),n+20);
 await p.waitForTimeout(1000);
 assert.equal(await count(),n+20);
 await p.tap('#bMenu');
 await p.locator('#musicLevel').press('End');
 await p.tap('#resume');
 await p.waitForFunction(n=>window.count>n,n+20);
 await p.tap('#bMenu');
 const paused=await count();
 await p.waitForTimeout(1300);
 assert.equal(await count(),paused);
 await p.reload();await p.waitForFunction(()=>window.__mazeBooted);
 assert.equal(await p.inputValue('#musicLevel'),'100');
 await p.tap('#bPing');
 const afterPing=await count();
 await p.waitForFunction(n=>window.count>n,afterPing);
 console.log('Music volume, persistence, pause and idle playback passed');
 assert.deepEqual(errors,[]);console.log('4 instruments, 6 touch keys, motif, mute and resume passed');
}finally{await browser.close()}
