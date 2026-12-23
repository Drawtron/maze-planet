import assert from 'node:assert/strict';
import {initBasics} from '../src/basics.js';
import {initPlanet} from '../src/planet.js';
import {initFields} from '../src/fields.js';
import {streams,nextSeed} from '../src/seed.js';
import {echoRoute,branchReplies} from '../src/echo.js';
import {wavePaths} from '../src/ripple.js';

globalThis.matchMedia=()=>({matches:false});
const game={basics:{},fields:{},planet:{}};
initBasics(game);initFields(game);initPlanet(game);
const p=game.planet;
let forks=0, returns=0;
for(let i=0;i<100;i++){
  p.genMaze(false,streams(nextSeed(i)));
  const leaves=p.cells.flatMap((v,j)=>v.open.size===1?[j]:[]);
  const goal=leaves.pop();
  const gems=leaves.slice(0,3).map(cell=>({cell}));
  const targets=[goal,...gems.map(g=>g.cell)].map(cell=>p.bfs(cell).dist);
  for(let start=0;start<p.cells.length;start++){
    if(p.blocked.has(start))continue;
    const paths=wavePaths(p,start,game.basics.R);
    assert.ok(paths.length<=16);
    for(const {a,b,depth,blind} of paths){
      assert(p.cells[a].open.has(b));
      assert(depth===1||depth===2);
      assert.equal(blind,p.cells[b].open.size===1);
      if(blind)returns++;
    }
    if(p.cells[start].open.size<3)continue;
    forks++;
    for(let n=0;n<4;n++){
      const answers=branchReplies(p,start,gems.slice(n),goal);
      const expected=n===3?[targets[0]]:targets.slice(n+1);
      const valid=[...p.cells[start].open].filter(nb=>expected.some(d=>d[nb]<d[start]));
      assert.deepEqual(answers.map(r=>r.next).sort(),valid.sort());
      for(const a of answers){
        assert.equal(a.home,n===3);
        const route=echoRoute(p,start,a.next);
        assert(route.length<=4);
        for(let j=1;j<route.length;j++){
          assert(p.cells[route[j-1]].open.has(route[j]));
          if(j>1)assert.equal(p.cells[route[j-1]].open.size,2);
        }
      }
    }
  }
}
console.log('100 planets checked,',forks,'forks and',returns,'blind-end reflections');
