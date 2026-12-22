import {build} from 'esbuild';
import fs from 'node:fs';
const $all={}, listeners={};
function item(){
 const x={add(){},showModal(){this.open=true},close(){this.open=false},querySelectorAll:()=>[],querySelector:item,append(){},replaceChildren(){},children:[],setAttribute(){},blur(){},addEventListener(){},classList:{add(){},remove(){},toggle(){}},appendChild(){},prepend(){},remove(){},style:{setProperty(){}},dataset:{},getContext(){return new Proxy({createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))})}};
 return x;
}
const html=fs.readFileSync('src/page.html','utf8');
for(const m of html.matchAll(/id="(.*?)"/g))$all[m[1]]=item();

Object.assign(globalThis,{Option:item,window:globalThis,innerWidth:1360,innerHeight:768,devicePixelRatio:1,history:{replaceState(){}},document:{body:item(),documentElement:item(),addEventListener(){},getElementById:id=>$all[id],createElement:item,querySelectorAll:()=>[],querySelector:()=>item()},matchMedia:()=>({matches:false}),location:{hash:'',search:''},requestAnimationFrame(){},addEventListener:(key,f)=>(listeners[key]??=[]).push(f),setInterval(f,t){},setTimeout(){}});
import assert from 'node:assert/strict';
const code='MP1-FB46C2A7';
location.hash='#'+code;
let mirror=process.env.FRESH ? null : JSON.stringify({version:1,revision:1,active:code,player:{staff:false,best:0,sound:true,night:false,first:code},planets:{[code]:{cell:348,goal:12,flags:5,clears:0,geodes:[]}}});globalThis.localStorage={getItem:()=>mirror,setItem:(key,value)=>{mirror=value}};
const r=await build({define:{__BENCHMARK__:'false'},entryPoints:['src/main.js'],write:false,bundle:true,platform:'node',format:'iife',plugins:[{name:'mock',setup(b){b.onLoad({filter:/src\/(graphics|main|loop)\.js$/},({path})=>{
let s=fs.readFileSync(path,'utf8').replace(/new THREE.WebGLRenderer\(.*\);/,'({domElement:document.body,shadowMap:{},info:{render:{}},setPixelRatio(){},setSize(){},render(s,c){c.updateMatrixWorld();s.updateMatrixWorld()}});').replace(/const pmrem[\s\S]*?pmrem.dispose\(\);/,'') .replace('initSaves(game).then','globalThis.g=game;globalThis.boot=initSaves(game).then').replace(/.catch\(err => game.basics.showErr.*;/,';').replaceAll("catch (err) {","catch (err) {throw err;");
return {contents:s,loader:'js'}
})}}]});
eval(r.outputFiles[0].text);
await globalThis.boot;
const {session:s,gems,loop,planet,scoring}=globalThis.g;
const t=s.temple;
assert.equal(s.hasStaff,true);
assert.equal(s.inPass,false);
assert.equal(s.ledge,undefined);
assert.equal(s.crystal.staff.parent,g.alien.rider);
assert.equal($all.replayIntro,undefined);
if(process.env.FRESH) assert.equal(s.cur,scoring.startCell);
assert.equal(s.goal,planet.farthest(scoring.startCell));
assert.equal(t.cell,s.goal);
assert.equal(planet.cells[t.cell].open.size,1);
assert.equal(gems.geodes.length,3);
const seed=s.seed, steps=[];
g.sound.AudioEngine.seatGeode=(degree,i)=>steps.push(i);
function ascend(){
  s.returnToStone(t.approachCell,false);
  s.fwd.copy(t.faceDir);
  s.camUp.copy(s.fwd);
  g.controls.keys.add('up');
  loop.step(.05);
  g.controls.keys.clear();
}
ascend();
assert.equal(t.state,'idle');
for(const gd of gems.geodes){
  assert.notEqual(gd.cell,t.cell);
  s.returnToStone(gd.cell,false);
  loop.step(.05,2);
}
assert.equal(gems.geodesCollected,3);
ascend();
assert.equal(t.state,'ascending');
loop.step(.05,105);
assert.equal(t.landed,1);
assert.equal(s.awakened,false);
s.returnToStone(t.approachCell,false);
assert.equal(t.landed,0);
steps.length=0;
ascend();
loop.step(.05,200);
assert.deepEqual(steps,[0,1,2]);
assert.equal(s.savedPlanet(seed).awakened,true);
assert.equal($all.observatory.open,true);
$all.obsClose.onclick();
loop.step(.05,80);
assert.equal(t.state,'idle');
ascend();
loop.step(.05,145);
assert.equal(steps.length,3);
$all.obsVisit.onclick();
assert.notEqual(s.seed,seed);
assert.equal(s.stage,2);
assert.equal(gems.geodesCollected,0);
assert.equal(g.observatory.isUnlocked(),false);
s.newMaze(1,seed,JSON.parse(mirror).planets[code]);
assert.equal(t.landed,3);
assert.equal(s.awakened,true);
console.log('Passed: fixed exit, early arrival, interruption, three placements, stay, travel, reload');
