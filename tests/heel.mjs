import assert from 'node:assert/strict';
import {firstWalk} from '../src/first-path.js';
import {heel} from '../src/heel.js';
import {pup} from '../src/pup.js';

for(const fps of [20,30,60,120]){
  const dt=1/fps, dog=pup(), walk=firstWalk(), keys=new Set();
  const follow=heel(dog,walk.pos);
  let time=0,max=0,min=10,peak=0;
  const last=dog.root.position.clone();
  function tick(){
    const frame=walk.step(dt,keys,null);
    time+=dt;
    follow(dt,time,frame.pos);
    const distance=dog.root.position.distanceTo(frame.pos);
    min=Math.min(min,distance);
    max=Math.max(max,distance);
    peak=Math.max(peak,last.distanceTo(dog.root.position)/dt);
    last.copy(dog.root.position);
    return frame;
  }
  for(let i=0;i<fps*3;i++)tick();
  assert(max<0.8);
  for(const d of 'UULLLLUDRRRRRRUULLLLUUURRUU'){
    const cell=tick().cell;
    walk.tap(({U:'up',D:'down',R:'right',L:'left'})[d]);
    for(let i=0;i<fps && tick().cell===cell;i++){}
    assert.notEqual(tick().cell,cell);
  }
  assert(tick().done);
  console.log({fps,min,max,peak});
  assert(peak<=4.401 && min>0.20 && max<1);
}
