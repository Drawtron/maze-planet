import assert from 'node:assert/strict';
import {arrangement,createUndersong} from '../src/undersong.js';
import {planetMusic} from '../src/music.js';
import {staffListener,staffLights} from '../src/staff.js';

const lights=staffLights();
lights.add(1,5,0.7);
lights.add(1.35,9,0.5);
assert.equal(lights.at(0.99),null);
assert.equal(lights.at(1.34).degree,5);
assert.equal(lights.at(1.35).degree,9);
assert.equal(lights.at(1.86),null);
lights.add(2,5,1);
lights.clear();
assert.equal(lights.at(2),null);

function run(seed,degrees,action='') {
  const node=()=>({gain:{setTargetAtTime(){}},frequency:{},delayTime:{},connect(n){return n}});
  const ctx={currentTime:0,createGain:node,createBiquadFilter:node,createDelay:node};
  const notes=[];
  const bank={play(id,target,hz,time){
    if(id==='staff') notes.push([Math.round(time/period),hz]);
  },cancel(){}};
  const score=planetMusic(seed), period=score.beat/2;
  const song=createUndersong(ctx,bank,node(),score,arrangement(seed),0);
  for(let i=0;i<140;i++){
    ctx.currentTime=i*period/4;
    song.update(0.65);
    if(i===1)song.motion(true);
    if(i===24 && action!=='walking')song.motion(false);
    if(i%8===4 && (i-4)/8<degrees.length) song.remember('water',degrees[(i-4)/8]);
    if(i===25 && ['hush','stop'].includes(action)) song[action]();
    if(i===33 && action==='resume')song.motion(true);
    if(i===33 && action==='remember') song.remember('water',0);
  }
  return notes;
}
for(let seed=0;seed<100;seed++){
  const score=planetMusic(seed);
  for(const [line,reply] of [[[0,4,5],[5,9,10,5]],[[5,4,0],[10,9,5]],[[0,4],[5,9,5]]]){
    assert.deepEqual(run(seed,line),reply.map((d,i)=>[[8,10,12,14][i],score.hz(d)]));
  }
  for(const line of [[0],[3,3,3]])assert.deepEqual(run(seed,line),[]);
  for(const action of ['walking','hush','stop'])assert.deepEqual(run(seed,[0,4,5],action),[]);
  for(const action of ['resume','remember'])assert.equal(run(seed,[0,4,5],action).length,1);
}
const staff=staffListener();
staff.motion(true,0);
[0,2,3,4,5].forEach((d,i)=>staff.listen([0,1,1,3,7][i],d));
staff.motion(false,8);
assert.equal(staff.take(9),undefined);
assert.deepEqual([10,11,13,16,18].map(t=>staff.take(t).degree),[7,8,9,10,5]);
staff.clear();
staff.motion(true,0);staff.listen(1,0);staff.listen(2,4);staff.motion(false,3);
assert(staff.take(5));
staff.motion(true,6);staff.listen(6,2);staff.listen(7,3);staff.motion(false,8);
assert.equal(staff.take(10),undefined);
staff.motion(true,11);staff.motion(false,17);
assert.equal(staff.take(19),undefined);
console.log('100 planets: stop timing, note order, silence, interruption, memory limit, cooldown and expiry passed');

// First echo falls between the staff's attacks. Verify lookahead and cancellation.
{
  const score=planetMusic(42), tick=score.beat/2;
  const node=()=>({gain:{setTargetAtTime(){}},connect(n){return n}});
  const ctx={currentTime:0,createGain:node};
  const echoes=[];
  const bank={cancel(){},play(id,target,hz,t,gain,length,pan){
    if(id==='wood'&&Math.abs(pan)===0.32)echoes.push(gain);
  }};
  const song=createUndersong(ctx,bank,node(),score,arrangement(42),0);
  for(let i=0;i<=24;i++){
    ctx.currentTime=i*tick;
    song.update(0.65);
    if(i===1){song.motion(true);song.remember('water',0);}
    if(i===3)song.remember('water',4);
    if(i===6)song.motion(false);
    if(i===7){
      ctx.currentTime=8*tick-0.05;
      song.update(0.65);
      assert.equal(song.light(ctx.currentTime),null);
    }
    if(i===8)assert(song.light(ctx.currentTime)?.degree===5);
    if(i===12){song.motion(true);assert.equal(song.light(ctx.currentTime),null);}
  }
  assert.equal(echoes.length,4);
  assert(echoes[0]<echoes[2] && echoes[1]<echoes[3]);
  assert.equal(echoes[2],0.077*0.48);
}
