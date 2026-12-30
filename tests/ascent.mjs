import {build} from 'esbuild';
import fs from 'node:fs';
const $all={}, listeners={};
function item(){
 const x={add(){},click(){this.onclick?.()},showModal(){this.open=true},close(){this.open=false},querySelectorAll:()=>[],querySelector:item,append(){},replaceChildren(){},children:[],setAttribute(){},blur(){},addEventListener(){},classList:{add(){},remove(){},toggle(){}},appendChild(){},prepend(){},remove(){},style:{setProperty(){}},dataset:{},getContext(){return new Proxy({createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))})}};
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
location.pathname=process.env.VAULT?'/vault/':(process.env.GROVE||process.env.FLIGHT)?'/grove/':process.env.RIPPLE?'/ripple/':'/';
const code='MP1-FB46C2A7';
location.hash='#'+code;
let mirror=process.env.FRESH ? null : JSON.stringify({version:1,revision:1,active:code,player:{staff:false,best:0,sound:true,night:false,first:code},planets:{[code]:{cell:348,goal:12,flags:5,clears:0,geodes:[]}}});globalThis.localStorage={getItem:()=>mirror,setItem:(key,value)=>{mirror=value}};
const r=await build({define:{__BENCHMARK__:'false'},entryPoints:['src/main.js'],write:false,bundle:true,platform:'node',format:'iife',plugins:[{name:'mock',setup(b){b.onLoad({filter:/src\/(graphics|main|loop)\.js$/},({path})=>{
let s=fs.readFileSync(path,'utf8').replace(/new THREE.WebGLRenderer\(.*\);/,'({domElement:document.body,shadowMap:{},info:{render:{}},setPixelRatio(){},setSize(){},render(s,c){c.updateMatrixWorld();s.updateMatrixWorld()}});').replace(/const pmrem[\s\S]*?pmrem.dispose\(\);/,'') .replace('initSaves(game).then','globalThis.g=game;globalThis.boot=initSaves(game).then').replace(/.catch\(err => game.basics.showErr.*;/,';').replaceAll("catch (err) {","catch (err) {throw err;");
return {contents:s,loader:'js'}
})}}]});
eval(r.outputFiles[0].text);
await globalThis.boot;
assert.equal($all.entry.open,true);
const originalActivation=g.sound.AudioEngine.activateFromGesture;
g.sound.AudioEngine.activateFromGesture=async()=>true;
await $all.enterMaze.onclick();
assert.equal($all.entry.open,false);
g.sound.AudioEngine.activateFromGesture=originalActivation;
const {session:s,gems,loop,planet,scoring}=globalThis.g;
const t=s.temple;
if(process.env.FLIGHT||process.env.VAULT){
  const before=mirror,fly=s.firefly;
  const step=(next)=>{
    assert(planet.cells[s.cur].open.has(next));
    const original=g.controls.takeWalkTurn;
    g.controls.press++;
    g.controls.takeWalkTurn=()=>g.steering.exitDirection(s.cur,next);
    loop.step(.05);g.controls.takeWalkTurn=original;
    assert.equal(s.to,next);
    for(let i=0;i<35&&s.to>=0;i++)loop.step(.05);
    assert.equal(s.cur,next);
    assert(!$all.err.textContent,$all.err.textContent);
  };
  loop.step(.05,25);
  if(process.env.VAULT){
    assert(s.previewIntro&&s.cur===378);
    assert($all.bVault.hidden);
    $all.bVault.onclick();assert(!s.vault.flying);
    const event={pointerId:42,preventDefault(){}};
    pads[0].pointerdown(event);
    for(let k=0;k<60&&s.cur!==181;k++)loop.step(.05);
    loop.step(.05,10);
    pads[0].pointerup(event);
    assert.equal(s.cur,181);
    assert.equal(fly.charge,4);
    assert.deepEqual({...s.vault.offer},{from:181,to:182,saved:15});
    assert(!$all.bVault.hidden);
    const route=planet.route(181,182);
    assert(route.length>1);
    loop.step(.05,10);
    $all.bVault.onclick();assert(s.vault.flying);
    assert(!s.vault.stored&&!fly.charge);
    let high=0;
    for(let i=0;i<22;i++){
      loop.step(.05);
      const pos=g.alien.rider.position;
      if(s.vault.flying){
        const clearance=pos.length()-g.landscape.groundPoint(pos.clone()).length();
        high=Math.max(high,clearance);assert(clearance>-.015);
      }
    }
    assert(high>1);
    assert(!s.vault.flying&&s.cur===182&&s.to===-1&&s.memory.has(182));
    assert.equal(s.vault.lastSaved,15);
    assert.equal(planet.route(181,182).length,route.length);
    assert.equal(gems.geodesCollected,0);
    assert.equal(mirror,before);assert(!$all.err.textContent,$all.err.textContent);
    console.log('Touch chase, vault clearance, 15-step saving, landing and save isolation passed');process.exit(0);
  }
  step(289);assert(fly.racing);
  step(297);step(298);
  assert.equal(fly.charge,4);
  assert(fly.multiplier>1);
  loop.step(.05,120);assert.equal(fly.charge,4);
  for(const c of [297,289,281,289])step(c);
  assert.equal(fly.charge,0);assert.equal(fly.multiplier,1);assert(s.vault.stored);
  s.returnToStone(281,false);s.memory.reset([281]);loop.step(.05,24);
  step(289);loop.step(.05,160);
  assert(!fly.racing);step(297);step(298);assert.equal(fly.charge,0);
  const ends=planet.cells.map((c,i)=>i).filter(i=>planet.cells[i].open.size===1&&i!==s.goal&&!gems.geodes.some(g=>g.cell===i));
  const routes=ends.map(i=>planet.route(i,s.goal)).map((path,i)=>[ends[i],...path.slice(0,path.findIndex(c=>planet.cells[c].open.size>2)+1)].reverse());
  const path=routes.find(p=>p.length>=3&&p.length<=6);
  assert(path);
  s.returnToStone(path[0],false);loop.step(.05,25);
  for(const c of path.slice(1))step(c);
  const dead=s.cur;
  $all.bPing.onclick();loop.step(.05,12);$all.bPing.onclick();
  loop.step(.05,50);$all.bPing.onclick();
  assert.equal(s.cur,dead);assert.equal(s.to,-1);assert.notEqual($all.bPing.textContent,'Return');
  assert.equal(mirror,before);
  assert(!$all.err.textContent,$all.err.textContent);
  console.log('Passed: chase, four boosted crossings, expiry, ordinary dead-end ping and isolated save');
  process.exit(0);
}
if(process.env.GROVE){
  const before=mirror, grove=s.grove;
  assert(s.previewIntro);
  assert.deepEqual(grove.cells,[281,289,297,298]);
  assert.equal(planet.cells[298].open.size,4);
  let rustles=0;
  g.sound.AudioEngine.rustle=(pan,distance)=>{assert(Number.isFinite(pan+distance));rustles++;};
  loop.step(.05,25);
  assert(grove.root.visible&&grove.focus>.9);
  const camera=g.graphics.camera;
  const onScreen=p=>{const v=p.clone().project(camera);return Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1;};
  assert(onScreen(s.pos)&&onScreen(grove.bugs[0].p));
  console.log('First view',grove.beds.filter(b=>onScreen(b.p)).length,'beds in frame');
  const lit=new Set();
  $all.bPing.onclick();
  for(let i=0;i<34;i++){
    loop.step(.05);
    for(const b of grove.beds)if(b.glow>0)lit.add(b);
  }
  console.log('Illuminated',lit.size,'of',grove.beds.length);
  assert(lit.size>grove.beds.length*.85);
  loop.step(.05,40);
  assert(grove.beds.every(b=>!b.glow));
  let flight=0,brush=0;
  for(const cell of grove.cells.slice(1)){
    assert(planet.cells[s.cur].open.has(cell));
    s.to=cell;
    for(let i=0;i<35&&s.cur!==cell;i++){
      loop.step(.05);
      flight=Math.max(flight,...grove.bugs.map(b=>b.flight));
      brush=Math.max(brush,...grove.beds.map(b=>b.bend));
      assert(grove.root.children.every(m=>m.instanceMatrix.array.every(Number.isFinite)));
    }
    assert.equal(s.cur,cell);
  }
  loop.step(.05,22);assert(grove.focus<.08);
  assert(flight>.7&&brush>.45&&rustles>0);
  assert(!$all.err.textContent,$all.err.textContent);
  s.returnToStone(s.temple.approachCell,false);
  loop.step(.05,45);
  assert(!grove.root.visible&&grove.focus<.02);
  s.checkpoint(s.cur);assert.equal(mirror,before);
  console.log('Grove passed: ping, wingbeats, brush, camera release, save isolation');
  process.exit(0);
}
if(process.env.IDLES){
  const {createIdles}=await import('../src/idles.js');
  const idle=createIdles(()=>.37), seen=[];
  for(let i=0;i<1800;i++){
    const a=idle(.1,true);
    if(a.kind&&a.age===0)seen.push(a.kind);
  }
  assert.equal(new Set(seen.slice(0,4)).size,4);
  assert(seen.every((v,i)=>v!==seen[i-1]));
  loop.step(.05,12);
  const rig=g.alien.rider.userData, tip=rig.wash.mesh;
  let time=0;
  const tick=(moving=false)=>g.alien.animateAlien(.05,time+=.05,moving,0,1,1,0,g.basics.V(1,0,0),0);
  const waitWash=()=>{
    for(let i=0;i<2400;i++){tick();if(tip.visible)return;}
    assert.fail('No eye cleaning in a full idle cycle');
  };
  waitWash();
  const contacted=new Set();
  for(let i=0;i<52;i++){
    if(tip.visible){
      assert(!rig.tongueSegs[0].visible);
      const p=tip.geometry.attributes.position;
      assert(p.array.every(Number.isFinite));
      const end=g.basics.V().fromBufferAttribute(p,p.count-1);
      for(const e of rig.eyestalks){
        const center=g.basics.V(0,.012,0);
        for(const part of [e.eyeHead,e.midPiv,e.basePiv])center.applyMatrix4(part.matrix);
        if(Math.abs(end.distanceTo(center)/e.eyeHead.scale.x-.097)<.001)contacted.add(e.side);
      }
    }
    tick();
  }
  assert.equal(contacted.size,2);
  assert(!tip.visible);
  waitWash();tick(true);assert(!tip.visible);
  waitWash();g.beacon.echo.call();tick();assert(!tip.visible);g.beacon.echo.clear();
  waitWash();s.geodeCelebrate=.6;tick();assert(!tip.visible);
  s.geodeCelebrate=-.001;waitWash();s.temple={state:'ascending',reverence:1,climb:.5};tick();assert(!tip.visible);
  console.log('Idle shuffle, both eye contacts, movement, pickup and ritual interruption passed');
  process.exit(0);
}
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
