import * as T from 'three';

const clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep;
const step=0.80, stance=0.216, reach=stance/2;
const V=()=>new T.Vector3();
export const landingLead=reach+0.027;

// The character covers more than three leg lengths per musical step.
// Use a running gait with a brief support phase, then both feet airborne.
export function createGait(rider,session,landscape,sound,tracks,planet){
  const {legs,pelvisGroup:hips,torsoGroup:chest}=rider.userData;
  const feet=legs.map((leg,i)=>({leg,side:i?1:-1,anchor:V(),rest:V(),orientation:new T.Quaternion()}));
  const last=V(),target=V(),offset=V(),ground=V(),centre=V(),local=V(),right=V(),dir=V();
  const q=new T.Quaternion(),ankleQ=new T.Quaternion(),inverse=new T.Matrix4();
  let settle=1,stopHeight=0;
  let ready=false,running=false,travel=0,side=-1,weight=0,lean=0,roll=0;
  function reset(){
    settle=1;
    ready=running=false;
    travel=weight=lean=roll=0;
    side=-1;
    hips.position.x=chest.rotation.z=0;
    for(const {leg} of feet){
      leg.hip.rotation.set(0,0,0,'XYZ');
      leg.knee.rotation.set(0,0,0);
      leg.ankle.rotation.set(0,0,0);
    }
  }
  function surface(){
    if(session.trail.bank)return 'mud';
    if(session.nrm.angleTo(planet.poolDir)<planet.PB*1.15)return 'ice';
    return session.nrm.angleTo(planet.volcDir)<planet.VB*1.05?'basalt':'dust';
  }
  function plant(water){
    side=-side;
    const foot=feet[side>0?1:0];
    foot.orientation.copy(rider.quaternion);
    // Store the actual contact, including the lead of the landing leg.
    centre.copy(session.pos).addScaledVector(dir,reach-travel);
    foot.anchor.copy(centre).addScaledVector(right,side*0.042);
    if(water){
      foot.anchor.copy(water).addScaledVector(dir,-0.027);
    }else{
      landscape.groundPoint(foot.anchor);
      if(!session.trail.wet){
        const kind=surface();
        sound.AudioEngine.playFootstep(kind,side>0);
        tracks.stampFootprint(centre,session.nrm,dir,side,kind);
      }
    }
  }
  function solve(foot,pos,orientation,pitch){
    const {hip,knee,ankle}=foot.leg;
    // Work in the moving pelvis frame. The knee hinges forward while the ankle
    // cancels the rotation of the entire chain to keep the sole level.
    local.copy(pos).applyMatrix4(inverse).sub(hip.position);
    const length=clamp(local.length(),0.035,0.49);
    const bend=Math.acos(length/0.49);
    hip.rotation.set(-Math.atan2(local.z,Math.hypot(local.x,local.y))-bend,0,
      Math.atan2(local.x,-local.y),'ZXY');
    knee.rotation.x=2*bend;
    knee.getWorldQuaternion(q);
    ankle.quaternion.copy(q).invert().multiply(orientation);
    ankle.rotateX(pitch);
  }
  function update(dt,moving,turn,slope,bounce,time){
    const delta=ready?last.distanceTo(session.pos):0;
    if(delta>0.36)reset();
    last.copy(session.pos);
    dir.copy(session.fwd);
    right.crossVectors(session.nrm,dir).normalize();
    const splash=session.trail.landing;
    if(moving){
      if(!running || splash){
        travel=0;
        plant(splash);
      }else{
        travel+=delta;
        if(travel>=step){
          travel-=step;
          plant(null);
        }
      }
    }
    if(running && !moving){
      stopHeight=hips.position.y;
      settle=0;
      for(const f of feet)f.leg.ankle.getWorldPosition(f.rest);
    }
    settle=Math.min(1,settle+dt/0.16);
    const rest=smooth(settle,0,1);
    ready=true;
    running=moving;
    const phase=travel/step;
    const gain=1-Math.exp(-dt*14);
    const support=moving?1-smooth(travel,0.07,0.35):0;
    const air=moving?Math.sin(Math.PI*smooth(travel,stance,step)):0;
    const load=moving?Math.sin(Math.PI*clamp(travel/stance,0,1)):0;
    weight+=(side*support-weight)*gain;
    lean+=((moving?0.15+slope:0)-lean)*gain;
    roll+=((moving?turn:0)-roll)*gain;
    hips.position.x=0.044*weight;
    hips.position.y=0.483-0.034*load+0.138*air*bounce;
    if(!moving)hips.position.y=T.MathUtils.lerp(stopHeight,0.531+0.008*Math.sin(time*2.2),rest);
    hips.rotation.z=-0.077*weight;
    hips.rotation.y=moving?-side*0.083*Math.cos(Math.PI*phase):0;
    chest.rotation.x=lean+0.018*Math.sin(time*2.2);
    chest.rotation.y=-hips.rotation.y*1.33;
    chest.rotation.z=0.058*weight-0.14*roll;
    ground.copy(session.pos);
    landscape.groundPoint(ground);
    const baseHeight=offset.subVectors(ground,session.pos).dot(session.nrm);
    const supportHeight=offset.subVectors(feet[side>0?1:0].anchor,session.pos).dot(session.nrm);
    const plantBlend=moving?1-smooth(travel,stance,stance+0.15):0;
    hips.position.y+=T.MathUtils.lerp(baseHeight,supportHeight,plantBlend)/rider.scale.y;
    hips.updateWorldMatrix(true,false);
    inverse.copy(hips.matrixWorld).invert();
    for(const foot of feet){
      const age=travel+(foot.side===side?0:step);
      const swing=clamp((age-stance)/(2*step-stance),0,1);
      const lift=Math.sin(Math.PI*swing);
      const stride=moving?reach*(2*smooth(swing,0.17,0.94)-1):0;
      const raised=moving?0.112*lift+0.075*air:0;
      target.copy(ground).addScaledVector(right,foot.side*0.042).addScaledVector(dir,stride);
      ankleQ.copy(rider.quaternion);
      if(moving && age<stance+0.15){
        const lock=1-smooth(age,stance,stance+0.15);
        target.lerp(foot.anchor,lock);
        ankleQ.slerp(foot.orientation,lock);
      }
      target.addScaledVector(session.nrm,0.022+raised);
      if(!moving){
        landscape.groundPoint(target.copy(session.pos).addScaledVector(right,foot.side*0.042));
        target.addScaledVector(session.nrm,0.022).lerp(foot.rest,1-rest);
      }
      solve(foot,target,ankleQ,moving?lift*(0.74-1.11*swing):0);
    }
  }
  return {update,reset,nextSide:()=>-side};
}
