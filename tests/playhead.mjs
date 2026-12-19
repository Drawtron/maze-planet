import assert from 'node:assert/strict';
import {Transport,midi} from '../src/score.js';
import {validate} from '../src/performance.js';
import {voices} from '../src/voices.js';
import sample from '../src/example.json' with {type:'json'};

validate(sample,0xfb46c2a7,86);
assert.throws(()=>validate({...sample,path:[]},sample.seed,86));
assert.throws(()=>validate({...sample,notes:[{...sample.notes[0],note:256}]},sample.seed,86));
const echo=[];
const t=new Transport(60/86,(e,time,loop)=>{if(loop)echo.push({time,e})});
const start=0.5, span=t.seconds*8;
t.record(start,[0,0,1]);
for(const e of sample.notes)t.hit(start+e.t*t.seconds,e);
for(let i=0;i*0.022<101*span-0.12;i++)t.tick(start+i*0.022);
assert.equal(echo.length,100*sample.notes.length);
for(let i=0;i<echo.length;i++){
 const {time,e}=echo[i];
 const n=Math.floor(i/sample.notes.length)+1;
 const expected=sample.notes[i%sample.notes.length];
 assert.equal(e.note,expected.note);
 assert.ok(Math.abs(time-start-n*span-expected.t*t.seconds)<0.023);
}
const bytes=midi(sample.notes,sample.bpm);
assert.equal(new DataView(bytes.buffer).getUint32(18),bytes.length-22);
let pos=22,tick=0,ons=0;const active=new Set();
while(pos<bytes.length){
 let delta=0;
 do{delta=delta*128+(bytes[pos]&127)}while(bytes[pos++]&128);
 tick+=delta;
 const cmd=bytes[pos++];
 if(cmd===255){pos++;const size=bytes[pos++];pos+=size;continue}
 const pitch=bytes[pos++];pos++;
 if(cmd===144){assert.ok(!active.has(pitch));active.add(pitch);ons++}
 else {assert.equal(cmd,128);assert.ok(active.delete(pitch))}
}
assert.equal(active.size,0);
assert.equal(tick,3840);assert.equal(ons,28);
const node=()=>({gain:{},delayTime:{},connect:node});
const ctx={createGain:node,createDelay:node,currentTime:0};
const rack=voices(ctx,node()),sent=[];
rack.select('test',{state:'connected',send:b=>sent.push(b)});
rack.play(sample.notes[0],0,true,1);
await new Promise(r=>setTimeout(r,12));
rack.cancel(true);
assert.deepEqual(sent,[[144,62,59],[128,62,0]]);
console.log('100 cycles, take validation, eight-beat MIDI round trip and simulated MIDI output passed');
