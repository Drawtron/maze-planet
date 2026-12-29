import * as T from 'three';
import {echoRoute} from './echo.js';

const V=()=>new T.Vector3(), smooth=T.MathUtils.smoothstep;

// Grow on the banks of the first visible passage. Stop at the first choice.
export function createGrove({graphics,session,planet,landscape,basics,sound,alien}){
  const root=new T.Group(), transform=new T.Object3D(), tint=new T.Color();
  graphics.scene.add(root);
  const beds=[],bugs=[],cells=[],up=new T.Vector3(0,1,0),v=V(),right=V(),look=V();
  const count=basics.isMobile?6:8, max=count*6;
  function batch(shape,material,size,shadow=false){
    const mesh=new T.InstancedMesh(shape,material,size);
    mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=shadow;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);return mesh;
  }
  // Curved blades with folded midribs, rooted at y=0.
  const blade=new T.BufferGeometry(),points=[],faces=[];
  for(let i=0;i<=6;i++){
    const u=i/6,w=.145*Math.sin(Math.PI*(.03+.97*u))**.7;
    points.push(-w,u,u*u*.48,0,u+.012,u*u*.48-.42*w,w,u,u*u*.48);
    if(i<6)for(let j=0;j<2;j++){
      const a=i*3+j;faces.push(a,a+3,a+1,a+1,a+3,a+4);
    }
  }
  blade.setAttribute('position',new T.Float32BufferAttribute(points,3));
  blade.setIndex(faces);blade.computeVertexNormals();
  const leaves=batch(blade,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.58}),max*5,true);
  const jewels=batch(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial(),max);
  const dust=batch(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),max*2);
  const shell=batch(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({roughness:.34}),36,true);
  const shade=batch(new T.CircleGeometry(1,14),new T.MeshBasicMaterial({color:0x130d28,opacity:.27,transparent:true,depthWrite:false}),6);
  root.visible=false;
  const gold=new T.Color(0xffbb52),mint=new T.Color(0x9ffff2);
  let focus=0,rest=0,attention=0;
  function place(start,random){
    cells.length=beds.length=bugs.length=0;
    focus=attention=rest=0;root.visible=false;
    const first=planet.cells[start].open.values().next().value;
    if(first===undefined)return;
    cells.push(...echoRoute(planet,start,first));
    for(let k=1;k<cells.length;k++){
      const a=planet.cells[cells[k-1]].dir,b=planet.cells[cells[k]].dir;
      const side=a.clone().cross(b).normalize();
      for(const sign of [-1,1]){
        for(let i=0;i<count;i++){
          const t=.10+.8*(i+random()*.6)/count;
          const mid=a.clone().lerp(b,t).normalize();
          const bank=mid.clone().addScaledVector(side,sign*(.44+.092*random())/basics.R).normalize();
          const p=landscape.groundPoint(bank.clone());
          const axis=side.clone().multiplyScalar(sign);
          const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,bank,axis.clone().cross(bank)));
          const size=.14+.27*random(),phase=random()*6.28;
          beds.push({p,q,axis,n:bank,mid:landscape.groundPoint(mid),size,phase,glow:0,bend:0});
          if(i===Math.floor(count*(sign===1 ? .24 : .65))){
            const home=mid.clone().normalize().addScaledVector(axis,.15/basics.R).normalize();
            bugs.push({home:landscape.groundPoint(home),axis,n:bank,q,p:V(),flight:0,alert:false,phase});
          }
        }
      }
    }
    leaves.count=beds.length*5;jewels.count=beds.length;dust.count=beds.length*2;
    shade.count=bugs.length;shell.count=bugs.length*6;
  }
  function excite(point){
    if(!root.visible)return;
    for(const bed of beds)if(bed.mid.distanceToSquared(point)<.155)bed.glow=1;
  }
  function draw(mesh,index,color,x,y,z){
    transform.scale.set(x,y,z);transform.updateMatrix();
    mesh.setMatrixAt(index,transform.matrix);
    if(color!==null)mesh.setColorAt(index,typeof color==='number'?tint.setHex(color):color);
  }
  function update(dt,time){
    let d=Infinity;
    for(const cell of cells)d=Math.min(d,session.nrm.distanceTo(planet.cells[cell].dir)*basics.R);
    const active=session.gameMode==='exploration'&&!session.temple.active;
    const visible=root.visible;
    root.visible=active&&d<8;
    const near=cells.includes(session.cur)||cells.includes(session.to);
    // Give the player a wider view again just before the next fork.
    const exit=cells[cells.length-1];
    const toFork=cells.length?session.nrm.distanceTo(planet.cells[exit].dir)*basics.R:0;
    const strength=active&&near&&!basics.reduce?smooth(toFork,.22,1.85):0;
    focus+=(strength-focus)*(1-Math.exp(-dt*3));
    if(!root.visible){
      if(!visible)return;
      attention=0;
      for(const b of beds)b.glow=b.bend=0;
      for(const b of bugs){b.alert=false;b.flight=0;}
      return;
    }
    const t=basics.reduce?0:time;
    right.setFromMatrixColumn(graphics.camera.matrixWorld,0);
    rest=Math.max(0,rest-dt);
    let closest=Infinity,watch=null;
    for(let i=0;i<bugs.length;i++){
      const b=bugs[i],dist=b.home.distanceTo(session.pos);
      if(near&&dist<.78&&!b.alert){
        b.alert=true;
        if(rest<=0){
          sound.AudioEngine.rustle(v.subVectors(b.home,session.pos).normalize().dot(right),dist,true);
          rest=.48;
        }
      }else if(dist>1.55)b.alert=false;
      b.flight+=((b.alert?1:0)-b.flight)*(1-Math.exp(-dt*(b.alert?7:1.45)));
      const f=b.flight,hop=Math.sin(f*Math.PI),wing=Math.sin(t*36+b.phase);
      b.p.copy(b.home).addScaledVector(b.axis,.27*f)
        .addScaledVector(b.n,.065+.017*Math.sin(t*4+b.phase)+(basics.reduce ? .13*f : .47*hop+.16*f));
      if(dist<closest&&b.alert){closest=dist;watch=b;}
      const o=transform,base=i*6;
      o.position.copy(b.home).addScaledVector(b.n,.009);
      o.quaternion.setFromUnitVectors(up,b.n);o.rotateX(-Math.PI/2);
      draw(shade,i,null,.1-.046*hop,.069-.03*hop,1);
      o.position.copy(b.p);o.quaternion.copy(b.q);
      draw(shell,base,0x163148,.073,.051,.057);
      o.position.addScaledVector(b.n,.025);
      draw(shell,base+1,0xf59544,.061,.049,.05);
      for(let j=0;j<2;j++){
        const s=j?1:-1;
        o.quaternion.copy(b.q);o.position.set(-.062,.012,s*.023).applyQuaternion(b.q).add(b.p);
        draw(shell,base+2+j,0xffecae,.015,.016,.014);
        o.rotateX(-s*(.27+hop*(.77+wing*.56)));
        o.position.set(.014,.041,s*.062).applyQuaternion(o.quaternion).add(b.p);
        draw(shell,base+4+j,0x80e8cf,.047,.011,.062);
      }
    }
    for(let i=0;i<beds.length;i++){
      const b=beds[i],dist=b.p.distanceTo(session.pos),touch=near?1-smooth(dist,.4,.72):0;
      if(touch>.56&&b.bend<.34&&rest<=0){
        sound.AudioEngine.rustle(v.subVectors(b.p,session.pos).normalize().dot(right),dist,false);rest=.32;
      }
      b.bend+=(touch-b.bend)*(1-Math.exp(-dt*9));
      b.glow=Math.max(0,b.glow-dt*.62);
      const gust=.105*Math.sin(t*2.3+b.mid.x*2+b.mid.z)+.045*Math.sin(t*4+b.phase);
      const lean=basics.reduce?0:gust+.64*b.bend-.26*b.glow;
      const o=transform;
      for(let j=0;j<5;j++){
        o.position.copy(b.p).addScaledVector(b.n,-.018);
        o.quaternion.copy(b.q);o.rotateZ(-lean);o.rotateY(b.phase+j*2.4);o.rotateX(.17*j);
        const size=b.size*(1-.105*j);
        draw(leaves,i*5+j,tint.setHex([0x4ecaaa,0x27938b,0x187376,0x237673,0x285865][j]).lerp(mint,b.glow*.65),size,size,size);
      }
      o.quaternion.copy(b.q);o.rotateZ(-lean);o.rotateY(b.phase);
      o.position.set(0,b.size-.018,b.size*.48).applyQuaternion(o.quaternion).add(b.p);
      const radius=.019+.022*b.glow;
      draw(jewels,i,tint.copy(gold).lerp(mint,b.glow).multiplyScalar(.75+2.2*b.glow),radius,radius*1.6,radius);
      for(let j=0;j<2;j++){
        const age=(t*.133+b.phase+j*.5)%1;
        o.position.copy(b.p).addScaledVector(b.n,.16+age*.81)
          .addScaledVector(b.axis,-.24+.17*Math.cos(t*.86+b.phase+j));
        const r=(.008+.011*b.glow)*Math.sin(age*Math.PI);
        draw(dust,2*i+j,tint.copy(mint).lerp(gold,j).multiplyScalar(1.45),r,r,r);
      }
    }
    for(const m of root.children){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    if(watch&&session.to>=0&&!session.discovering&&!basics.reduce){
      const rig=alien.rider.userData;
      look.subVectors(watch.p,session.pos);
      const x=look.dot(v.crossVectors(session.nrm,session.fwd)),z=look.dot(session.fwd);
      attention+=((z>-.1?1:0)-attention)*(1-Math.exp(-dt*8));
      const turn=T.MathUtils.clamp(Math.atan2(x,Math.max(.16,z)),-.85,.85)*attention;
      rig.head.rotation.y+=turn*.55;rig.head.rotation.x+=.22*attention;
      for(const e of rig.eyestalks){e.gaze.rotation.y+=turn*.34;e.gaze.rotation.x+=.17*attention;}
    }else attention=0;
  }
  return {place,update,excite,cells,beds,bugs,root,get focus(){return focus;}};
}
