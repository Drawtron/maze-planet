import * as T from 'three';

// Keep a short polyline of actual footsteps. Distance along the path, rather
// than elapsed time, keeps the pup behind even when the traveller stops.
export function heel(dog,start,reduced=false){
  const {root}=dog, trail=[start.clone().add(new T.Vector3(0,0,-1)),start.clone()];
  const forward=new T.Vector3(0,0,1), delta=new T.Vector3(), aim=new T.Vector3();
  const velocity=new T.Vector3(), desired=new T.Vector3(), change=new T.Vector3();
  let side=1, gait=0, run=0, idle=0;
  root.position.copy(start).add(new T.Vector3(0.24,0,-0.48));
  root.rotation.set(0,0,0);
  function follow(dt,time,pos){
    const last=trail.at(-1);
    delta.subVectors(pos,last);
    if(delta.lengthSq()>1e-12){
      idle=0;
      delta.normalize();
      if(delta.dot(forward)<0.999){
        // Pass beside the traveller when they double back.
        if(delta.dot(forward)<-0.9)side=-side;
        trail.push(pos.clone());
        if(trail.length>5)trail.shift();
      }else last.copy(pos);
      forward.copy(delta);
    }else idle+=dt;
    const pause=T.MathUtils.smoothstep(idle,0.15,0.65);
    const sniff=reduced?0:Math.max(0,Math.sin(time*2.1+0.6*Math.sin(time*1.2)))**5;
    let gap=0.44+0.15*sniff*(1-pause)-0.08*pause;
    aim.copy(pos);
    for(let i=trail.length-2;i>=0;i--){
      const length=aim.distanceTo(trail[i]);
      if(length>gap){aim.lerp(trail[i],gap/length);break;}
      gap-=length;
      aim.copy(trail[i]);
    }
    const offset=side*(0.25+0.10*sniff*(1-pause));
    aim.x+=offset*forward.z;
    aim.z-=offset*forward.x;
    // Substeps keep acceleration and braking consistent on slow frames.
    const count=Math.ceil(dt*120), h=dt/count;
    for(let i=0;i<count;i++){
      desired.subVectors(aim,root.position).multiplyScalar(14).clampLength(0,4.4);
      change.subVectors(desired,velocity).clampLength(0,26*h);
      velocity.add(change);
      root.position.addScaledVector(velocity,h);
    }
    const speed=velocity.length();
    const face=speed>0.36?velocity:delta.subVectors(pos,root.position);
    const angle=Math.atan2(face.x,face.z)-root.rotation.y;
    root.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-9*dt,9*dt);
    gait+=speed*dt*8.5;
    run+=(Math.min(1,speed/2.1)-run)*(1-Math.exp(-dt*17));
    const glance=side*sniff*(0.55+0.25*pause)+0.14*Math.sin(time*4);
    dog.pose(time,run,false,glance,gait,sniff);
  }
  return follow;
}
