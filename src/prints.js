import * as T from 'three';

// The two lobes mirror the webbed foot in alien.js. Local +Y points forward.
export const sole=`
float pad(vec2 p,vec2 c,vec2 radii){return length((p-c)/radii)-1.;}
float sole(vec2 p){
  float heel=pad(p,vec2(0.,-.38),vec2(.57,.43));
  float ball=pad(p,vec2(.06,.05),vec2(.72,.37));
  float inner=pad(p,vec2(-.31,.53),vec2(.31,.36));
  float outer=pad(p,vec2(.39,.48),vec2(.28,.30));
  return min(min(heel,ball),min(inner,outer));
}`;

// Use the same angular cube grid and triangle order as landscape.buildTerrain.
// Test the local pair first. Float32 vertices can straddle a grid boundary.
export function groundSampler(g,faces,M){
  const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const position=g.attributes.position,index=g.index.array;
  const cell=v=>T.MathUtils.clamp(Math.floor((Math.atan(v)*2/Math.PI+0.5)*M),0,M-1);
  function intersect(base,point){
    for(let i=base;i<=base+3;i+=3){
      a.fromBufferAttribute(position,index[i]);
      b.fromBufferAttribute(position,index[i+1]);
      c.fromBufferAttribute(position,index[i+2]);
      if(ray.intersectTriangle(a,b,c,false,point))return true;
    }
    return false;
  }
  return point=>{
    const n=ray.direction.copy(point).normalize();
    let face=0,best=-1;
    for(let i=0;i<6;i++){
      const dot=faces[i].n.dot(n);
      if(dot>best){face=i;best=dot;}
    }
    const f=faces[face],x=cell(n.dot(f.u)/best),y=cell(n.dot(f.v)/best);
    const base=6*((face*M+y)*M+x);
    if(!intersect(base,point)){
      for(let j=Math.max(0,y-1);j<=Math.min(M-1,y+1);j++){
        for(let i=Math.max(0,x-1);i<=Math.min(M-1,x+1);i++){
          if(intersect(6*((face*M+j)*M+i),point))return point.addScaledVector(n,0.003);
        }
      }
      // A sample precisely on a cube seam can round onto the adjacent face.
      a.fromBufferAttribute(position,index[base]);
      b.fromBufferAttribute(position,index[base+1]);
      c.fromBufferAttribute(position,index[base+2]);
      const plane=T.Triangle.getNormal(a,b,c,b);
      point.copy(n).multiplyScalar(plane.dot(a)/plane.dot(n));
    }
    return point.addScaledVector(n,0.003);
  };
}

export function createPrints(scene,landscape){
  const count=48, cols=4, rows=6, size=(rows+1)*(cols+1);
  const pool=Array.from({length:count},()=>({life:0}));
  const geo=new T.BufferGeometry(),indices=[];
  const pos=new T.BufferAttribute(new Float32Array(count*size*3),3);
  const local=new T.BufferAttribute(new Float32Array(count*size*2),2);
  const state=new T.BufferAttribute(new Float32Array(count*size*3),3);
  for(let k=0;k<count;k++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const v=k*size+j*(cols+1)+i;
    local.setXY(v,2*i/cols-1,2*j/rows-1);
    if(i<cols && j<rows)indices.push(v,v+cols+1,v+1,v+1,v+cols+1,v+cols+2);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',pos);geo.setAttribute('soleUV',local);geo.setAttribute('stamp',state);
  const clock={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    uniforms:{clock},vertexShader:`
      attribute vec2 soleUV;
      attribute vec3 stamp;
      varying vec2 p;
      varying vec3 mark;
      void main(){
        p=soleUV;
        mark=stamp;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:sole+`
      uniform float clock;
      varying vec2 p;
      varying vec3 mark;
      void main(){
        float remain=mark.x-clock;
        if(remain<=0.)discard;
        float d=sole(vec2(p.x*mark.y,p.y));
        float aa=clamp(fwidth(d)*.55,.045,.42);
        float fill=1.-smoothstep(-aa,aa,d);
        float lip=(1.-smoothstep(.04,.3+aa,abs(d-.09)))*mark.z;
        float alpha=(fill*(.55+.25*mark.z)+lip*.34)*smoothstep(0.,1.6+mark.z*4.,remain);
        if(alpha<.01)discard;
        vec3 shade=mix(vec3(.033,.018,.061),vec3(.069,.032,.018),mark.z);
        shade=mix(shade,vec3(.63,.37,.18),lip*(1.-fill)*.6);
        gl_FragColor=vec4(shade,alpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const right=new T.Vector3(),ahead=new T.Vector3(),point=new T.Vector3();
  let cursor=0;
  function stamp(origin,normal,forward,side,surface){
    const mud=surface==='mud', slot=cursor;
    cursor=(cursor+1)%count;
    const f=pool[slot];
    f.life=mud?32:surface==='basalt'?3:surface==='ice'?5:9;
    f.surface=surface;f.side=side;
    right.crossVectors(normal,forward).normalize();
    ahead.crossVectors(right,normal);
    for(let v=slot*size;v<(slot+1)*size;v++){
      const x=local.getX(v)*0.068, z=local.getY(v)*0.108;
      point.copy(origin).addScaledVector(right,side*(0.042+z*0.10)+x).addScaledVector(ahead,z+0.027);
      landscape.groundPoint(point);
      pos.setXYZ(v,point.x,point.y,point.z);
      state.setXYZ(v,clock.value+f.life,side,mud?1:0);
    }
    pos.needsUpdate=state.needsUpdate=true;
    mesh.visible=true;
  }
  function update(dt){
    clock.value+=dt;
    let active=false;
    for(const f of pool){
      f.life=Math.max(0,f.life-dt);
      if(f.life>0)active=true;
    }
    mesh.visible=active;
  }
  function reset(){
    cursor=clock.value=0;
    for(const f of pool)f.life=0;
    state.array.fill(0);state.needsUpdate=true;mesh.visible=false;
  }
  return {pool,stamp,update,reset};
}
