import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import assert from 'node:assert/strict';

const files=process.argv[2]?[process.argv[2],'src/sound.js']:['src/sound.js'];
const browser=await chromium.launch();
try {
 const rate=32000, clips=[];
 for (const file of files) {
  const p=await browser.newPage();
  const bundle=await build({stdin:{contents:readFileSync(file,'utf8'),resolveDir:resolve('src')},bundle:true,write:false,globalName:'mp',format:'iife'});
  await p.setContent('<span id="tuning"></span><button id="bSound"></button>');
  await p.addScriptTag({content:bundle.outputFiles[0].text});
  const result=await p.evaluate(async rate=>{
    const ctx=new OfflineAudioContext(1,rate*6,rate);
    let seed=43;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.AudioContext=function(){return new Proxy(ctx,{get(o,k){
      if(k==='state')return 'running';
      const v=o[k];return typeof v==='function'?v.bind(o):v;
    }})};
    const sound={};mp.initSound({sound,basics:{$:id=>document.getElementById(id)}});
    const engine=sound.AudioEngine;engine.init();
    const hits=[];
    ['dust','ice','basalt'].forEach((name,i)=>{
      for(let j=0;j<4;j++){
        const t=2*i+0.2+j*Math.PI/8.2;
        hits.push(t);
        ctx.suspend(t).then(()=>{engine.playFootstep(name,j%2===0);ctx.resume()});
      }
    });
    ctx.suspend(5.65).then(()=>{engine.setEnabled(false);engine.playFootstep();ctx.resume()});
    const a=(await ctx.startRendering()).getChannelData(0);
    const rms=(t,len)=>Math.sqrt(a.slice(Math.floor(t*rate),Math.floor((t+len)*rate)).reduce((s,x)=>s+x*x,0)/(len*rate));
    let peak=0;
    const pcm=new Int16Array(a.length);
    a.forEach((x,i)=>{peak=Math.max(peak,Math.abs(x));pcm[i]=Math.round(32767*x)});
    const bytes=new Uint8Array(pcm.buffer);let raw='';
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {peak,rms:rms(0,6),hits:hits.map(t=>rms(t,0.15)),mute:rms(5.9,0.08),pcm:btoa(raw)};
  },rate);
  const {pcm,...stats}=result;
  console.log(file,stats.peak,stats.rms,stats.hits.map(x=>x.toFixed(4)).join(' '));
  assert(stats.peak<0.95&&stats.mute<0.0003&&stats.hits.every(x=>x>0.001));
  if(file==='src/sound.js')for(let i=0;i<12;i+=2)assert(stats.hits[i]>stats.hits[i+1]);
  clips.push({samples:Buffer.from(pcm,'base64'),...stats});
  await p.close();
 }
 if(clips.length===2){
   const wav=Buffer.alloc(44+rate*24);
   wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
   wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
   wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);
   wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
   const target=Math.min(...clips.map(c=>0.85*c.rms/c.peak));
   let offset=44;
   for(const c of clips)for(let i=0;i<c.samples.length;i+=2){
     const fade=Math.min(1,i/1600,(c.samples.length-i)/1600);
     wav.writeInt16LE(Math.round(c.samples.readInt16LE(i)*target/c.rms*fade),offset);
     offset+=2;
   }
   writeFileSync('Maze-Planet-Brush-Comparison.wav',wav);
 }
} finally {await browser.close()}
