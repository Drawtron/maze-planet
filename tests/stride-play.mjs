import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {discover} from './discovery.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try{
 const p=await browser.newPage({viewport:{width:800,height:500}});
 await p.addInitScript(()=>{
   window.pairs=[];
   const connect=StereoPannerNode.prototype.connect;
   let previous;
   StereoPannerNode.prototype.connect=function(target,...args){
     const pan=this.pan.value;
     if(Math.abs(Math.abs(pan)-0.42)<1e-5){
       if(previous?.target===target && previous.pan===-pan && previous.time===this.context.currentTime){
         pairs.push(previous.time);
         previous=null;
       }else previous={pan,target,time:this.context.currentTime};
     }
     return connect.call(this,target,...args);
   };
 });
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/index.html','utf8')}));
 await p.goto('http://localhost/#MP1-FB46C2A7');
 await discover(p);
 assert.equal(await p.evaluate(()=>pairs.length),0);
 await p.keyboard.press('Space');
 await p.waitForFunction(()=>pairs.length>=3,null,{timeout:45000});
 await p.click('#bMenu');
 const count=await p.evaluate(()=>pairs.length);
 await p.waitForTimeout(850);
 assert.equal(await p.evaluate(()=>pairs.length),count);
 await p.click('#instruments summary');
 await p.click('[data-preset=Dry]');
 await p.click('#resume');
 await p.waitForTimeout(3500);
 assert.equal(await p.evaluate(()=>pairs.length),count);
 assert.equal(await p.isVisible('#err'),false);
 console.log('Release walk, pause and Dry passed',await p.evaluate(()=>pairs));
}finally{await browser.close()}
