import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {discover} from './discovery.mjs';
const places=process.argv.includes('--terrain')?(await import('./acoustics.mjs')).locations():null;
const bundle=await build({stdin:{contents:"export * from './src/sound.js';export * from './src/effects.js'",resolveDir:process.cwd()},format:'iife',globalName:'synth',bundle:true,write:false});
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try {
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 await p.setContent('<span id="tuning"></span><button id="bSound"></button>');
 await p.addScriptTag({content:bundle.outputFiles[0].text});
 const result=await p.evaluate(async places=>{
   const rate=32000, length=rate*8, clips=[], metrics=[];
   for(const [name,mix] of places?Object.entries(places):[['Dry',synth.profiles.Orbit],...Object.entries(synth.profiles),['Max',[100,100,100,100,100]]]){
     const context=new OfflineAudioContext(2,length,rate);
     window.AudioContext=function(){return new Proxy(context,{get(o,k){
       if(k==='state')return 'running';
       const v=o[k];return typeof v==='function'?v.bind(o):v;
     }})};
     const sound={};synth.initSound({sound,basics:{$:id=>document.getElementById(id)}});
     const audio=sound.AudioEngine;
     audio.tune(0xfb46c2a7);if(places)audio.terrain(mix);else audio.configure({dry:name==='Dry',mix});
     audio.init();audio.perform('glass');
     const b=await context.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);
     if(name!=='Max')clips.push([l,r]);
     let peak=0,tail=0,side=0,early=0;
     for(let i=0;i<length;i++){
       peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
       if(i>rate*4.5){tail+=l[i]**2;side+=(l[i]-r[i])**2}
       if(i<rate*2)early+=l[i]**2;
     }
     metrics.push({name,peak,tail,side,early});
   }
   const wav=new Uint8Array(44+clips.length*length*4),v=new DataView(wav.buffer);
   const str=(i,s)=>wav.set(new TextEncoder().encode(s),i);
   str(0,'RIFF');v.setUint32(4,wav.length-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);
   v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);
   v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,wav.length-44,true);
   const scale=27000/Math.max(...metrics.map(m=>m.peak));
   clips.forEach(([l,r],k)=>{
     for(let i=0;i<length;i++){
       const gain=scale*Math.min(1,(length-i)/(0.45*rate)),j=44+4*(length*k+i);
       v.setInt16(j,l[i]*gain,true);v.setInt16(j+2,r[i]*gain,true);
     }
   });
   let raw='';for(let i=0;i<wav.length;i+=16384)raw+=String.fromCharCode(...wav.subarray(i,i+16384));
   return {metrics,encoded:btoa(raw)};
 },places);
 console.table(result.metrics);
 assert(result.metrics.every(m=>m.peak<1&&m.early>1));
 if(places){
   assert(result.metrics[1].tail>result.metrics[0].tail);
   writeFileSync('Maze-Planet-Terrain.wav',Buffer.from(result.encoded,'base64'));
 }else{
 assert(result.metrics.slice(1).every(m=>m.tail>result.metrics[0].tail*2&&m.side>0.001));
 writeFileSync('Maze-Planet-Effects.wav',Buffer.from(result.encoded,'base64'));
 }
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/index.html','utf8')}));
 await p.goto('http://localhost/#MP1-FB46C2A7');
 await discover(p);
 await p.tap('#bMode');await p.waitForFunction(()=>document.querySelector('#fxState').textContent.includes('Dub'));
 await p.tap('#bMode');await p.tap('#bMenu');await p.tap('#instruments summary');
 const preset=id=>p.tap('[data-preset='+id+']');
 assert.equal(await p.innerText('#fxState'),'Auto · Orbit');
 assert(await p.isVisible('#terrainFx'));
 await p.locator('#fx').evaluate(e=>e.scrollIntoView({block:'center'}));
 await p.screenshot({path:'artifacts/terrain-mix.png'});
 await preset('Dub');assert(!await p.isVisible('#terrainFx'));await preset('Dry');assert.equal(await p.innerText('#fxState'),'Bypassed');
 await preset('Dry');assert.equal(await p.innerText('#fxState'),'Dub');
 await p.tap('#repeatFx');
 assert.equal(await p.textContent('#repeatFx'),'Stop');
 await preset('Drift');
 assert.equal(await p.textContent('#repeatFx'),'Stop');
 await p.locator('#fx').evaluate(e=>e.scrollIntoView({block:'center'}));
 await p.screenshot({path:'artifacts/effects.png'});
 await p.locator('#fx input').last().press('End');
 assert.equal(await p.innerText('#fxState'),'Custom');
 await p.tap('#repeatFx');assert.equal(await p.textContent('#repeatFx'),'Repeat');
 await p.reload();await p.waitForFunction(()=>window.__mazeBooted);
 assert.equal(await p.inputValue('[aria-label="Plate"]'),'100');
 assert.equal(await p.inputValue('[aria-label="Echo"]'),'36');
 assert.deepEqual(errors,[]);
 console.log('Bloom switch, controls, bypass, phone and saved mix passed');
} finally {await browser.close()}
