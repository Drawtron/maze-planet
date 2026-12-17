import {rescuePose,rescueCamera,rescueCues,duration} from './rescue.js';
import {heel} from './heel.js';
import {firstWalk,buildPass} from './first-path.js';
import * as T from 'three';
import {travellerScale} from './traveller.js';
import {pup} from './pup.js';
import {wallOcclusion} from './acoustics.js';

const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
function ridge(textures){
  const scene=new T.Scene();
  scene.background=new T.Color(0xc3c9d5);
  scene.fog=new T.FogExp2(0xc3c9d5,0.062);
  const light=new T.DirectionalLight(0xffefca,2.3);
  light.position.set(5,8,-2);
  scene.add(light,new T.HemisphereLight(0xf1f6ff,0x776672,1.55));
  const rock=new T.MeshStandardMaterial({color:0x61647a,flatShading:true,roughness:1});
  const stone=new T.IcosahedronGeometry(1,1);
  const v=stone.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i),f=0.94+0.1*Math.sin(23*x+16*y+3*z);
    v.setXYZ(i,x*f+y*0.12,y*f,z*f);
  }
  stone.computeVertexNormals();
  function outcrop(x,y,z,w,h,d){
    const m=new T.Mesh(stone,rock);
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.y=x*4.8;
    scene.add(m);
  }
  const ground=new T.Mesh(new T.BoxGeometry(2.65,11,11,18,9,48),new T.MeshStandardMaterial({color:0x918479,normalMap:textures.pbr.rockNorm,normalScale:new T.Vector2(0.62,0.62),roughness:1}));
  const cliff=ground.geometry.attributes.position;
  for(let i=0;i<cliff.count;i++){
    const x=cliff.getX(i),y=cliff.getY(i),z=cliff.getZ(i);
    const noise=Math.sin(11*x+7*z)*Math.cos(4*z-3*y);
    cliff.setXYZ(i,x*(1+0.12*Math.sin(z*2.7)+0.073*noise),
      y+(0.01+0.065*smooth(Math.abs(x),0.67,1.25))*noise,
      z+0.08*Math.sin(x*5.8)+0.09*noise);
  }
  ground.geometry.computeVertexNormals();
  ground.position.set(0,-5.5,-5.5);scene.add(ground);
  for(let i=0;i<32;i++){
    const s=i%2?1:-1;
    outcrop(s*(1.37+0.14*Math.sin(i)),-1.48,-0.38-i*0.31,0.56,1.69+0.3*Math.sin(i*4),0.64);
    outcrop(s*(5+i%7),-5,2+i*0.8,1.55,4+4*Math.sin(i*1.37),1.7);
    const size=0.045+0.086*Math.abs(Math.sin(i*113));
    outcrop(s*(0.94+0.25*Math.cos(i*7)),0,-0.66-i*0.27,size,size*0.5,size*1.26);
  }
  for(let i=0;i<11;i++)outcrop((i-5)*0.26,-4.42,-0.19,0.45,4.15+0.18*Math.sin(i),0.38);
  for(let i=0;i<18;i++)outcrop(Math.sin(i*61)*13,-6,7+i*0.8,1.3+Math.cos(i*2),6+4*Math.sin(i*43),2.8);
  const cloud=new T.SpriteMaterial({map:textures.smokeTex,color:0xffffff,transparent:true,opacity:0.7,depthWrite:false});
  const banks=[];
  for(let i=0;i<42;i++){
    const s=new T.Sprite(cloud);s.scale.setScalar(9+i%5);
    s.position.set((i%7-3)*3,-3.2+0.63*Math.sin(i),2.7+Math.floor(i/7)*3.2);
    scene.add(s);banks.push(s);
  }
  return {scene,banks,spark:buildPass(scene,textures)};
}

