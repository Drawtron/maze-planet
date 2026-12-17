import assert from 'node:assert/strict';
import {firstWalk} from '../src/first-path.js';
const walk=firstWalk(),keys=new Set();
const tick=()=>walk.step(0.05,keys,null);
function move(d){
  walk.tap(d);
  let state;
  for(let i=0;i<18;i++)state=tick();
  return state;
}
const first=tick();
assert.equal(move('left').cell,first.cell);
move('up');const fork=move('up');
assert.equal(fork.turn,'right');
for(let i=0;i<4;i++)move('left');
const dead=move('up');
assert.equal(dead.turn,'down');
assert.equal(move('up').cell,dead.cell);
move('down');
for(let i=0;i<4;i++)move('right');
assert.equal(tick().cell,fork.cell);
for(const d of ['right','right','up','up','left','left','left','left','up','up','up','right','right','up','up']){
  assert.equal(tick().turn,d);move(d);
}
assert(tick().done);
assert.equal(tick().pos.z,-9.7);
console.log('Blocked walls, detour, return, guidance and exit passed');
