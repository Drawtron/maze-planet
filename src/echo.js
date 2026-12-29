import * as THREE from 'three';

// One answer per open passage. Only the nearest deposit on each side speaks.
// Anchor at the next junction while walking so the answer is there on arrival.
export function branchReplies(planet, from, deposits, goal) {
  const {prev,dist}=planet.bfs(from);
  const targets=deposits.filter(d=>!d.collected);
  const home=targets.length===0;
  const byExit=new Map();
  for (const {cell} of home ? [{cell:goal}] : targets) {
    if (!(dist[cell]>0)) continue;
    let next=cell;
    while(prev[next]!==from) next=prev[next];
    if ((byExit.get(next)?.distance ?? Infinity)>dist[cell])
      byExit.set(next,{from,next,distance:dist[cell],home});
  }
  return [...byExit.values()].sort((a,b)=>a.distance-b.distance || a.next-b.next);
}

// Carry the answer through a short bend, never choosing the next fork for the player.
export function echoRoute(planet,from,next){
  const cells=[from,next];
  while(cells.length<4){
    const here=planet.cells[cells[cells.length-1]];
    if(here.open.size!==2)break;
    const onward=[...here.open].find(c=>!cells.includes(c));
    if(onward===undefined)break;
    cells.push(onward);
  }
  return cells;
}

