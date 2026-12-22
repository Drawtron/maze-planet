import {trailScore} from '../src/trail.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { planetCode, parseCode, streams, nextSeed } from '../src/seed.js';
import { initBasics } from '../src/basics.js';
import { initFields } from '../src/fields.js';
import { initPlanet } from '../src/planet.js';

globalThis.matchMedia = () => ({matches:false});
const game = { basics:{}, fields:{}, planet:{} };
initBasics(game);
initFields(game);
initPlanet(game);
const {planet:p}=game;
for (const invalid of ['','MP2-12345678','MP1-1234','MP1-123456789','MP1-XYZ00000']) {
  assert.equal(parseCode(invalid),null);
}
const seeds = [0, 0xffffffff, 7501, ...Array.from({length:97},(_,i)=>nextSeed(i))];
const distinct = new Set();
const fixtures = createHash('sha256');
for(const seed of seeds) {
  assert.equal(parseCode(planetCode(seed).toLowerCase()),seed);
  const stream=streams(seed);
  p.genMaze(false,stream);
  const spawn=stream('spawn');
  let start;
  do start=Math.floor(spawn()*p.cells.length); while(p.blocked.has(start));
  assert.equal(p.cells[p.farthest(start)].open.size,1);
  const trail=trailScore(p,seed,start);
  assert.deepEqual(trail,trailScore(p,seed,start));
  const [first,second]=p.route(start,p.farthest(start));
  assert.deepEqual(trail.filter(s=>s.b===first).map(s=>s.kind),['water','water']);
  assert.deepEqual(trail.filter(s=>s.b===second).map(s=>s.kind),['water','ore']);
  for(const site of trail) assert(p.cells[site.a].open.has(site.b));
  const tree=p.edges, expected=p.bloomEdges, craters=p.craters, volcano=p.volc;
  assert.equal(tree.length,p.cells.length-p.blocked.size-1);
  assert.equal(p.bfs(tree[0][0]).dist.filter(d=>d>=0).length,tree.length+1);
  const key=JSON.stringify(tree);
  distinct.add(key);
  fixtures.update(JSON.stringify([seed,volcano,tree,expected]));
  stream('wildlife')();
  p.genMaze(true,streams(seed));
  assert.equal(p.volc,volcano);
  assert.deepEqual(p.craters,craters);
  assert.deepEqual(p.edges,expected);
  assert.ok(p.edges.length>tree.length);
  for(const [a,b] of tree) assert.ok(p.cells[a].open.has(b)&&p.cells[b].open.has(a));
  p.genMaze(false,streams(seed));
  assert.deepEqual(p.edges,tree);
}
assert.equal(distinct.size,seeds.length);
const fingerprint=fixtures.digest('hex');
console.log(seeds.length,'unique connected worlds, repeatable routes and additive shortcuts',fingerprint);
assert.equal(fingerprint,'d006e89f194abb87ff600eb8cfc837b8f80f21a0507978c0935b3535f35ab29d',
  'MP1 route contract changed. Check compatibility before creating a new generator version.');
