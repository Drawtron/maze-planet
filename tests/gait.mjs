import * as T from 'three';
import assert from 'node:assert/strict';
import {initAlien} from '../src/alien.js';
const noop=()=>{},ctx=new Proxy({},{get:()=>noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const v=()=>new T.Vector3();
const alien={},session={hasStaff:true,nrm:v().set(0,1,0),fwd:v().set(0,0,1),pos:v(),trail:{}};
const events=[],steps=[];
const opts={alien,session,graphics:{scene:new T.Scene()},textures:{pbr:{skinDiff:null,skinNorm:null}},
  landscape:{groundPoint:p=>p},tracks:{stampFootprint(p,n,d,side){steps.push({p:p.clone(),side});}},
  sound:{AudioEngine:{playFootstep:(kind,accent)=>events.push({kind,accent})}},dust:{pickupAge:1},
  planet:{poolDir:v().set(1,0,0),volcDir:v().set(0,0,-1),PB:.25,VB:.22,pathDist:()=>0,heightAt:()=>0}};
initAlien(opts);
const {rider}=alien;
const feet=rider.userData.legs.map(l=>l.ankle);
for(const fps of [20,30,60,120]){
  for(const speed of [2.3,2.65,3.604]){
    alien.resetGait();steps.length=events.length=0;
    const dt=1/fps;
    let last=-1,anchor=v(),maxSlip=0,off=0,rise=0,settle=0;
    for(let i=0;i<fps*4;i++){
      const time=i*dt,moving=time<3;
      session.pos.z=Math.min(time,3)*speed;
      rider.position.copy(session.pos);
      const before=steps.length;
      alien.animateAlien(dt,time,moving,0,speed/2.65,1,0,v(),0);
      assert.equal(steps.length,events.length);
      const {p,side}=steps.at(-1);
      const ankle=feet[side>0?1:0].getWorldPosition(v());
      if(steps.length!==before){
        assert.notEqual(side,steps.at(-2)?.side);
        assert.equal(events.at(-1).accent,side===1);
        anchor.copy(ankle);last=i;
        off=Math.max(off,Math.abs(ankle.z-p.z),Math.abs(ankle.x-side*.042),Math.abs(ankle.y-.022));
      }
      if(moving && session.pos.z-p.z<.108)maxSlip=Math.max(maxSlip,ankle.distanceTo(anchor));
      rise=Math.max(rise,rider.userData.pelvisGroup.position.y);
      if(time>3.5)for(const f of feet)settle=Math.max(settle,Math.abs(f.getWorldPosition(v()).y-.022));
    }
    console.log(fps,speed,steps.length,...[maxSlip,off,rise,settle].map(n=>n.toFixed(4)));
    assert(maxSlip<.001 && off<.001);
    assert(rise>.56 && settle<.001);
  }
}

// Sweep a curved trail, with a splash on the bend, then teleport to the stone.
alien.resetGait();
steps.length=events.length=0;
opts.landscape.groundPoint=p=>p.setLength(12.5);
opts.planet.heightAt=()=>12.5;
const right=v().set(1,0,0),axis=new T.Matrix4(),foot=v();
let error=0;
for(let i=0;i<240;i++){
  const t=i/60,a=t*2.65/12.5;
  session.nrm.set(0,Math.cos(a),Math.sin(a));
  session.fwd.set(0,-Math.sin(a),Math.cos(a));
  session.pos.copy(session.nrm).multiplyScalar(12.5);
  rider.quaternion.setFromRotationMatrix(axis.makeBasis(right,session.nrm,session.fwd));
  rider.position.copy(session.pos);
  const next=alien.stance(),count=events.length;
  session.trail.wet=i>=63 && i<=69;
  session.trail.landing=i===63?session.pos.clone().addScaledVector(right,next*.042).addScaledVector(session.fwd,.135):null;
  alien.animateAlien(1/60,t,true,0,1,1,12.5,right,0);
  if(session.trail.wet)assert.equal(count,events.length);
  if(i===63){
    feet[next>0?1:0].getWorldPosition(foot);
    assert(foot.distanceTo(session.trail.landing.clone().addScaledVector(session.nrm,.022).addScaledVector(session.fwd,-.027))<.001);
  }
  if(count!==events.length){
    const {side,p}=steps.at(-1);
    const contact=p.clone().addScaledVector(right,.042*side).setLength(12.5).addScaledVector(session.nrm,.022);
    error=Math.max(error,feet[side>0?1:0].getWorldPosition(foot).distanceTo(contact));
  }
}
assert(error<.001);
alien.resetGait();
session.pos.set(0,12.5,0);session.nrm.set(0,1,0);session.fwd.set(0,0,1);
rider.position.copy(session.pos);rider.quaternion.identity();
alien.animateAlien(1/60,5,false,0,1,1,12.5,right,0);
for(const f of feet)assert(Math.abs(f.getWorldPosition(foot).length()-12.522)<.001);
console.log('Curvature, splash, dry-step suppression and reset passed');