// A single additive draw for the crystal, moving filaments and trailing embers.
// The attributes are reused for every cast, even when all three branches answer.
export function createEcho({graphics,basics,planet,session,gems,landscape}){
  const capacity=768;
  const geometry=new THREE.BufferGeometry();
  const xyz=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
  const ink=new THREE.BufferAttribute(new Float32Array(capacity*4),4);
  geometry.setAttribute('position',xyz.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('ink',ink.setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{pixelHeight:{value:1}},
    vertexShader:`
      attribute vec4 ink;
      varying vec3 tint;
      uniform float pixelHeight;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(ink.w*pixelHeight*projectionMatrix[1][1]*.5/max(.1,-eye.z),1.,160.);
        tint=ink.rgb;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float r=dot(q,q);
        float glow=exp(-5.*r)*.38+exp(-35.*r)*.91;
        gl_FragColor=vec4(tint,glow*(1.-smoothstep(.68,1.,r)));
      }`
  });
  const mesh=new THREE.Points(geometry,material);
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.renderOrder=5;
  graphics.scene.add(mesh);
  const source=basics.V(),side=basics.V(),point=basics.V(),normal=basics.V(),tip=basics.V();
  const white=[0.86,1,1], aqua=[0.085,0.92,0.81],amber=[1,0.54,0.08];
  let count=0,age=0,paths=[],energy=0,home=false;
  function dot(p,width,rgb,alpha){
    if(alpha<0.002)return;
    xyz.setXYZ(count,p.x,p.y,p.z);
    ink.setXYZW(count++,rgb[0]*alpha,rgb[1]*alpha,rgb[2]*alpha,width);
  }
  function clear(){
    paths=[];energy=0;mesh.visible=false;geometry.setDrawRange(0,0);
  }

  function trace(exit){
    const cells=exit.arriving?[exit.from]:echoRoute(planet,exit.from,exit.next);
    // A cast between junctions must start at the traveller, in either direction.
    if(session.to>=0 && exit.next===session.cur)cells.shift();
    const marks=[source.clone()],distances=[0];
    let start=session.nrm.clone(),distance=0;
    for(const cell of cells){
      const end=planet.cells[cell].dir;
      const steps=Math.ceil(start.angleTo(end)*basics.R/0.085);
      for(let k=1;k<=steps;k++){
        const u=k/steps;
        const n=start.clone().lerp(end,u).normalize();
        const p=landscape.groundPoint(n.clone());
        // A high initial arc makes the launch legible above the traveller's arm.
        const blend=THREE.MathUtils.smoothstep(marks.length,1,11);
        const h=0.115+0.045*Math.sin(distance*3.2)+0.32*(1-blend);
        p.addScaledVector(n,h);
        if(marks.length<10){
          const lift=marks.length/10;
          p.lerp(source,Math.pow(1-lift,3)).addScaledVector(n,0.28*Math.sin(Math.PI*lift));
        }
        const step=p.distanceTo(marks[marks.length-1]);
        if(step<0.0001)continue;
        distance+=step;marks.push(p);distances.push(distance);
      }
      start=end;
    }
    return {marks,distances,distance};
  }
  // Sample by arc length so crests flow at a steady speed over uneven ground.
  function sample(path,d,out){
    const {marks,distances}=path;
    let lo=0,hi=marks.length-1;
    while(hi-lo>1){
      const mid=(hi+lo)>>1;
      if(distances[mid]<d)lo=mid;else hi=mid;
    }
    return out.lerpVectors(marks[lo],marks[hi],(d-distances[lo])/(distances[hi]-distances[lo]||1));
  }
  function call(){
    clear();
    const from=session.to>=0 ? session.to : session.cur;
    const start=planet.cells[from].dir;
    const right=basics.V().setFromMatrixColumn(graphics.camera.matrixWorld,0).projectOnPlane(start).normalize();
    const exits=branchReplies(planet,from,gems.geodes,session.goal);
    age=0;home=gems.geodesCollected===3;
    // The geode ahead is already the destination of this step. Keep the
    // sound mapping unchanged and let its own chime answer on contact.
    const arriving=session.to>=0 && gems.geodes.some(g=>!g.collected && g.cell===from);
    session.crystal.core.getWorldPosition(source);
    paths=exits.map((exit,index)=>{
      const end=planet.cells[exit.next].dir;
      const dir=end.clone().projectOnPlane(start).normalize();
      const pan=0.86*dir.dot(right);
      const near=1/(1+exit.distance/12);
      const delay=0.16+(1-near)*0.33+index*0.17;
      const route=trace(exit);
      return {...route,near,pan,delay,home,side:start.clone().cross(end).normalize(),
        duration:Math.min(1.24,0.41+route.distance/7)};
    });
    const notes=paths.map(({pan,delay,near,home})=>({pan,delay,near,home}));
    if(arriving){
      const side=session.nrm.clone().cross(start).normalize();
      paths.push({...trace({from,arriving:true}),delay:0.08,duration:0.34,side});
    }
    energy=paths.length ? 1 : 0;
    return notes;
  }
  function update(dt){
    if(!paths.length)return;
    age+=dt;
    if(age>2.55 || session.temple.active || session.gameMode!=='exploration')return clear();
    count=0;
    const hue=home?amber:aqua;
    session.crystal.core.getWorldPosition(tip);
    energy=Math.max(0,1-age/0.48)**2;
    for(const path of paths){
      const {delay,distance,duration}=path;
      const launch=delay*0.55;
      const t=age-launch;
      if(t<0)continue;
      energy=Math.max(energy,0.8*Math.max(0,1-t/0.26));
      if(basics.reduce){
        const fade=0.8*(1-THREE.MathUtils.smoothstep(t,0.78,1.4));
        if(t<.09)for(let i=1;i<=9;i++)session.grove?.excite(sample(path,Math.min(distance,2)*i/10,point));
        for(let i=1;i<=9;i++)dot(sample(path,Math.min(distance,2)*i/10,point),0.24,hue,fade);
        continue;
      }
      const front=t/duration;
      if(front>1.96)continue;
      const length=Math.min(1.6,distance*0.64);
      const head=front*distance;
      const fade=1-THREE.MathUtils.smoothstep(front,0.88,1.62);
      const pos=sample(path,Math.min(distance,head),point);
      if(front<=1)session.grove?.excite(pos);
      dot(pos,0.53,hue,fade*0.86);
      dot(pos,0.15,white,fade);
      for(let i=0;i<54;i++){
        const u=i/53, d=head-u*length;
        if(d<0 || d>distance)continue;
        sample(path,d,point);
        normal.copy(point).normalize();
        side.copy(path.side).projectOnPlane(normal).normalize();
        const wave=d*5.3-age*8;
        const alpha=(1-u)**1.4*fade;
        const width=(0.045+0.058*u)*Math.min(1,d*3);
        dot(point,0.16,hue,alpha*0.68);
        for(const sign of [-1,1]){
          const dx=sign*width*Math.cos(wave),dy=sign*width*Math.sin(wave);
          point.addScaledVector(side,dx).addScaledVector(normal,dy);
          dot(point,0.072,hue,alpha*0.81);
          point.addScaledVector(side,-dx).addScaledVector(normal,-dy);
        }
      }
      // A few sparks hang where the wave passed, then lift away.
      for(let i=1;i<=20;i++){
        const u=i/21,life=(t-u*duration)/0.58;
        if(life<0||life>1)continue;
        sample(path,u*distance,point);
        normal.copy(point).normalize();
        point.addScaledVector(normal,life*0.18).addScaledVector(path.side,Math.sin(i*13.7)*life*0.16);
        dot(point,0.082+(i%3)*0.024,hue,(1-life)*0.95);
      }
    }
    if(energy>0)dot(tip,0.67,hue,energy);
    geometry.setDrawRange(0,count);
    mesh.visible=count>0;
    if(mesh.visible){
      material.uniforms.pixelHeight.value=graphics.renderer.domElement.height||innerHeight;
      xyz.needsUpdate=ink.needsUpdate=true;
    }
  }
  return {call,update,clear,mesh,get energy(){return basics.reduce?energy*0.24:energy;},get home(){return home;}};
}
