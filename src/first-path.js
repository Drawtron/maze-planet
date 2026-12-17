import * as T from 'three';

// Screen coordinates. The ridge camera looks down +Z, with -X on its right.
const rows=[
  '#####E#####',
  '#####.###.#',
  '#.#.......#',
  '#.#.#####.#',
  '#...#####.#',
  '###.....###',
  '#.#####.###',
  '#.......###',
  '#####.#####',
  '#####S#####',
  '###########'
].map(row=>row.replace('#.......###','#.......###'));
const directions={up:-11,right:1,down:11,left:-1};
const grid=rows.join(''), start=grid.indexOf('S'), end=grid.indexOf('E');
const dist=new Map([[end,0]]), guide=new Map();
for(const [cell,n] of dist){
  for(const d of Object.values(directions)){
    const k=cell+d;
    if(grid[k] && grid[k]!=='#' && !dist.has(k)){
      dist.set(k,n+1);
      guide.set(k,cell);
    }
  }
}
const spacing=1.92;
const point=k=>new T.Vector3((5-k%11)*spacing,0,-9.7-Math.floor(k/11)*spacing);
const points=Array.from(grid,(_,k)=>point(k));
export function firstWalk(){
  let cell=start, target=start, t=0, yaw=0, idle=0, buffered=null;
  const pos=point(start);
  function tap(d){buffered=d;}
  function step(dt,keys,stick){
    if(cell===target){
      const d=[buffered,stick,...Array.from(keys).reverse()].find(d=>dist.has(cell+directions[d]));
      buffered=null;
      if(d)target=cell+directions[d];
    }
    const moving=target!==cell;
    idle=moving?0:idle+dt;
    if(moving){
      t=Math.min(1,t+dt/0.88);
      pos.lerpVectors(points[cell],points[target],t);
      const diff=target-cell;
      const angle=diff===-11?0:diff===11?Math.PI:-diff*Math.PI/2;
      yaw+=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*(1-Math.exp(-dt*12));
      if(t>=1){cell=target;t=0;}
    }
    const next=guide.get(cell)??end;
    const remaining=T.MathUtils.lerp(dist.get(cell),dist.get(target),t);
    return {pos,yaw,moving,cell,done:cell===end,idle,
      next:points[next],progress:Math.max(0,1-remaining/dist.get(start)),
      turn:Object.keys(directions).find(d=>cell+directions[d]===next)};
  }
  return {tap,step,pos};
}

export function buildPass(scene,textures){
  // Bake shadow along the edges without a second shadow camera.
  const sand=new T.PlaneGeometry(11*spacing,10*spacing,132,120);
  sand.rotateX(-Math.PI/2);
  const v=sand.attributes.position, shades=[];
  for(let i=0;i<v.count;i++){
    const x=5-v.getX(i)/spacing, z=5.5-v.getZ(i)/spacing;
    let edge=1;
    for(let j=Math.round(z)-1;j<=Math.round(z)+1;j++){
      for(let k=Math.round(x)-1;k<=Math.round(x)+1;k++){
        if(j>=1 && k>=0 && k<11 && grid[11*j+k]==='#')
          edge=Math.min(edge,Math.max(Math.abs(x-k),Math.abs(z-j)));
      }
    }
    const l=(0.43+0.57*T.MathUtils.smoothstep(edge,0.41,0.88))*(0.94+0.06*Math.sin(i*61.2));
    shades.push(l,l,l);
  }
  sand.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const floor=new T.Mesh(sand,
    new T.MeshStandardMaterial({color:0xb3a38b,vertexColors:true,normalMap:textures.pbr.rockNorm,roughness:1}));
  floor.position.set(0,-0.01,-9.7-5.5*spacing);
  scene.add(floor);
  // Weathered basalt columns and loose stone along the path edges.
  const solid=[],scree=[],m=new T.Object3D();
  const noise=i=>0.5+0.5*Math.sin(i*71.139);
  for(let i=11;i<grid.length;i++){
    if(grid[i]!=='#')continue;
    for(let j=0;j<4;j++){
      const k=i*4+j, h=0.62+0.56*noise(k)+(i%11===0||i%11===10?0.48:0);
      m.position.copy(points[i]);m.position.x+=j%2?0.46:-0.46;m.position.z+=j<2?0.46:-0.46;
      m.position.y=h/2-0.12;
      m.rotation.set(0.09*noise(k),k*0.18,0.08*noise(k+2));
      m.scale.set(0.71,h+0.22,0.71);m.updateMatrix();solid.push(m.matrix.clone());
    }
    for(const d of Object.values(directions)){
      if(!dist.has(i+d))continue;
      for(let j=0;j<8;j++){
        const k=i*11+j+d,r=0.04+0.12*noise(k);
        m.position.lerpVectors(points[i],points[i+d],0.56+0.08*noise(k+2));
        m.position[Math.abs(d)===1?'z':'x']+=(j-3.5)*0.22;
        m.rotation.set(k,k*0.71,0);m.scale.set(r,0.7*r,r);m.updateMatrix();scree.push(m.matrix.clone());
      }
    }
  }
  for(const [items,geo] of [[solid,new T.CylinderGeometry(0.91,1.14,1,7)],[scree,new T.IcosahedronGeometry(1,0)]]){
    const verts=geo.attributes.position;
    const colours=[];
    for(let j=0;j<verts.count;j++){
      const l=items===solid?(verts.getY(j)>0?1:0.18):0.83;
      colours.push(l,l,l);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0x737287,vertexColors:true,flatShading:true,roughness:1}),items.length);
    items.forEach((matrix,i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new T.Color().setScalar(0.61+0.39*noise(i)));
    });
    scene.add(mesh);
  }
  const spark=new T.Sprite(new T.SpriteMaterial({map:textures.sparkCyanTex,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(spark);
  return spark;
}
