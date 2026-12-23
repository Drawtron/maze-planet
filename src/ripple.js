import * as T from 'three';

// Local wavefront, in world units. Stop after two passages. Reflect the front
// from blind ends and use image sources across the two banks for side echoes.
export function wavePaths(planet,from,radius){
  const paths=[];
  function spread(a,parent,travel,depth){
    const start=planet.cells[a].dir;
    for(const b of planet.cells[a].open){
      if(b===parent)continue;
      const end=planet.cells[b].dir;
      const length=start.angleTo(end)*radius;
      const blind=planet.cells[b].open.size===1;
      paths.push({a,b,travel,length,blind,depth});
      if(!blind && depth<2)spread(b,a,travel+length,depth+1);
    }
  }
  spread(from,-1,0,1);
  return paths;
}

export function createRipple({graphics,landscape,planet,basics}){
  const {R,W}=basics;
  const wall=R*W, speed=4.5;
  const geometry=new T.BufferGeometry();
  const material=new T.ShaderMaterial({
    uniforms:{distanceWalked:{value:0}},
    transparent:true,side:T.DoubleSide,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 arrival;
      varying vec4 vWave;
      void main(){
        vWave=arrival;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 vWave;
      uniform float distanceWalked;
      float crest(float d){
        float t=distanceWalked-d;
        return smoothstep(-.085,.0,t)*(1.-smoothstep(.0,.24,t));
      }
      void main(){
        float first=crest(vWave.x);
        float echo=crest(vWave.y)*.42+crest(vWave.z)*.58;
        float power=(first+echo)*vWave.w*(1.-smoothstep(3.4,6.4,distanceWalked));
        gl_FragColor=vec4(mix(vec3(.28,.89,1.),vec3(.83,.76,1.),min(echo*1.5,1.)),power);
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;
  graphics.scene.add(mesh);
  const rows=40, cols=16, size=(rows+1)*(cols+1);
  const cap=size*16;
  const pos=new T.BufferAttribute(new Float32Array(cap*3),3);
  const times=new T.BufferAttribute(new Float32Array(cap*4),4);
  geometry.setAttribute('position',pos);geometry.setAttribute('arrival',times);
  const faces=[];
  for(let i=0;i<16;i++)for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
    const a=i*size+j*(cols+1)+k, b=a+cols+1;
    faces.push(a,b,a+1,b,b+1,a+1);
  }
  geometry.setIndex(faces);
  const n=basics.V(), side=basics.V(), point=basics.V();
  function launch(from){
    const paths=wavePaths(planet,from,R);
    let i=0;
    for(const {a,b,travel,length,blind,depth} of paths){
      const start=planet.cells[a].dir,end=planet.cells[b].dir;
      side.crossVectors(start,end).normalize();
      const stop=length+(blind?wall:0);
      for(let j=0;j<=rows;j++){
        const x=stop*j/rows;
        n.copy(start).applyAxisAngle(side,x/R);
        for(let k=0;k<=cols;k++){
          const y=wall*(2*k/cols-1);
          point.copy(n).addScaledVector(side,y/R).normalize();
          landscape.groundPoint(point);
          point.addScaledVector(n,0.023);
          pos.setXYZ(i,point.x,point.y,point.z);
          const taper=depth===1?1:0.64*(1-T.MathUtils.smoothstep(x/stop,0.62,1));
          times.setXYZW(i++,travel+Math.hypot(x,y),travel+Math.hypot(x,2*wall-Math.abs(y)),
            blind?travel+Math.hypot(2*stop-x,y):99,taper*0.78);
        }
      }
    }
    geometry.setDrawRange(0,paths.length*rows*cols*6);
    pos.needsUpdate=times.needsUpdate=true;
    material.uniforms.distanceWalked.value=0;
    mesh.visible=true;
    const blind=paths.find(p=>p.depth===1 && p.blind);
    return blind ? (blind.length+wall)/speed : 0;
  }
  function update(dt){
    if(!mesh.visible)return;
    material.uniforms.distanceWalked.value+=speed*dt;
    if(material.uniforms.distanceWalked.value>6.4)mesh.visible=false;
  }
  return {launch,update,mesh,clear(){mesh.visible=false}};
}
