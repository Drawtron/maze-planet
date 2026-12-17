import assert from 'node:assert/strict';
import {initBasics} from '../src/basics.js';
import {initFields} from '../src/fields.js';
import {initPlanet} from '../src/planet.js';
import {streams} from '../src/seed.js';
import {acousticProbe,localMix} from '../src/acoustics.js';
import {profiles} from '../src/effects.js';
globalThis.matchMedia=()=>({matches:false});
const game={basics:{},fields:{},planet:{}};
initBasics(game);initFields(game);initPlanet(game);
const p=game.planet,probe=acousticProbe(p,game.basics);
function board(seed){
  const stream=streams(seed);
  p.genMaze(false,stream);
  const spawn=stream('spawn');let start;
  do start=Math.floor(spawn()*p.cells.length); while(p.blocked.has(start));
  return start;
}
export function locations(){
  const start=board(0xfb46c2a7), {dist}=p.bfs(start);
  const nodes=p.cells.flatMap((cell,i)=>dist[i]>=0?[{i,...probe(cell.dir)}]:[]);
  const best=fn=>nodes.reduce((a,b)=>fn(a)>fn(b)?a:b);
  return {
    Open:best(n=>-n.canyon-n.mist-n.heat),
    Canyon:best(n=>n.canyon-n.heat-n.mist),
    Mist:best(n=>n.mist-n.canyon*0.1),
    Volcano:best(n=>n.heat-n.canyon*0.1)
  };
}
if(process.argv[1].endsWith('acoustics.mjs')){
  for(let seed=0;seed<100;seed++){
    const start=board(seed);
    const route=[start,...p.route(start,p.farthest(start))];
    const visit=i=>probe(p.cells[i].dir);
    const forward=route.map(visit);
    assert.deepEqual(forward,route.slice().reverse().map(visit).reverse());
    for(const n of forward){
      assert(Object.values(n).every(v=>v>=0 && v<=1));
      for(const mix of Object.values(profiles))assert(localMix(mix,n).every(v=>v>=0&&v<=100));
    }
    assert(Math.max(...forward.map(n=>n.canyon))>0.6);
    assert(Math.min(...forward.map(n=>n.canyon))<0.4);
  }
  const places=locations();
  console.table(places);
  const values=Object.values(places).map(n=>localMix(profiles.Orbit,n));
  console.table(values);
  assert(values[1][4]>values[0][4] && values[2][1]>values[0][1] && values[3][0]>values[0][0]);
  console.log('100 planets, bounds and route reversal passed');
}
