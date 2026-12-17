import assert from 'node:assert/strict';
import {arrangement,eventsAt,createUndersong} from '../src/undersong.js';
import {planetMusic} from '../src/music.js';
const signatures = new Set();
for(let seed=0;seed<100;seed++){
 const score=planetMusic(seed), plan=arrangement(seed);
 const sequence=Array.from({length:256},(_,i)=>eventsAt(plan,score,i));
 assert.deepEqual(sequence,Array.from({length:256},(_,i)=>eventsAt(arrangement(seed),score,i)));
 assert.notDeepEqual(sequence.slice(0,128),sequence.slice(128));
 assert(sequence.slice(118,128).every(notes=>notes.length===0));
 const notes=sequence.flat();
 assert.equal(new Set(notes.map(n=>n.voice)).size,4);
 assert(notes.every(n=>Number.isFinite(score.hz(n.degree))&&n.gain>0&&n.beats>0));
 signatures.add(JSON.stringify(plan.chords)+plan.bells+plan.taps+plan.pan+plan.colour);
}
const node = ()=>({gain:{setTargetAtTime(){}},frequency:{},delayTime:{},connect(n){return n}});
const ctx={currentTime:0,createGain:node,createBiquadFilter:node,createDelay:node};
let scheduled=0;
const bank={play(id,target,hz,time){assert(time>=ctx.currentTime);scheduled++},cancel(){}};
const music=createUndersong(ctx,bank,node(),planetMusic(0),arrangement(0),0);
for(let i=0;i<300;i++){ctx.currentTime=i*0.05;music.update(0.65)}
const before=scheduled;ctx.currentTime+=120;music.update(0.65);
assert(scheduled-before<=5);
music.stop();music.update(0);
assert(scheduled-before<=5);
console.log('100 deterministic evolving scores,',signatures.size,'arrangements, rests and 120s scheduler gap passed');
