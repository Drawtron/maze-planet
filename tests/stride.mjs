import {strideClock} from '../src/stride.js';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const clock=strideClock();
for(const gap of [Math.PI/8.2,Math.PI/(8.2*1.36)]){
  clock.reset();
  const hits=Array.from({length:10},(_,i)=>clock.hit(gap*i));
  assert.deepEqual(hits.map(h=>h?.step),[undefined,undefined,0,1,undefined,3,4,undefined,6,7]); 
  assert(Math.abs(hits[2].delay-gap/2)<1e-6);
  assert(Math.abs(hits[9].delay-gap*0.75)<1e-6);
  assert.equal(clock.hit(gap*9+0.8),null);
}
const bundle=await build({stdin:{contents:"export * from './src/sound.js';export * from './src/effects.js'",resolveDir:process.cwd()},format:'iife',globalName:'synth',bundle:true,write:false});
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
try {
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 await p.setContent('<span id="tuning"></span><button id="bSound"></button>');
 await p.addScriptTag({content:bundle.outputFiles[0].text});

 const result=await p.evaluate(async()=>{
   const rate=32000,length=rate*6,clips=[],metrics=[];
   for(const name of ['Brush','Walk','Fast','Restart','Muted music','Seeking','Dry']){
     let seed=42;
     Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
     const context=new OfflineAudioContext(2,length,rate);
     window.AudioContext=function(){return new Proxy(context,{get(o,k){
       if(k==='state')return 'running';
       const v=o[k];return typeof v==='function'?v.bind(o):v;
     }})};
     const sound={};synth.initSound({sound,basics:{$:id=>document.getElementById(id)}});
     const audio=sound.AudioEngine;

     audio.tune(0xfb46c2a7);
     if(name==='Brush')audio.configure({auto:false,dry:false,mix:synth.profiles.Orbit});
     if(name==='Dry')audio.configure({auto:true,dry:true,mix:synth.profiles.Orbit});
     if(name==='Muted music')audio.setVolume(0);
     if(name==='Seeking')audio.setSeeking(true);
     audio.init();
     const gap=Math.PI/8.2/(name==='Fast'?1.36:1);
     const times=name==='Restart'?[0.2,0.58,1.45,1.83,2.7,3.08,3.46,3.84,4.22,4.60]:
       Array.from({length:name==='Fast'?16:12},(_,i)=>0.2+i*gap);
     for(const [i,time] of times.entries()){
       context.suspend(time).then(()=>{audio.playFootstep('dust',i%2===0);context.resume()});
     }
     const b=await context.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);
     let peak=0,side=0,early=0,late=0;
     for(let i=0;i<length;i++){
       peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
       const e=(l[i]-r[i])**2;
       side+=e;
       if(i<rate*(name==='Restart'?3.44:0.73))early+=e;
       if(i>rate*5.85)late+=e;
     }
     metrics.push({name,peak,side,early,late});
     if(clips.length<4)clips.push([l,r]);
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

 });
 console.table(result.metrics);
 for(const m of result.metrics){
   assert(m.peak<0.95 && m.peak>0 && m.early<1e-7);
   if(['Walk','Fast','Restart'].includes(m.name))assert(m.side>0.01 && m.late<m.side*0.05);
   else assert(m.side<1e-7);
 }
 writeFileSync('Maze-Planet-Stride.wav',Buffer.from(result.encoded,'base64'));
} finally {await browser.close()}
