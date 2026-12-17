import assert from 'node:assert/strict';
import {arrangement,createUndersong} from '../src/undersong.js';
import {planetMusic} from '../src/music.js';

for(let seed=0; seed<100; seed++){
  const node=()=>({gain:{setTargetAtTime(){}},frequency:{},delayTime:{},connect(n){return n}});
  const ctx={currentTime:0,createGain:node,createBiquadFilter:node,createDelay:node};
  const notes=[];
  const bank={play(id,target,hz,time,gain,length,pan){
    if (Math.abs(pan)===0.32 && ['wood','glass'].includes(id)) notes.push({id,hz,time,gain});
  },cancel(){}};
  const score=planetMusic(seed), period=score.beat/2;
  const song=createUndersong(ctx,bank,node(),score,arrangement(seed),0);
  for(let i=0;i<=120;i++){
    ctx.currentTime=i*period/4;
    song.update(0.65);
    if(i===4) song.remember('water',0);
    if(i===5) song.remember('water',4);
    if(i===12) song.remember('ore',3);
  }
  assert.deepEqual(notes.map(n=>n.hz),[4,8,4,8].map(score.hz));
  assert.deepEqual(notes.map(n=>Math.round(n.time/period)),[9,11,17,19]);
  assert(notes[2].gain<notes[0].gain);
  song.remember('ore',0);
  song.stop();
  for(let i=121;i<220;i++){ctx.currentTime=i*period/4;song.update(0.65)}
  assert.equal(notes.length,4);
}
console.log('100 planets: contact replacement, timing, pitch, decay and reset passed');
