import * as T from 'three';

// Follow a decision already made by the player. Never choose an exit at a fork.
export function flightPath(cells,from,next,temple){
  const path=[from,next];
  while(path.length<6){
    const here=cells[path.at(-1)];
    if(here.open.size!==2)break;
    const onward=[...here.open].find(c=>!path.includes(c));
    if(onward===undefined||onward===temple)break;
    path.push(onward);
  }
  return path;
}

export function createFirefly({basics,planet,session,graphics,landscape,beacon,sound,textures}){
  const {V,R}=basics,group=new T.Group();
  const core=new T.Mesh(new T.SphereGeometry(.062,10,7),new T.MeshBasicMaterial({color:0xfff6d9}));
  const wings=[-1,1].map(side=>{
    const wing=new T.Mesh(new T.SphereGeometry(1,8,5),new T.MeshBasicMaterial({color:0xff7cb9}));
    wing.scale.set(.079,.015,.037);wing.position.x=.079*side;
    group.add(wing);return wing;
  });
  const halo=new T.Sprite(new T.SpriteMaterial({map:textures.dustTex,color:0xff509c,
    opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));
  halo.scale.setScalar(.51);group.add(core,halo);
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffbada}),12);
  sparks.frustumCulled=false;
  group.visible=sparks.visible=false;graphics.scene.add(group,sparks);
  const obj=new T.Object3D(),point=V(),normal=V(),axis=V(),right=V();
  const button=basics.$('bPing'),label=basics.$('flightHint');
  let race=null,charge=0,fork=-1,armed=0,guard=0,hintTime=0,first=true,won=false;
  let tip=false,missed=-1;
  function hint(text,seconds){
    label.textContent=text;label.hidden=false;hintTime=seconds;
  }
  function disarm(){
    if(armed){button.textContent='Ping';label.hidden=true;hintTime=0;}
    armed=guard=0;
  }
  function reset(){
    disarm();race=null;charge=0;fork=missed=-1;hintTime=0;
    label.hidden=true;group.visible=sparks.visible=false;
  }
  const enabled=()=>session.hasStaff&&!session.auto&&session.gameMode==='exploration'&&!session.temple.active;
  function depart(from,next){
    if(!enabled())return;
    disarm();
    if(planet.cells[from].open.size>=3)fork=from;
    if(race){
      if(race.path[race.index+1]===next)return;
      race=null;
    }
    // A missed firefly cannot be caught again halfway down the same stretch.
    if(missed>=0 || charge || session.memory.has(next))return;
    const path=flightPath(planet.cells,from,next,session.temple.cell);
    if(path.length<3)return;
    const distances=[0];
    for(let i=1;i<path.length;i++){
      const len=planet.cells[path[i]].dir.angleTo(planet.cells[path[i-1]].dir)*R;
      distances.push(distances[i-1]+len);
    }
    const total=distances.at(-1),speed=2.65*(1+.12*session.geodeOrder.length);
    race={path,distances,total,index:0,age:0,run:total/(speed*1.23),
      limit:total/speed+(first?2.15:1.35)+(basics.isMobile ? .55 : 0)+(basics.reduce?2:0)};
    if(first)hint('Catch the pink firefly for a burst of speed',Math.min(race.limit,3));
    first=false;
  }
  function arrive(cell){
    if(!enabled())return;
    if(charge)charge--;
    if(cell===missed||planet.cells[cell].open.size!==2)missed=-1;
    if(planet.cells[cell].open.size>=3)fork=cell;
    if(race){
      if(race.path[++race.index]!==cell)race=null;
      else if(race.index===race.path.length-1){
        race=null;charge=4;
        sound.AudioEngine.playLocalResonance(.55);
        if(!won)hint('Tailwind for the next four passages',2.1);
        else label.hidden=true;
        won=true;
      }
    }
    if(canReturn()&&!tip){
      hint('Dead end · Ping twice to return to the fork',3.6);tip=true;
    }
  }
  function canReturn(){
    return enabled()&&session.to<0&&fork>=0&&session.cur!==fork&&planet.cells[session.cur].open.size===1;
  }
  function arm(){
    if(!canReturn())return;
    armed=4;guard=.38;button.textContent='Return';
    hint('Ping again to return to the last fork',4);
  }
  function recall(){
    if(!armed||!canReturn())return false;
    if(guard>0||session.geodeCelebrate>.18)return true;
    const target=fork,keep=charge;
    const back=planet.route(target,session.cur)[0];
    session.returnToStone(target);
    charge=keep;
    // Face away from the explored cul-de-sac. Never commit to a new exit.
    const n=planet.cells[target].dir;
    session.fwd.copy(planet.cells[back].dir).projectOnPlane(n).normalize().negate();
    session.camUp.copy(session.fwd);
    if(!basics.reduce)beacon.burstBeaconSparks(n.clone().multiplyScalar(planet.heightAt(n,0)),n);
    sound.AudioEngine.playFrontResponse();
    hint('Back at the fork',1.25);
    return true;
  }
  function sample(d){
    const {path,distances}=race;
    let i=1;
    while(i<path.length-1&&d>distances[i])i++;
    const t=(d-distances[i-1])/(distances[i]-distances[i-1]);
    normal.lerpVectors(planet.cells[path[i-1]].dir,planet.cells[path[i]].dir,t).normalize();
    return landscape.groundPoint(point.copy(normal)).addScaledVector(normal,.36);
  }
  function dot(i,p,r){
    obj.position.copy(p);obj.scale.setScalar(r);obj.updateMatrix();sparks.setMatrixAt(i,obj.matrix);
  }
  function update(dt,time){
    group.visible=sparks.visible=false;
    if(!enabled()){reset();return;}
    if(hintTime>0&&(hintTime-=dt)<=0)label.hidden=true;
    if(armed){
      guard-=dt;
      if(!canReturn()||armed<=dt)disarm();else armed-=dt;
    }
    if(race&&(race.age+=dt)>race.limit){
      missed=race.path.at(-1);race=null;label.hidden=true;
    }
    if(!race&&!charge)return;
    const t=basics.reduce?0:time;
    sparks.visible=true;
    if(race){
      const d=Math.min(race.total,.38+race.total*race.age/race.run);
      const fade=Math.min(1,(race.limit-race.age)*2.5);
      group.position.copy(sample(d)).addScaledVector(normal,.08*Math.sin(t*5));
      group.visible=true;group.quaternion.copy(graphics.camera.quaternion);
      group.scale.setScalar(.4+.6*fade);
      wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.48+.67*Math.sin(t*31)));
      halo.material.opacity=.55+.24*Math.sin(t*8);
      sparks.count=12;
      for(let i=0;i<12;i++){
        if(d<race.total)sample(Math.max(0,d-.094*(i+1)));
        else{
          const a=i*Math.PI/6+t*1.8;
          point.set(Math.cos(a),Math.sin(a),0).multiplyScalar(.19*fade).applyQuaternion(group.quaternion).add(group.position);
        }
        dot(i,point,fade*(.022-i*.0012));
      }
    }else{
      // Each remaining step has one ember on the staff.
      session.crystal.core.getWorldPosition(axis);
      right.crossVectors(session.nrm,session.fwd).normalize();
      sparks.count=charge;
      for(let i=0;i<charge;i++){
        const a=t*3+i*Math.PI*.5;
        point.copy(axis).addScaledVector(right,.17*Math.sin(a)).addScaledVector(session.fwd,.17*Math.cos(a))
          .addScaledVector(session.nrm,-.085*i);
        dot(i,point,.039);
      }
    }
    sparks.instanceMatrix.needsUpdate=true;
  }
  return {depart,arrive,reset,update,recall,arm,get multiplier(){return charge&&enabled()?1.27:1;},
    get charge(){return charge;},get racing(){return !!race;},get armed(){return armed>0;}};
}
