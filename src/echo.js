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

// Light only the first stretch of floor. The camera and the player remain free.
export function createEcho({graphics,basics,planet,session,gems,landscape}) {
  const samples=9;
  const mesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),samples*3);
  mesh.frustumCulled=false;
  mesh.visible=false;
  graphics.scene.add(mesh);
  const pose=new THREE.Object3D(), color=new THREE.Color(), white=new THREE.Color(0xffffff);
  let age=0, paths=[];
  function clear(){
    paths=[];mesh.visible=false;mesh.count=0;
  }
  function call(){
    clear();
    const from=session.to>=0 ? session.to : session.cur;
    const start=planet.cells[from].dir;
    const right=basics.V().setFromMatrixColumn(graphics.camera.matrixWorld,0).projectOnPlane(start).normalize();
    const exits=branchReplies(planet,from,gems.geodes,session.goal);
    age=0;
    paths=exits.map((exit,index)=>{
      const end=planet.cells[exit.next].dir;
      const dir=end.clone().projectOnPlane(start).normalize();
      const pan=0.86*dir.dot(right);
      const near=1/(1+exit.distance/12);
      const delay=0.16+(1-near)*0.33+index*0.17;
      const points=Array.from({length:samples},(_,i)=>{
        const n=start.clone().lerp(end,0.1+i*0.085).normalize();
        landscape.groundPoint(n);
        return n.setLength(n.length()+0.048);
      });
      return {...exit,near,pan,delay,points};
    });
    return paths.map(({pan,delay,near,home})=>({pan,delay,near,home}));
  }
  function update(dt){
    if(!paths.length)return;
    age+=dt;
    if(age>2.35 || session.temple.active || session.gameMode!=='exploration')return clear();
    mesh.count=0;
    for(const {points,delay,home,near} of paths){
      for(let i=0;i<samples;i++){
        const t=age-delay-(basics.reduce?0:i*0.045);
        if(t<0||t>1.35) continue;
        const strength=THREE.MathUtils.smoothstep(t,0,0.09)*(1-THREE.MathUtils.smoothstep(t,0.48,1.35));
        pose.position.copy(points[i]);
        pose.scale.setScalar((0.032+0.018*near)*(i%3===1?1.45:1)*strength);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count,pose.matrix);
        mesh.setColorAt(mesh.count++,color.setHex(home?0xffd080:0x69f3e3).lerp(white,basics.reduce?0:0.8*Math.max(0,1-Math.abs(t-0.12)*4)));
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  }
  return {call,update,clear,mesh};
}
