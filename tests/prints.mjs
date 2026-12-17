import * as T from 'three';
import assert from 'node:assert/strict';
import {initBasics} from '../src/basics.js';
import {initFields} from '../src/fields.js';
import {initPlanet} from '../src/planet.js';
import {initLandscape} from '../src/landscape.js';
import {createTrail} from '../src/trail.js';
import {initTracks} from '../src/tracks.js';
import {streams} from '../src/seed.js';
globalThis.matchMedia=()=>({matches:false});
const scene=new T.Scene(),notes=[];
const game={graphics:{scene},basics:{},fields:{},planet:{},shaders:{terrainMat:new T.MeshBasicMaterial({side:T.DoubleSide})},
 textures:{pbr:{dustNorm:null},dustTex:null,smokeTex:null},landscape:{},tracks:{},session:{},
 sound:{AudioEngine:{playTerrain:(...args)=>notes.push(args)}},alien:{stance:()=>1}};
const {planet,landscape,tracks,session}=game;
for(const init of [initBasics,initFields,initPlanet,initLandscape,initTracks])init(game);
const seed=0xfb46c2a7,stream=streams(seed);
planet.genMaze(false,stream);
const spawn=stream('spawn');
do session.cur=Math.floor(spawn()*planet.cells.length);while(planet.blocked.has(session.cur));
const terrain=landscape.buildTerrain();
const trail=session.trail=createTrail(game);
trail.place(seed,session.cur);
session.to=planet.route(session.cur,planet.farthest(session.cur))[0];
const pool=trail.sites.find(s=>s.a===session.cur&&s.b===session.to);
const ray=new T.Raycaster(), origin=new T.Vector3();
const count=scene.children.length;
for(const bloom of [false,true,false]){
  landscape.setBloom(bloom);
  for(const i of [1,65,130,212,270,367]){
    const n=planet.cells[i].dir;
    ray.set(origin,n);
    const target=ray.intersectObject(terrain)[0].distance;
    assert(Math.abs(landscape.groundPoint(n.clone()).length()-target-0.003)<1e-5);
  }
  for(let i=0;i<1500;i++){
    tracks.stampFootprint(pool.pos,pool.normal,pool.z,i%2?1:-1,i%2?'dust':'mud');
    tracks.updateTracks(.01,false);
  }
  assert.equal(scene.children.length,count);
  assert.equal(tracks.fpPool.length,48);
  tracks.updateTracks(10,false);
  assert.equal(tracks.fpPool.filter(f=>f.life>0).length,24);
  tracks.resetTracks();
  assert(tracks.fpPool.every(f=>!f.life));
}
session.t=pool.t-.52/pool.length;
trail.update(.01,true);assert(trail.bank&&!trail.wet);
session.t=pool.t-.16/pool.length;
trail.update(.01,true);assert(trail.wet&&!trail.bank);
assert.equal(trail.landing,pool.strike);
assert(Math.abs(pool.strike.distanceTo(pool.pos)-Math.hypot(.042,.16-.135))<1e-6);
for(let i=0;i<80;i++)trail.update(.01,false);
assert.equal(notes.length,1);
assert.equal(trail.landing,null);
trail.reset();
assert(!trail.wet&&!trail.bank);
console.log('4500 steps, 48 slots, six terrain faces, Bloom, bank and single splash passed');
