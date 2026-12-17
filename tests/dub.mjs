import {discover} from './discovery.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {dubEvents,dubPattern} from '../src/dub.js';
import {planetMusic} from '../src/music.js';
const idle={chain:0,power:false,danger:0};
for(let seed=0;seed<100;seed++){
  const pattern=dubPattern(seed), score=planetMusic(seed);
  const bar=s=>Array.from({length:8},(_,i)=>dubEvents(pattern,score,i+8,0,s)).flat();
  assert.deepEqual(pattern,dubPattern(seed));
  const count=(s,type)=>bar(s).filter(e=>e.type===type).length;
  assert.equal(count(idle,'kick'),2);
  assert.equal(count({...idle,chain:10},'kick'),4);
  assert(count({...idle,danger:0.9},'hat')>count(idle,'hat'));
  assert.equal(count({...idle,power:true},'glass'),4);
  for (const e of bar(idle)) assert(Number.isFinite(score.hz(e.degree)));
}
console.log('100 planet grooves and responses passed');
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try {
  const p=await browser.newPage({isMobile:true,hasTouch:true,userAgent:'Android Mobile',viewport:{width:390,height:844}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    window.kicks=0;
    const ramp=AudioParam.prototype.exponentialRampToValueAtTime;
    AudioParam.prototype.exponentialRampToValueAtTime=function(v,t){
      if(v===44)window.kicks++;
      return ramp.call(this,v,t);
    };
  });
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/index.html','utf8')}));
  await p.goto('http://localhost/#MP1-FB46C2A7');
  await p.waitForFunction(()=>window.__mazeBooted);
  await discover(p);
  const count=()=>p.evaluate(()=>window.kicks);
  const silent=async()=>{
    await p.waitForTimeout(400);
    const n=await count();
    await p.waitForTimeout(1800);
    assert.equal(await count(),n);
  };
  const active=async()=>p.waitForFunction(n=>window.kicks>n,await count(),{timeout:9000});
  await p.tap('#bMode');await active();
  await p.tap('#bMenu');await silent();
  await p.tap('#resume');await active();
  await p.tap('#bMode');await silent();
  await p.tap('#bMode');await active();
  await p.tap('#bMenu');await p.tap('#bSound');await p.tap('#resume');await silent();
  await p.tap('#bMenu');await p.tap('#bSound');await p.tap('#resume');await active();
  await p.tap('#bMenu');await p.locator('#musicLevel').press('Home');await p.tap('#resume');await silent();
  assert.deepEqual(errors,[]);
  console.log('Phone emulation: entry, pause, resume, exit, re-entry, mute, unmute, music slider passed');
}finally {await browser.close()}