export function createLedge({session,graphics,alien,planet,basics,sound,scoring,textures,controls}){
  const dog=pup(), rider=alien.rider, camera=new T.PerspectiveCamera(42,1,0.05,70);
  const staff=session.crystal.staff, audio=sound.AudioEngine;
  const stageRescue=rescuePose(rider,staff,dog);
  const hand=new T.Vector3(), normal=new T.Vector3(), axis=new T.Vector3();
  const basis=new T.Matrix4(), perch=new T.Vector3();
  const occlude=wallOcclusion(planet,basics);
  let set, approach=0, age=0, clock=0, near=false, called=false, resting, chirped=false;
  let walk, frame, follow;
  const leapStart=new T.Vector3();
  let leapYaw=0;
  function startPath(){
    walk=firstWalk();
    frame=null;
    session.inPass=true;
    document.body.classList.add('inPass');
    follow=heel(dog,walk.pos,basics.reduce);
  }
  function stepPath(dt){
    if(!session.inPass)return false;
    frame=walk.step(dt,controls.keys,controls.controllerDirection);
    const hint=basics.$('hint');
    hint.dataset.cell=String(frame.cell);
    const arrow={up:'↑',down:'↓',left:'←',right:'→'}[frame.turn];
    const message=frame.done?'Hold ↑ to approach the staff':
      frame.idle>2.6?'Follow the glow   '+arrow:
      frame.progress<0.1?'Use the arrows to follow the glow':
      frame.progress<0.45?'Find the way through the rocks':
      frame.progress<0.8?'Follow the faint glow':'The cliff is just ahead';
    if(hint.textContent!==message)hint.textContent=message;
    if(frame.done){
      session.inPass=false;
      document.body.classList.remove('inPass');
      set.spark.visible=false;
    }
    return frame.moving;
  }
  function showPass(dt,moving){
    const {pos,yaw,next,progress,idle}=frame;
    rider.position.copy(pos);
    rider.rotation.set(0,yaw,0);
    follow(dt,clock,pos);
    session.staffNear=progress*0.55;
    session.staffLookX=0;
    audio.call(session.staffNear,(pos.x-next.x)*0.36,clock);
    const glow=set.spark;
    glow.visible=true;
    glow.position.copy(next);glow.position.y=0.34;
    glow.scale.setScalar((idle>2.6?1.3:0.72)*(basics.reduce?1:1+0.14*Math.sin(clock*4)));
    glow.material.opacity=idle>2.6?1:0.58;
    camera.aspect=graphics.camera.aspect;
    const lift=Math.min(1.44,Math.max(1,0.77/camera.aspect));
    camera.position.set(pos.x,6.3*lift,pos.z-3.1*lift);
    camera.lookAt(pos.x,0,pos.z+0.6);
    camera.updateProjectionMatrix();
    set.scene.fog.density=0.064;
    graphics.renderer.render(set.scene,camera);
  }
  function returnToPlanet(){
    rider.userData.shadowDecal.visible=true;
    session.inPass=false;
    document.body.classList.remove('inPass');
    graphics.scene.add(rider,dog.root);
    dog.root.scale.setScalar(travellerScale);
    dog.root.visible=false;
  }
  function reset(){
    session.reveal=0;
    rider.userData.shadowDecal.visible=true;
    age=approach=clock=0;near=called=chirped=false;
    document.body.classList.remove('rescue');
    const route=planet.route(scoring.startCell,planet.farthest(scoring.startCell));
    resting=route[Math.min(11,route.length-1)];
    perch.crossVectors(planet.cells[resting].dir,planet.cells[route[route.indexOf(resting)-1]??scoring.startCell].dir).normalize();
    if(session.hasStaff){
      returnToPlanet();
      return;
    }
    set??=ridge(textures);
    set.scene.add(rider,dog.root,staff);
    startPath();
    dog.root.scale.setScalar(travellerScale);
    staff.position.set(-0.41,0.74*travellerScale,-0.19);staff.rotation.set(0,0,0.06);
    dog.root.visible=true;
  }
  function update(dt,moving){
    clock+=dt;
    if(session.hasStaff){
      const d=planet.cells[resting].dir;
      const dist=d.angleTo(session.nrm)*basics.R;
      const visible=session.gameMode==='exploration' && session.sunlit && dist<6;
      dog.root.visible=visible;
      if(!visible){near=false;called=false;return;}
      if(!called && dist<4.3){
        const occ=occlude(session.nrm,d);
        hand.crossVectors(session.nrm,session.fwd).normalize();
        const pan=T.MathUtils.clamp(hand.dot(axis.copy(d).sub(session.nrm).normalize()),-0.85,0.85);
        audio.dogCue('tag',pan,occ);
        called=true;
      }
      if(!near && dist<1.95){
        const occ=occlude(session.nrm,d);
        hand.crossVectors(session.nrm,session.fwd).normalize();
        const pan=T.MathUtils.clamp(hand.dot(axis.copy(d).sub(session.nrm).normalize()),-0.85,0.85);
        audio.dogCue('near',pan,occ);
        near=true;
        if(!session.pupFound){
          session.pupFound=true;
          scoring.showToast('Pup found! · Reunion recorded', 2000);
          session.checkpoint();
        }
      }
      normal.copy(d).multiplyScalar(planet.heightAt(d,0)+0.04*travellerScale).addScaledVector(perch,0.33);
      axis.copy(session.pos).sub(normal).projectOnPlane(d);
      if(axis.lengthSq()>0.02){
        axis.normalize();hand.crossVectors(d,axis).normalize();
        dog.root.quaternion.setFromRotationMatrix(basis.makeBasis(hand,d,axis));
      }
      dog.root.position.copy(normal);
      dog.pose(clock,near?0.28:0,false,Math.sin(clock)*0.27);
      return;
    }
    if(session.inPass){showPass(dt,moving);return;}
    // Anchor the cliff walk to completed edges, including a partial final step.
    const left=session.approach.length+(session.to<0?0:1-session.t);
    approach=1-left/session.approachCount;
    session.staffNear=0.55+0.45*approach;
    session.staffLookX=-0.41/Math.hypot(0.41,6.61-6.25*approach);
    if(left>0) audio.call(session.staffNear,-session.staffLookX,clock);
    if(approach>0.32 && !chirped){audio.dogCue('tag',-0.3);chirped=true;}
    if(!session.approach.length && session.to<0){
      approach=1;
      if(!age){
        document.body.classList.add('rescue');
        leapStart.copy(dog.root.position);
        leapYaw=T.MathUtils.euclideanModulo(dog.root.rotation.y+Math.PI,2*Math.PI)-Math.PI;
      }
      session.discovering=true;
      const prev=age;age+=dt;
      session.discoverAge=age;
      rescueCues(prev,age,audio);
      if(age>=duration){
        returnToPlanet();
        document.body.classList.remove('rescue');
        session.crystal.collect();
        controls.snapCamera=true;
        return;
      }
    }
    const t=age, z=-9.7+9.15*approach;
    if(t>0)stageRescue(t,clock,leapStart,leapYaw,basics.reduce);
    else {
      rider.position.set(0,0,z);
      rider.rotation.set(0,0,0);
      follow(dt,clock,rider.position);
    }
    const {scene,banks}=set;
    banks[0].material.opacity=0.7-0.61*(smooth(t,5.05,5.85)-smooth(t,6.6,7.4));
    if(!basics.reduce)banks.forEach((b,i)=>b.position.x=(i%7-3)*3+Math.sin(clock*0.28+i)*0.7);
    const orbit=basics.reduce?0.85:smooth(approach,0.42,1);
    camera.aspect=graphics.camera.aspect;
    const narrow=Math.min(1,Math.max(0,(1-camera.aspect)*1.9));
    camera.position.set(-0.68-orbit*(3.52+narrow*2.4),2.33+0.44*orbit,z-3.86+orbit*2.57);
    const blend=1-smooth(approach,0,0.42);
    const lift=Math.min(1.44,Math.max(1,0.77/camera.aspect));
    camera.position.lerp(hand.set(0,6.3*lift,z-3.1*lift),blend);
    camera.lookAt(0,0.84*(1-blend),z+1.35-orbit*0.75-0.75*blend);
    camera.updateProjectionMatrix();
    scene.fog.density=0.105-0.041*blend-0.043*approach;
    if(t>0)rescueCamera(camera,scene,t,narrow,basics.reduce,dog);
    graphics.renderer.render(scene,camera);
  }
  return {reset,update,stepPath,tap:d=>walk?.tap(d)};
}
