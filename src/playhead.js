import * as T from 'three';

// Sample the travelled curve in beat time, including rests and reversals.
export function playhead(scene, session, transport){
  const group=new T.Group();
  scene.add(group);
  const geometry=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(260*3),3);
  geometry.setAttribute('position',xyz);
  const thread=new T.Line(geometry,new T.LineBasicMaterial({color:0x6cfff0,transparent:true,opacity:0.78}));
  thread.frustumCulled=false;
  group.add(thread);
  const pearl=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xfff9ce}));
  const halo=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshBasicMaterial({
    color:0x26ffd0,transparent:true,opacity:0.23,depthWrite:false,blending:T.AdditiveBlending}));
  const light=new T.PointLight(0x60ffcf,1.2,1.5);
  group.add(pearl,halo,light);
  const gem=new T.OctahedronGeometry(1);
  const marks=new T.InstancedMesh(gem,new T.MeshBasicMaterial({color:0xffc566}),512);
  marks.frustumCulled=false;
  group.add(marks);
  const temp=new T.Object3D(), end=new T.Vector3();
  function point(beat, out){
    const p=transport.path;
    let i=0;
    while(i+1<p.length && p[i+1][0]<=beat)i++;
    out.fromArray(p[i],1);
    if(i+1<p.length)out.lerp(end.fromArray(p[i+1],1),(beat-p[i][0])/(p[i+1][0]-p[i][0]));
    return out;
  }
  let lastPath, count;
  return (now)=>{
    const {path,mode,notes,muted}=transport;
    group.visible=!!path.length;
    if(!group.visible)return;
    const moving=mode==='play', phase=transport.phase(now);
    if(path!==lastPath||count!==path.length){
      path.forEach((p,i)=>xyz.setXYZ(i,p[1],p[2],p[3]));
      xyz.needsUpdate=true;geometry.setDrawRange(0,path.length);
      lastPath=path;count=path.length;
    }
    thread.material.opacity=muted?0.28:0.85;
    const scale=session.chase?1:2.3;
    marks.count=notes.length;
    let flare=0;
    for(let i=0;i<notes.length;i++){
      const t=notes[i].t;
      const hit=moving&&!muted?Math.max(0,1-((phase-t+8)%8)*4):0;
      flare=Math.max(flare,hit);
      point(t,temp.position);
      temp.scale.setScalar(scale*(0.046+0.07*hit));
      temp.updateMatrix();marks.setMatrixAt(i,temp.matrix);
    }
    marks.instanceMatrix.needsUpdate=true;
    pearl.visible=halo.visible=light.visible=(moving||mode==='record')&&!muted;
    point(phase,pearl.position);
    halo.position.copy(pearl.position);light.position.copy(pearl.position);
    pearl.scale.setScalar((0.072+flare*0.04)*scale);
    halo.scale.setScalar((0.17+flare*0.12)*scale);
    light.intensity=0.6+flare*1.3;
  };
}
