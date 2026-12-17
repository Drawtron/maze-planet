import * as T from 'three';
import assert from 'node:assert/strict';
import {initAlien} from '../src/alien.js';
import {createCrystal} from '../src/crystal.js';
const noop=()=>{},ctx=new Proxy({},{get:()=>noop});
globalThis.document={createElement:()=>({getContext:()=>ctx}),body:{classList:{toggle:noop,remove:noop}}};
const v=()=>new T.Vector3();
const session={stone:{root:{}},trail:{root:{}},queue:[1],cur:0,fwd:v(),camUp:v()};
const alien={},options={alien,session,graphics:{scene:new T.Scene(),lamp:new T.Object3D()},
  textures:{pbr:{skinDiff:null,skinNorm:null},sparkMagTex:null,sparkCyanTex:null},
  gems:{group:{},geodeCoreMats:[],geodesCollected:0},controls:{syncControls:noop,setCamera:noop},
  sound:{AudioEngine:{setSeeking:noop,glow:()=>0}},basics:{R:10},beacon:{flag:{}},
  planet:{cells:[{dir:v().set(0,1,0)},{dir:v().set(1,0,0)}]}};
initAlien(options);
const crystal=createCrystal(options),rider=alien.rider;
for(const held of [false,true,true,false,true]){
  session.hasStaff=held;
  crystal.sync();
  crystal.update(0.016,1);
  assert(Math.abs(rider.getWorldScale(v()).y-0.522)<1e-8);
  assert(Math.abs(crystal.staff.getWorldScale(v()).y-(held?0.522:0.45))<1e-8);
  if(held){
    const grip=rider.userData.arms[0].wrist.localToWorld(v().set(0,-0.038,0.006));
    assert(grip.distanceTo(crystal.staff.getWorldPosition(v()))<1e-8);
  }
}
console.log('Traveller, free staff, held staff and wrist alignment passed');

// The ridge and reunion share a dog. Check both paths back to the planet.
import {createLedge} from '../src/ledge.js';
session.hasStaff=false;
crystal.sync();
session.crystal={staff:crystal.staff,collect(){session.hasStaff=true;}};
options.planet.route=()=>[1];
options.planet.farthest=()=>1;
options.scoring={startCell:0};
options.textures.pbr.rockNorm=options.textures.smokeTex=null;
options.sound.AudioEngine.dogCue=noop;
document.body.classList.add=noop;
const ledge=createLedge(options);
ledge.reset();
const dog=rider.parent.children.find(o=>o.isGroup && o!==rider && o!==crystal.staff && Math.abs(o.scale.x-0.45)<1e-8);
assert(dog);
const hint={dataset:{}};options.basics.$=()=>hint;options.controls.keys=new Set();
for(const d of "UURRUULLLLUUURRUU"){
  ledge.tap(({U:"up",R:"right",L:"left"})[d]);
  for(let i=0;i<18;i++)ledge.stepPath(0.05);
}
assert.equal(session.inPass,false);
session.approach=[];session.to=-1;session.approachCount=2;
const cues=[];
options.sound.AudioEngine.brace=()=>cues.push('staff');
options.sound.AudioEngine.dogCue=kind=>cues.push(kind);
options.graphics.camera={aspect:0.48};
options.graphics.renderer={render:noop};
dog.position.set(0.25,0,-1.1);
for(let i=1;i<=193 && !session.hasStaff;i++){
  const t=i*0.05;
  ledge.update(0.05,false);
  if(t>=1.8 && t<9.55){
    const grip=rider.userData.arms[0].wrist.localToWorld(v().set(0,-0.038,0.006));
    const slide=1-T.MathUtils.smoothstep(t,3.45,3.94);
    const shaft=crystal.staff.localToWorld(v().set(0.01*slide/0.45,0.24*slide,0));
    assert(grip.distanceTo(shaft)<1e-6,'lost grip at '+t);
    if(t<3.45){
      const foot=crystal.staff.localToWorld(v().set(0,-0.73,0));
      assert(foot.distanceTo(v().set(-0.17,0.008,-0.14))<1e-6);
    }
  }
  if(i===48)assert(rider.position.y< -0.5 && rider.position.z>0.3);
  if(i===80)assert(rider.position.z< -0.35 && rider.userData.shadowDecal.visible);
  if(i===136)assert(dog.visible && dog.position.y< -4);
}
assert(session.hasStaff);
assert.deepEqual(cues,['tag','staff','staff','staff','tag','staff','far','staff']);
assert.equal(dog.parent,options.graphics.scene);
assert(Math.abs(dog.scale.x-0.45)<1e-8);
session.hasStaff=false;
crystal.sync();
ledge.reset();
assert(Math.abs(dog.scale.x-0.45)<1e-8);
session.hasStaff=true;
ledge.reset();
assert(Math.abs(dog.scale.x-0.45)<1e-8);
console.log('Intro dog, rescue, replay and reunion scales passed');
