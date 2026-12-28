import {build} from 'esbuild';
import fs from 'node:fs';
const $all={}, listeners={};
function item(){
 const x={focus(){document.activeElement=this},matches(){return true},contains(child){return child===this},add(){},click(){this.onclick?.()},showModal(){this.open=true},close(){this.open=false},querySelectorAll:()=>[],querySelector:item,append(){},replaceChildren(){},children:[],setAttribute(){},blur(){},addEventListener(){},classList:{add(){},remove(){},toggle(){}},appendChild(){},prepend(){},remove(){},style:{setProperty(){}},dataset:{},getContext(){return new Proxy({createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))})}};
 return x;
}
const html=fs.readFileSync('src/page.html','utf8');
for(const m of html.matchAll(/id="(.*?)"/g))$all[m[1]]=item();

Object.assign(globalThis,{Option:item,window:globalThis,innerWidth:1360,innerHeight:768,devicePixelRatio:1,history:{replaceState(){}},document:{body:item(),documentElement:item(),addEventListener(){},getElementById:id=>$all[id],createElement:item,querySelectorAll:()=>[],querySelector:()=>item()},matchMedia:()=>({matches:false}),location:{hash:'',search:''},requestAnimationFrame(){},addEventListener:(key,f)=>(listeners[key]??=[]).push(f),setInterval(f,t){},setTimeout(){}});
import assert from 'node:assert/strict';
const pads=['up','down','left','right'].map(d=>({
  ...item(),dataset:{d},setPointerCapture(){},
  addEventListener(type,handler){this[type]=handler;}
}));
document.querySelectorAll=selector=>selector==='#pad button'?pads:[];
$all.pad.getBoundingClientRect=()=>({left:0,top:0,width:160,height:160});
// Simulated standard-layout pad; physical hardware is a separate acceptance test.
const controller={index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
Object.defineProperty(navigator,'getGamepads',{value:()=>[controller],configurable:true});
document.hasFocus=()=>true;
document.hidden=false;
location.pathname=process.env.RIPPLE?'/ripple/':'/';
const code='MP1-FB46C2A7';
location.hash='#'+code;
let mirror=process.env.FRESH ? null : JSON.stringify({version:1,revision:1,active:code,player:{staff:false,best:0,sound:true,night:false,first:code},planets:{[code]:{cell:348,goal:12,flags:5,clears:0,geodes:[]}}});globalThis.localStorage={getItem:()=>mirror,setItem:(key,value)=>{mirror=value}};
const r=await build({define:{__BENCHMARK__:'false'},entryPoints:['src/main.js'],write:false,bundle:true,platform:'node',format:'iife',plugins:[{name:'mock',setup(b){b.onLoad({filter:/src\/(graphics|main|loop)\.js$/},({path})=>{
let s=fs.readFileSync(path,'utf8').replace(/new THREE.WebGLRenderer\(.*\);/,'({domElement:document.body,shadowMap:{},info:{render:{}},setPixelRatio(){},setSize(){},render(s,c){c.updateMatrixWorld();s.updateMatrixWorld()}});').replace(/const pmrem[\s\S]*?pmrem.dispose\(\);/,'') .replace('initSaves(game).then','globalThis.g=game;globalThis.boot=initSaves(game).then').replace(/.catch\(err => game.basics.showErr.*;/,';').replaceAll("catch (err) {","catch (err) {throw err;");
return {contents:s,loader:'js'}
})}}]});
eval(r.outputFiles[0].text);
await globalThis.boot;
// Entry is a release-only gate. The real Web Audio permission behavior is
// tested separately; here simulate a successful user activation.
assert.equal($all.entry.open,true);
if(process.env.ENTRY){
  const {session,loop,controls}=g;
  const frozen=loop.time();
  loop.step(.05,8);
  assert.equal(loop.time(),frozen,'entry freezes the simulation');
  // With no audio API in this test, an attempted start must stay in the
  // dialog and explain the fallback, rather than silently launch the game.
  await $all.enterMaze.onclick();
  assert.equal($all.entry.open,true);
  assert.match($all.entryStatus.textContent,/click or tap/);
  $all.enterMuted.onclick();
  assert.equal($all.entry.open,false);
  assert.equal(g.sound.AudioEngine.isEnabled(),false);
  loop.step(.05,2);
  assert.ok(loop.time()>frozen);
  controls.showEntry();
  g.sound.AudioEngine.activateFromGesture=async()=>true;
  await $all.enterMaze.onclick();
  assert.equal($all.entry.open,false);

  // Non-destructive default, controller cancellation, then explicit confirm.
  const buttons=[$all.stayJourney,$all.startJourney];
  $all.newJourney.contains=el=>buttons.includes(el);
  $all.stayJourney.getClientRects=$all.startJourney.getClientRects=()=>[{}];
  $all.stayJourney.getBoundingClientRect=()=>({left:0,top:0,width:100,height:44});
  $all.startJourney.getBoundingClientRect=()=>({left:0,top:54,width:100,height:44});
  $all.newJourney.querySelectorAll=()=>buttons;
  const initial=session.code;
  $all.bMenu.onclick();assert.equal($all.pause.open,true);
  $all.bNew.onclick();assert.equal($all.newJourney.open,true);
  $all.stayJourney.focus();
  loop.step(.05,2);
  controller.buttons[1].pressed=true;loop.step(.05);
  assert.equal($all.newJourney.open,false);
  assert.equal($all.pause.open,true);
  assert.equal(session.code,initial);
  controller.buttons[1].pressed=false;loop.step(.05,2);
  $all.bNew.onclick();
  $all.stayJourney.focus();
  loop.step(.05,2);
  controller.buttons[13].pressed=true;loop.step(.05);
  assert.equal(document.activeElement,$all.startJourney);
  controller.buttons[13].pressed=false;loop.step(.05);
  controller.buttons[0].pressed=true;loop.step(.05);
  assert.equal($all.newJourney.open,false);
  assert.equal($all.pause.open,false);
  assert.notEqual(session.code,initial);
  console.log('Entry and journey passed: frozen simulation, honest audio failure, mute fallback, retry, controller B cancels, D-pad selects, A confirms.');
  process.exit(0);
}
const originalActivation=g.sound.AudioEngine.activateFromGesture;
g.sound.AudioEngine.activateFromGesture=async()=>true;
await $all.enterMaze.onclick();
assert.equal($all.entry.open,false);
g.sound.AudioEngine.activateFromGesture=originalActivation;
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
if(process.env.RIPPLE){
  assert.equal(s.code,'MP1-B59505A1');
  assert.equal(s.cur,171);
  const historyBefore=mirror;
  const rig=g.alien.rider.userData;
  assert.equal(rig.eyestalks.length,2);
  assert.equal('fins' in rig,false);
  assert.deepEqual(rig.eyestalks.map(e=>e.basePiv.position.toArray()),[[-.064,.248,.015],[.064,.248,.015]]);
  assert.equal(rig.tongueSegs[0].visible,false);
  const checkPose=()=>{
    g.alien.rider.updateWorldMatrix(true,true);
    g.alien.rider.traverse(obj=>assert(obj.matrixWorld.elements.every(Number.isFinite)));
    for(const eye of rig.eyestalks)assert(eye.gaze.parent===eye.eyeHead);
  };
  checkPose();
  let replies,bounce;
  g.sound.AudioEngine.playSonarPing=(notes,wall)=>{replies=notes;bounce=wall;};
  loop.step(.05,14);
  $all.bPing.onclick();
  assert.equal(replies.length,2);
  assert.ok(bounce>0 && bounce<1);
  assert.ok(replies[0].pan*replies[1].pan<0);
  const wave=g.graphics.scene.children.find(v=>v.material?.uniforms?.distanceWalked);
  assert.ok(wave.visible);
  assert(wave.geometry.attributes.position.array.every(Number.isFinite));
  const echo=g.beacon.echo;
  const origin=s.crystal.core.getWorldPosition(g.basics.V());
  loop.step(.05);
  assert(rig.eyestalks[0].pupil.scale.x>.031);
  checkPose();
  const p=echo.mesh.geometry.attributes.position;
  assert(echo.mesh.visible && echo.energy>0);
  assert(g.basics.V().fromBufferAttribute(p,0).distanceTo(origin)<0.16);
  loop.step(.05,16);
  assert(echo.mesh.geometry.drawRange.count>20);
  assert(echo.mesh.geometry.drawRange.count<=p.count);
  assert(p.array.every(Number.isFinite));
  assert(echo.mesh.geometry.attributes.ink.array.every(Number.isFinite));
  assert(g.beacon.echo.mesh.visible);
  $all.comparePing.onclick();
  assert.equal(bounce,0);
  assert.equal(wave.visible,false);
  $all.comparePing.onclick();
  assert(wave.visible);
  loop.step(.05,50);
  assert(!wave.visible && !g.beacon.echo.mesh.visible);
  const event={pointerId:42,preventDefault(){}};
  pads[0].pointerdown(event);
  pads[0].pointermove({...event,clientX:12,clientY:80});
  assert.deepEqual([...g.controls.keys],['left']);
  pads[0].pointercancel(event);
  assert.equal(g.controls.keys.size,0);
  pads[0].pointerdown(event);
  loop.step(.05,8);
  checkPose();
  assert(rig.tongueSegs[0].visible);
  assert(Math.abs(rig.arms[1].shoulder.rotation.z)<1);
  loop.step(.05,20);
  pads[0].pointerup(event);
  assert.equal(s.cur,179);
  pads[1].pointerdown(event);
  loop.step(.05,35);
  pads[1].pointerup(event);
  assert.equal(s.cur,171);
  assert.equal(s.to,-1);
  assert(s.fwd.dot(toward(171,179))<-.95);
  function toward(a,b){return planet.cells[b].dir.clone().projectOnPlane(planet.cells[a].dir).normalize();}
  assert.equal(mirror,historyBefore);
  // Release before the next simulation frame: exactly one step, no autopilot.
  const keyEvent={code:{up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'}[directionTo(179)],repeat:false,preventDefault(){}};
  const keyDown=listeners.keydown.at(-1),keyUp=listeners.keyup.at(-1);
  keyDown(keyEvent);keyUp(keyEvent);
  loop.step(.05,40);
  assert.equal(s.cur,179,'short keyboard tap reaches the next cell');
  assert.equal(s.to,-1,'tap does not keep walking');
  // Restore the exact test fork so each input begins with the same camera.
  s.returnToStone(171,false);
  s.fwd.copy(toward(171,179).negate());s.camUp.copy(s.fwd);
  loop.step(.05,20);
  // Determine the screen direction corresponding to the known exit, then verify
  // touch and gamepad route one step and clear the buffered command.
  function directionTo(next){
    const n=planet.cells[s.cur].dir, target=toward(s.cur,next);
    let best=null,score=-Infinity;
    for(const d of ['up','down','left','right']){
      g.controls.keys.add(d);const v=g.steering.inputDir(n);g.controls.keys.delete(d);
      if(v && v.dot(target)>score){score=v.dot(target);best=d;}
    }
    return best;
  }
  const touchDir=directionTo(179),touchPad=pads.find(p=>p.dataset.d===touchDir);
  touchPad.pointerdown(event);touchPad.pointerup(event);
  loop.step(.05,40);
  assert.equal(s.cur,179,'short touch tap reaches the same cell');
  assert.equal(s.to,-1);
  s.returnToStone(171,false);loop.step(.05,20);
  const d=directionTo(179),idx={up:12,down:13,left:14,right:15}[d];
  controller.buttons[idx].pressed=true;g.controls.pollGamepad(.05);
  controller.buttons[idx].pressed=false;g.controls.pollGamepad(.05);
  loop.step(.05,40);
  assert.equal(s.cur,179,'short gamepad tap reaches the same cell');
  assert.equal(s.to,-1);
  // Right stick must look without moving or requiring a left-stick/button press.
  const yaw=s.chaseYaw;controller.axes[2]=0.8;controller.axes[3]=0.4;
  loop.step(.05,12);
  assert.notEqual(s.chaseYaw,yaw);assert.equal(s.cur,179);assert.equal(s.to,-1);
  controller.axes[2]=controller.axes[3]=0;
  controller.buttons[11].pressed=true;loop.step(.05);
  assert.equal(s.chaseYaw,0);assert.equal(s.chasePitch,.88);
  controller.buttons[11].pressed=false;loop.step(.05);
  // Buffer a new turn while crossing an edge. Once released the player
  // completes the pending turn but must stop rather than auto-walking.
  s.returnToStone(171,false);loop.step(.05,20);
  const keyFor={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'};
  const junction=[...planet.cells[171].open].find(k=>planet.cells[k].open.size>1);
  assert.notEqual(junction,undefined);
  const travel={...keyEvent,code:keyFor[directionTo(junction)]};
  keyDown(travel);keyUp(travel);loop.step(.05,5);
  assert.equal(s.to,junction);
  const turnTarget=[...planet.cells[junction].open].find(k=>k!==171);
  assert.notEqual(turnTarget,undefined);
  const n=planet.cells[junction].dir;
  const outward=toward(junction,turnTarget);
  let best=null,bestScore=-Infinity;
  for(const d of ['up','down','left','right']){
    g.controls.keys.add(d);const v=g.steering.inputDir(n);g.controls.keys.delete(d);
    if(v && v.dot(outward)>bestScore){best=d;bestScore=v.dot(outward);}
  }
  const early={...keyEvent,code:keyFor[best]};
  keyDown(early);keyUp(early);
  loop.step(.05,70);
  assert.equal(s.cur,turnTarget,'released turn at next junction was buffered');
  assert.equal(s.to,-1,'queued turn is consumed only once');
  console.log('Trial passed: stereo forks, reflection, A/B, slide, cancel, return, save isolation, keyboard/touch/gamepad taps, look and early junction turn');

  // Overnight integration regression: actual controls + actual steering on a tiny
  // deterministic tangent-plane corridor, independent of the visual renderer.
  // A left input made while moving forward must survive two cells without a
  // left exit, and a forward re-press must not replace it. With three blocked
  // cells, the request expires; continuing forward must not create autopilot.
  const {initSteering}=await import('../src/steering.js');
  const v=(x,y,z)=>g.basics.V(x,y,z).normalize();
  const c=[0,.08,.16,.24,.32].map(y=>({dir:v(0,y,1),open:new Set()}));
  c.push({dir:v(-.08,.16,1),open:new Set()}); // turn at third cell
  c.push({dir:v(-.08,.24,1),open:new Set()}); // turn at fourth cell
  for(let i=0;i<4;i++){c[i].open.add(i+1);c[i+1].open.add(i);}
  const walker={cur:0,to:-1,hasStaff:true,gameMode:'exploration',temple:{cell:-999},chase:false,auto:false};
  const steering={};
  const oldCamera=g.graphics.camera.matrixWorld.clone(), oldTo=s.to, oldNormal=s.nrm.clone(),oldFwd=s.fwd.clone();
  g.graphics.camera.matrixWorld.identity();
  s.to=1;s.nrm.set(0,0,1);s.fwd.set(0,1,0);
  initSteering({steering,basics:g.basics,planet:{cells:c},graphics:g.graphics,session:walker,controls:g.controls});
  function queueEarly(){
    g.controls.clearTurn();g.controls.keys.clear();walker.cur=0;walker.to=-1;
    const left={...keyEvent,code:'KeyA'},forward={...keyEvent,code:'KeyW'};
    keyDown(left);keyUp(left);keyDown(forward);
    assert.deepEqual([...g.controls.keys],['up']);
  }
  function stepTo(expected){
    walker.to=-1;steering.pickNext();
    assert.equal(walker.to,expected,'queued turn respects the corridor');
    walker.cur=expected;
  }
  c[2].open.add(5);c[5].open.add(2);
  queueEarly();stepTo(1);stepTo(2);stepTo(5);
  g.controls.keys.clear();walker.to=-1;steering.pickNext();
  assert.equal(walker.to,-1,'released movement must stop after the turn');
  c[2].open.delete(5);c[3].open.add(6);c[6].open.add(3);
  queueEarly();stepTo(1);stepTo(2);stepTo(3);stepTo(4);
  g.controls.keys.clear();g.controls.clearTurn();
  g.graphics.camera.matrixWorld.copy(oldCamera);
  s.to=oldTo;s.nrm.copy(oldNormal);s.fwd.copy(oldFwd);
  console.log('Overnight turn regression passed: forward re-press preserves turn, waits two cells, expires past limit, stops once released.');
  process.exit(0);
}
const seed=s.seed, steps=[];
g.sound.AudioEngine.seatGeode=(degree,i)=>steps.push(i);
function ascend(){
  s.returnToStone(t.approachCell,false);
  s.fwd.copy(t.faceDir);
  s.camUp.copy(s.fwd);
  loop.step(.05); // Render the new camera basis before sending camera-relative input.
  g.controls.keys.add('up');
  loop.step(.05);
  g.controls.keys.clear();
}
ascend();
assert.equal(t.state,'idle');
for(const index of [2,0,1]){
  const gd=gems.geodes[index];
  assert.notEqual(gd.cell,t.cell);
  s.returnToStone(gd.cell,false);
  loop.step(.05,2);
  const slot=s.crystal.inlays[gems.geodesCollected-1];
  assert.equal(slot.material,gems.geodeCoreMats[index]);
  assert.equal(slot.visible,false);
  loop.step(.05,14);
  assert.equal(slot.visible,true);
}
assert.equal(gems.geodesCollected,3);
assert.deepEqual(s.savedPlanet(seed).geodes,[2,0,1]);
$all.bPing.onclick();
loop.step(.05,10);
assert(g.beacon.echo.home && g.beacon.echo.mesh.visible);
ascend();
assert.equal(t.state,'ascending');
loop.step(.05,105);
assert.equal(t.landed,1);
assert.equal(g.alien.rider.userData.tongueSegs[0].visible,false);
for(const eye of g.alien.rider.userData.eyestalks)assert(Math.abs(eye.upperLid.rotation.x)<.01);
assert.equal(s.awakened,false);
s.returnToStone(t.approachCell,false);
assert.equal(t.landed,0);
steps.length=0;
ascend();
loop.step(.05,200);
assert.deepEqual(steps,[0,1,2]);
assert.equal(s.savedPlanet(seed).awakened,true);
assert.equal($all.observatory.open,true);
controller.buttons[1].pressed=true;g.controls.pollGamepad(.05);controller.buttons[1].pressed=false;g.controls.pollGamepad(.05);
loop.step(.05,80);
assert.equal(t.state,'idle');
ascend();
loop.step(.05,145);
assert.equal(steps.length,3);
controller.buttons[0].pressed=true;g.controls.pollGamepad(.05);controller.buttons[0].pressed=false;g.controls.pollGamepad(.05);
assert.notEqual(s.seed,seed);
assert.equal(s.stage,2);
assert.equal(gems.geodesCollected,0);
assert.equal(g.observatory.isUnlocked(),false);
s.newMaze(1,seed,JSON.parse(mirror).planets[code]);
assert.equal(t.landed,3);
assert.deepEqual(s.geodeOrder,[2,0,1]);
assert.equal(s.crystal.inlays[0].material,gems.geodeCoreMats[2]);
assert.equal(s.awakened,true);
console.log('Passed: fixed exit, early arrival, interruption, three placements, stay, travel, reload');
