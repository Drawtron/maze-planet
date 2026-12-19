import {build} from 'esbuild';
import fs from 'node:fs';
const $all={}, listeners={};
function item(){
 const x={children:[],setAttribute(){},blur(){},addEventListener(){},classList:{add(){},remove(){},toggle(){}},appendChild(){},prepend(){},remove(){},style:{setProperty(){}},dataset:{},getContext(){return new Proxy({createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))})}};
 return x;
}
const html=fs.readFileSync('src/page.html','utf8');
for(const m of html.matchAll(/id="(.*?)"/g))$all[m[1]]=item();
const staff=Array.from({length:6},item);
Object.assign(globalThis,{window:globalThis,innerWidth:1360,innerHeight:768,devicePixelRatio:1,history:{replaceState(){}},document:{body:item(),documentElement:item(),addEventListener(){},getElementById:id=>$all[id],createElement:item,querySelectorAll:s=>s.includes('staffKeys')?staff:[],querySelector:()=>item()},matchMedia:()=>({matches:false}),location:{hash:'',search:''},requestAnimationFrame(){},addEventListener:(key,f)=>(listeners[key]??=[]).push(f),setInterval(f,t){if(t===22)globalThis.pump=f},setTimeout(){}});
const calls=[];
const node=()=>new Proxy({setPeriodicWave(){},connect(x){return x},start(t){calls.push(t)},stop(){},disconnect(){}},{get:(o,k)=>o[k]??(o[k]={setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})});
let ac;
window.AudioContext=class {constructor(){ac=this;this.currentTime=0;this.state='running'}createGain=node;createOscillator=node;createPeriodicWave=node;createDelay=node;createStereoPanner=node;createDynamicsCompressor=node};
const r=await build({entryPoints:['src/main.js'],write:false,bundle:true,platform:'node',format:'iife',plugins:[{name:'mock',setup(b){b.onLoad({filter:/src\/(graphics|main|loop|performance)\.js$/},({path})=>{
let s=fs.readFileSync(path,'utf8').replace('const clock=new Transport','const clock=globalThis.clock=new Transport').replace(/new THREE.WebGLRenderer\(.*\);/,'({domElement:document.body,shadowMap:{},info:{render:{}},setPixelRatio(){},setSize(){},render(s,c){c.updateMatrixWorld();s.updateMatrixWorld()}});').replace(/const pmrem[\s\S]*?pmrem.dispose\(\);/,'').replace('  start();','  globalThis.g=game;start();').replaceAll("catch (err) {","catch (err) {throw err;");
return {contents:s,loader:'js'}
})}}]});
eval(r.outputFiles[0].text);
if(!window.__mazeBooted)throw Error('No boot');
$all.rec.onclick();g.controls.keys.add('up');
let from=g.session.cur;
const route=g.planet.route(from,g.planet.farthest(from));
let step=0;
const taps=new Map([[18,0],[75,2],[101,3],[155,1],[204,4],[221,3],[265,2],[305,0]]);

for(let i=0;i<540;i++){
 ac.currentTime=i/60;pump();
 g.controls.keys.clear();
 if(i<322){
   if(g.session.cur===route[step])step++;
   const want=g.steering.exitDirection(g.session.cur,route[step]);
   let best=-2,key;
   for(const k of ['up','down','left','right']){
     g.controls.keys.add(k);
     const v=g.steering.inputDir(g.planet.cells[g.session.cur].dir).dot(want);
     if(v>best){best=v;key=k}
     g.controls.keys.delete(k);
   }
   g.controls.keys.add(key);
 }
 g.loop.step(1/60,1);
 if(taps.has(i))staff[taps.get(i)].onclick({detail:0});
 
 
 if(i===440){$all.patch.value='glass';$all.patch.onchange?.()}
}
console.log(from,g.session.cur,$all.state.textContent,calls.length,$all.err.textContent);
if($all.state.textContent!=='Looping'||calls.length<12)throw Error('No loop');

const take={version:1,seed:g.session.seed,beats:8,bpm:Math.round(60/clock.seconds),notes:clock.notes,path:clock.path.map(p=>p.map(x=>+x.toFixed(5)))};
console.log(take.bpm,take.notes.map(e=>e.note),take.path.length);
if(process.argv.includes('--example'))fs.writeFileSync('src/example.json',JSON.stringify(take)+'\n');
$all.erase.onclick();
$all.run.onclick();
ac.currentTime+=0.03;pump();g.loop.step(1/60);
if(clock.mode!=='play'||clock.notes.length!==28||g.session.chase)throw Error('Demo');
$all.silence.onclick();
if(!clock.muted)throw Error('Mute');
$all.run.onclick();
if(clock.mode!=='stop')throw Error('Stop');
$all.erase.onclick();
if(clock.notes.length)throw Error('Clear');
console.log('Demo, camera, mute, stop and clear passed');
