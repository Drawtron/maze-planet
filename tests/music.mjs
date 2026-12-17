const firstDemo=process.argv.includes('--first');
const poolsDemo=process.argv.includes('--pools');
const staffDemo=poolsDemo || process.argv.includes('--staff');
const pathDemo=staffDemo || process.argv.includes('--path');
const dubDemo=process.argv.includes('--dub');
const trailDemo=process.argv.includes('--trail');
const ambientDemo=process.argv.includes('--ambient');
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {planetMusic,nextPulse} from '../src/music.js';
for(let i=0;i<100;i++){
  const a=planetMusic(i);
  assert.equal(JSON.stringify(a),JSON.stringify(planetMusic(i)));
  for(let j=-5;j<14;j++)assert(Math.abs(a.hz(j+5)/a.hz(j)-2)<1e-8);
  const time=i/3, grid=nextPulse(time,0,a.beat);
  assert(grid>=time-1e-7&&grid-time<a.beat/2+1e-7);
}
const bundle=await build({entryPoints:['src/sound.js'],format:'iife',globalName:'audioTest',write:false,bundle:true});
const browser=await chromium.launch();
try {
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 await p.setContent('<button id="ping">Ping</button><div id="tuning"></div><button id="bSound"></button>');
 await p.addScriptTag({content:bundle.outputFiles[0].text});
 await p.evaluate(()=>{
   const actual=window.AudioContext;
   window.AudioContext=class extends actual{
     constructor(){super();window.ac=this;window.freqs=[]}
     createOscillator(){
       const osc=super.createOscillator(),start=osc.start.bind(osc);
       osc.start=t=>{freqs.push([osc.frequency.value,t]);start(t)};
       return osc;
     }
   };
   const sound={};audioTest.initSound({sound,basics:{$:id=>document.getElementById(id)}});
   window.engine=sound.AudioEngine;engine.tune(0xfb46c2a7);
   document.querySelector('button').onclick=()=>{engine.init();engine.playSonarPing()};
 });
 await p.tap('#ping');
 await p.waitForFunction(()=>ac.state==='running');
 const notes=await p.evaluate(()=>freqs);
 assert.equal(notes.length,20);
 const score=planetMusic(0xfb46c2a7);
 score.motif.forEach((d,i)=>{
   assert(Math.abs(notes[4+i*4][0]-score.hz(d+5))<0.01);
   assert(Math.abs(notes[4+i*4][1]-notes[4][1]-score.steps[i]*score.beat/2)<0.001);
 });
 assert(await p.evaluate(()=>{engine.setEnabled(false);engine.playSonarPing();return freqs.length===20}));
 console.log('Touch activation, pitch, clock, mute passed');
 const result=await p.evaluate(async ({ambientDemo,trailDemo,dubDemo,pathDemo,firstDemo,staffDemo,poolsDemo})=>{
   const rate=32000, length=rate*(firstDemo?16:pathDemo?24:dubDemo?40:trailDemo?16:ambientDemo?48:24);
   const ctx=new OfflineAudioContext(2,length,rate);
   const replies=[];
   const oscillator=ctx.createOscillator.bind(ctx);
   ctx.createOscillator=()=>{
     const osc=oscillator(), start=osc.start.bind(osc);
     osc.start=time=>{
       if(osc.detune.value===4) replies.push([time,osc.frequency.value]);
       start(time);
     };
     return osc;
   };
   window.AudioContext=function(){return new Proxy(ctx,{get(target,key){
     if(key==='state')return 'running';
     const v=target[key];return typeof v==='function'?v.bind(target):v;
   }})};
   const sound={};audioTest.initSound({sound,basics:{$:id=>document.getElementById(id)}});
   const e=sound.AudioEngine;e.tune(0xfb46c2a7);if(firstDemo)e.setSeeking(true);e.init();if (!firstDemo && !pathDemo && !ambientDemo && !trailDemo && !dubDemo) e.perform("glass");
   const events=[[4.5,()=>e.perform('wood')],[9,()=>e.perform('tide')],[13.5,()=>e.perform('basalt')],
     [18,()=>e.playStone(true)],[19.5,()=>e.playSonarPing()]];
   for(let i=0;i<9;i++) events.push([19+i*60/86/2,()=>e.playPellet(i+1)]);
   if (firstDemo) {
     events.length=0;
     for(let i=0;i<320;i++) events.push([i/20,()=>{
       const t=i/20;
       if(i===55 || i===194)e.dogCue('tag',-0.3);
       if(i===245)e.dogCue('far');
       if(i===292){e.setSeeking(false);e.awaken()}
       if(i===112)e.brace(0.045,0.42);
       if(i===136)e.brace(0.13,1.6);
       if(i===155)e.brace(0.09,1.15);
       if(i===210)e.brace(0.062,1.45);
       if(i===273)e.brace(0.056,0.86);
       if(i<100) e.call(Math.max(0,(t-1.6)/3.4),i<65?-0.52:0);
       if((i>=32 && i<100) && i%8===0)e.playFootstep('dust',i%16===0);
       e.updateAmbience(0,t);
     }]);
   }
   if (ambientDemo) {
     events.length=0;
     e.updateAmbience(0,0);
     for(let frame=1;frame<480;frame++) events.push([frame/10,()=>e.updateAmbience(0,frame/10)]);
   }
   if (trailDemo || pathDemo) {
     events.length=0;
     // Script three passes of the opening phrase, with a change of direction.
     const phrase=[['water',0],['water',4],['water',5],['ore',3]];
     for(let i=0;i<(pathDemo?240:160);i++) events.push([i/10,()=>e.updateAmbience(0,i/10)]);
     const pair=phrase.slice(0,2);
     for(const [offset,pattern,spacing] of poolsDemo ? [[1,pair,0.48],[8,[...pair].reverse(),0.48],[15,pair,0.48]] : pathDemo ? [[1,phrase,0.48],[12,[...phrase].reverse(),0.48]] : [[1,phrase,0.47],[5.7,[...phrase].reverse(),0.63],[10.6,phrase,0.35]]){
       if(staffDemo){
         events.push([offset-0.16,()=>e.motion(true)]);
         events.push([offset+spacing*(pattern.length-1)+0.21,()=>e.motion(false)]);
       }
       pattern.forEach(([kind,d],i)=>events.push([offset+spacing*i+0.018,()=>e.playTerrain(kind,d)]));
     }
     if(poolsDemo){
       events.push([16.52,()=>e.motion(true)],[17.92,()=>e.motion(false)]);
       [16.64,17.06,17.48].forEach((t,i)=>events.push([t,()=>e.playFootstep('dust',i!==1)]));
     }
     events.sort((a,b)=>a[0]-b[0]);
   }
   if (dubDemo) {
     events.length=0;
     // One continuous score. Simulate walking, a pursuit, a power window and exit.
     for(let frame=0;frame<800;frame++){
       const t=frame/20;
       events.push([t,()=>{
         const bloom=t>=8 && t<32;
         if(t===8 || t===32)e.playStone(bloom);
         const chain=t<13?0:Math.min(12,Math.floor((t-13)*1.4));
         e.updateAmbience(0,t,bloom?{chain,power:t>=23&&t<29,danger:t>=17&&t<23?0.92:0}:null);
         if(frame>=13 && frame<=112 && frame%8===0)
           e.playFootstep(['dust','ice','basalt'][Math.floor((frame-13)/35)],frame%16===0);
         if(frame>=230 && frame<612 && frame%7===0)e.playFootstep('dust',frame%14===0);
         if(t>=13 && t<22 && (frame-260)%14===0)e.playPellet(1+(frame-260)/14);
         if(t===23)e.playGeodeChime();
       }]);
     }
   }
   for(const [t,action] of events)ctx.suspend(t).then(()=>{action();ctx.resume()});
   const buf=await ctx.startRendering(),l=buf.getChannelData(0),r=buf.getChannelData(1);
   let peak=0,energy=[0,0,0,0,0];
   for(let i=0;i<length;i++){peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));energy[Math.min(4,Math.floor(i/(rate*(firstDemo?3.2:dubDemo?8:trailDemo?3.2:ambientDemo?9.6:4.5))))]+=l[i]*l[i]}
   const wav=new Uint8Array(44+length*4),v=new DataView(wav.buffer);
   function str(offset,s){wav.set(new TextEncoder().encode(s),offset)}
   str(0,'RIFF');v.setUint32(4,wav.length-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);
   v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);
   v.setUint16(32,4,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*4,true);
   for(let i=0;i<length;i++){
     const gain=27000/peak*Math.min(1,(length-i)/(firstDemo||pathDemo||ambientDemo||trailDemo||dubDemo?48000:4000));
     v.setInt16(44+4*i,l[i]*gain,true);v.setInt16(46+4*i,r[i]*gain,true);
   }
   let s='';for(let i=0;i<wav.length;i+=16384)s+=String.fromCharCode(...wav.subarray(i,i+16384));
   return {encoded:btoa(s),peak,energy,replies};
 },{ambientDemo,trailDemo,dubDemo,pathDemo,firstDemo,staffDemo,poolsDemo});
 console.log(result.peak,result.energy);
 if(staffDemo){
   console.log(result.replies);
   const expected=poolsDemo?[5,9,5,9,5,5]:[5,9,10,8,5,8,10,9,5];
   assert.equal(result.replies.length,expected.length);
   expected.forEach((degree,i)=>assert(Math.abs(result.replies[i][1]-score.hz(degree))<0.01));
 }
 assert(result.peak<1&&result.energy.every(v=>v>1));
 writeFileSync(poolsDemo?'Maze-Planet-7.9C-Two-Pools.wav':dubDemo?'Maze-Planet-Effects-in-Play.wav':firstDemo?'Maze-Planet-Precipice.wav':staffDemo?'Maze-Planet-Staff-Memory.wav':pathDemo?'Maze-Planet-Path-Echoes.wav':trailDemo?'Maze-Planet-Water-and-Stone.wav':ambientDemo?'Maze-Planet-Undersong.wav':'Maze-Planet-Four-Voices.wav',Buffer.from(result.encoded,'base64'));
}finally{await browser.close()}
