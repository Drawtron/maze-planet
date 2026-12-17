import assert from 'node:assert/strict';
import {initBasics} from '../src/basics.js';
import {initFields} from '../src/fields.js';
import {initPlanet} from '../src/planet.js';
import {streams,nextSeed} from '../src/seed.js';
globalThis.matchMedia=()=>({matches:false});
const game={basics:{},fields:{},planet:{}};
initBasics(game);
initFields(game);
initPlanet(game);
const {planet:p,basics}=game;
let open=0,closed=0,lowest=1,minWidth=Infinity,maxWidth=0;
for(const seed of [0xfb46c2a7,0x1d4d,...Array.from({length:98},(_,i)=>nextSeed(i))]){
  p.genMaze(false,streams(seed));
  const probe=p.cells[0].dir;
  const sample=()=>p.heightAt(probe,p.pathDist(probe));
  const original=sample();
  for(const bloom of [false,true]){
    p.setBloom(bloom);
    p.cells.forEach((cell,i)=>{
      if(p.blocked.has(i))return;
      for(const j of cell.nb){
        if(j<i || p.blocked.has(j))continue;
        const mid=cell.dir.clone().lerp(p.cells[j].dir,0.5).normalize();
        const d=p.pathDist(mid),edge=p.jag(mid);
        const wall=p.wallT(d+edge);
        if(cell.open.has(j)){
          open++;
          assert.equal(wall,0);
          assert.equal(p.heightAt(mid,d),p.heightAt(mid,d,0));
          minWidth=Math.min(minWidth,basics.W-edge);
          maxWidth=Math.max(maxWidth,basics.W-edge);
        }else{
          closed++;
          lowest=Math.min(lowest,wall);
        }
      }
    });
  }
  p.setBloom(false);
  assert.equal(sample(),original);
}
console.log({open,closed,lowest,minWidth,maxWidth});
assert(lowest>=0.75,'A closed divider looks passable');
assert(minWidth>=0.0339 && maxWidth<=0.0561 && maxWidth-minWidth>0.02);
