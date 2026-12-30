import * as T from 'three';

// Price each landing against a complete remaining solve. At most three geodes,
// so we can check every pickup order without changing the maze or its hints.
export function vaultOffer(planet,from,goal,remaining){
  const cells=planet.cells;
  const options=[...cells[from].nb].filter(c=>!cells[from].open.has(c)&&
    c!==goal&&!remaining.includes(c)&&!planet.blocked.has(c));
  if(!options.length)return null;
  const dist=new Map([...remaining,goal].map(c=>[c,planet.bfs(c).dist]));
  const cost=(c,rest)=>rest.length ? Math.min(...rest.map(g=>dist.get(g)[c]+
    cost(g,rest.filter(x=>x!==g)))) : dist.get(goal)[c];
  const before=cost(from,remaining);
  let best=null;
  for(const to of options){
    const saved=before-cost(to,remaining)-1;
    if(saved>=4&&saved>(best?.saved??0))best={from,to,saved};
  }
  return best;
}

// A single stored firefly. Preview and flight share the same terrain-clearing arc.
export function createVault({session,planet,graphics,gems,basics,controls,alien,landscape,sound,beacon}){
  const button=basics.$('bVault'),n=basics.V(),p=basics.V(),dummy=new T.Object3D();
  const dots=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0xff94cf}),24);
  dots.visible=false;dots.frustumCulled=false;graphics.scene.add(dots);
  let key='',offer=null,flight=null,stored=false,peak=0,ra=0,rb=0,lastSaved=0;
  function hide(){button.hidden=true;dots.visible=false;}
  function reset(){
    hide();key='';offer=flight=null;stored=false;lastSaved=0;
    alien.rider.userData.shadowDecal.visible=true;
  }
  function ready(approach=false){
    return stored&&!flight&&session.gameMode==='exploration'&&session.hasStaff&&
      !session.auto&&!session.temple.active&&(approach||session.to<0)&&session.geodeCelebrate<=0;
  }
  function arc(u){
    n.lerpVectors(planet.cells[offer.from].dir,planet.cells[offer.to].dir,u).normalize();
    return p.copy(n).multiplyScalar(ra+(rb-ra)*u+peak*4*u*(1-u));
  }
  function plan(approach=false){
    if(!ready(approach))return null;
    const from=session.to>=0?session.to:session.cur;
    const id=from+':'+gems.geodesCollected;
    if(key===id)return offer;
    key=id;
    offer=vaultOffer(planet,from,session.goal,gems.geodes.filter(g=>!g.collected).map(g=>g.cell));
    if(!offer)return null;
    const radius=i=>planet.heightAt(planet.cells[i].dir,0);
    ra=radius(offer.from);rb=radius(offer.to);peak=1.42;
    for(let i=1;i<40;i++){
      const u=i/40;
      arc(u);
      const floor=landscape.groundPoint(p.copy(n)).length();
      peak=Math.max(peak,(floor-ra-(rb-ra)*u)/(4*u*(1-u))+.45);
    }
    if(peak>3.2)return offer=null;
    button.textContent='Vault · save '+offer.saved+' steps';
    return offer;
  }
  function launch(){
    if(!plan())return;
    stored=false;session.firefly.spend();hide();controls.resetSteering();
    flight={...offer,age:0,u:0};alien.resetGait();
    beacon.resetPing();sound.AudioEngine.playLocalResonance(.86);
  }
  function advance(dt){
    if(!flight)return;
    const f=flight;
    f.age+=dt;f.u=Math.min(1,f.age/(basics.reduce ? .55 : .88));
    if(f.u<1)return;
    session.cur=f.to;session.t=0;session.to=-1;session.memory.mark(f.to);
    session.trail.reset();controls.resetSteering();alien.resetGait();
    lastSaved=f.saved;flight=offer=null;key='';
    session.checkpoint();
    sound.AudioEngine.playFrontResponse();
    const end=planet.cells[f.to].dir;
    if(!basics.reduce)beacon.burstBeaconSparks(p.copy(end).multiplyScalar(rb),end);
    session.firefly.hint('Vault landed · '+lastSaved+' steps saved',2.3);
  }
  function position(dt){
    const f=flight;
    if(!f)return;
    arc(f.u);
    session.nrm.copy(n);
    session.pos.copy(n).multiplyScalar(ra+(rb-ra)*f.u);
    const heading=p.copy(planet.cells[f.to].dir).sub(planet.cells[f.from].dir).projectOnPlane(n).normalize();
    const angle=Math.atan2(dummy.position.crossVectors(session.fwd,heading).dot(n),session.fwd.dot(heading));
    session.fwd.applyAxisAngle(n,angle*(1-Math.exp(-dt*10)));
  }
  function update(time){
    const rig=alien.rider.userData;
    rig.shadowDecal.visible=!flight;
    if(flight){
      const u=flight.u,tuck=Math.sin(Math.PI*u);
      alien.rider.position.copy(arc(u));
      rig.pelvisGroup.position.y=.52;
      rig.torsoGroup.rotation.x=.28*tuck;
      rig.head.rotation.x=-.25*tuck;
      rig.arms[1].shoulder.rotation.z+=1.48*tuck;
      rig.legs.forEach((leg,i)=>{
        leg.hip.rotation.set(-(i ? .55 : 1.12)*tuck,0,0);
        leg.knee.rotation.set(1.35*tuck,0,0);
        leg.ankle.rotation.set(-.38*tuck,0,0);
      });
    }else if(!plan(true)){hide();return;}
    // Let a held direction carry on in ordinary play. The isolated lesson
    // pauses at its first catch so a new player has time to see the choice.
    if(!flight&&session.vaultTrial&&session.cur===181&&session.to<0&&button.hidden)
      controls.backStep=controls.press;
    dots.visible=true;button.hidden=!!flight||session.to>=0;
    for(let i=0;i<24;i++){
      const u=flight?Math.max(0,flight.u-i*.017):(i+1)/25;
      dummy.position.copy(arc(u)).addScaledVector(n,.085);
      const pulse=basics.reduce?0:Math.cos(i*.45-time*5);
      dummy.scale.setScalar(flight ? .044*(1-i/24):.025+.01*pulse);
      dummy.updateMatrix();dots.setMatrixAt(i,dummy.matrix);
    }
    dots.instanceMatrix.needsUpdate=true;
  }
  button.onclick=launch;
  return {reset,launch,advance,position,update,earn(){stored=true;},get stored(){return stored;},
    get flying(){return !!flight;},get lastSaved(){return lastSaved;},get offer(){return ready()?offer:null;}};
}
