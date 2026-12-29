import * as T from 'three';

const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const pulse=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));

// Use elapsed idle time, independent of the route seed, movement and audio.
export function createIdles(random=Math.random){
  const durations={wash:2.85,listen:2.45,yawn:2.8,doze:3.1};
  let deck=[],last='',wait=4+random()*3;
  const state={kind:'',age:0,side:1};
  return (dt,free)=>{
    if(!free){
      if(state.kind || wait<4) wait=4+random()*3;
      state.kind='';state.age=0;
    }else if(state.kind){
      state.age+=dt;
      if(state.age>=durations[state.kind]){
        wait=5+random()*7;state.kind='';state.age=0;
      }
    }else if((wait-=dt)<=0){
      if(!deck.length){
        deck=Object.keys(durations);
        for(let i=deck.length-1;i>0;i--){
          const j=Math.floor(random()*(i+1));
          [deck[i],deck[j]]=[deck[j],deck[i]];
        }
        if(deck[3]===last) [deck[0],deck[3]]=[deck[3],deck[0]];
      }
      state.kind=last=deck.pop();state.side=random()<.5?-1:1;state.age=0;
    }
    return state;
  };
}

// A separate flexible tongue for the long reach. Keep the running tongue rig intact.
export function makeWashTongue(head,material){
  const rings=24,sides=10,geo=new T.BufferGeometry(),indices=[];
  const pos=new T.BufferAttribute(new Float32Array((rings+1)*sides*3),3);
  geo.setAttribute('position',pos);
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,material);
  mesh.visible=false;mesh.frustumCulled=false;head.add(mesh);
  const curve=new T.CubicBezierCurve3(),p=new T.Vector3(),dir=p.clone(),wide=p.clone(),thin=p.clone();
  const axis=new T.Vector3(1,0,0);
  function swipe(eye,t){
    const reach=pulse(t,.13,.46,.78,1.09);
    if(reach<=.01)return;
    // Track the actual cornea in head space as the stalk folds toward the mouth.
    const y=-.047+.093*smooth(.44,.81,t);
    const end=curve.v3.set(0,.012+y,Math.sqrt(.097**2-y*y));
    for(const part of [eye.eyeHead,eye.midPiv,eye.basePiv]){
      part.updateMatrix();end.applyMatrix4(part.matrix);
    }
    const start=curve.v0.set(0,.057,.151);
    end.lerp(start,1-reach);
    curve.v1.set(end.x*.42,start.y-.019*reach,start.z+.159*reach);
    curve.v2.set(end.x*1.06,end.y-.105*reach,end.z+.055*reach);
    for(let i=0;i<=rings;i++){
      const u=i/rings;
      curve.getPoint(u,p);curve.getTangent(u,dir);
      thin.crossVectors(dir,axis).normalize();wide.crossVectors(thin,dir);
      const taper=Math.sqrt(Math.max(0,1-Math.max(0,(u-.90)*10)**2))*Math.min(1,reach*4);
      for(let j=0;j<sides;j++){
        const angle=j*Math.PI*2/sides;
        const x=(.024+.009*u**4)*Math.cos(angle)*taper,z=.012*Math.sin(angle)*taper;
        pos.setXYZ(i*sides+j,p.x+x*wide.x+z*thin.x,p.y+x*wide.y+z*thin.y,p.z+x*wide.z+z*thin.z);
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();mesh.visible=true;
  }
  return {mesh,swipe};
}

export function gesture(rig,{kind,age:t,side}){
  if(!kind)return;
  const arm=rig.arms[1],head=rig.head.rotation;
  let close=0;
  if(kind==='wash'){
    const second=t>=1.32,local=t-(second?1.32:.08),target=second?-side:side;
    const tuck=pulse(local,0,.33,.86,1.22);
    const ready=pulse(t,0,.31,2.29,2.82);
    head.y+=side*.65*ready;head.z-=target*.24*tuck;head.x-=.15*ready;
    rig.jawGroup.rotation.x+=.22*tuck;rig.mouth.scale.y+=.012*tuck;
    for(const e of rig.eyestalks){
      if(e.side===target){
        e.basePiv.rotation.x+=.38*tuck;e.midPiv.rotation.x+=.48*tuck;
        e.eyeHead.rotation.x=-.86*tuck;
        e.gaze.rotation.x*=1-tuck;e.gaze.rotation.y*=1-tuck;
        const blink=pulse(local,.79,.88,.95,1.12);
        e.upperLid.rotation.x*=1-blink;e.lowerLid.rotation.x*=1-blink;
        rig.wash.swipe(e,local);
      }else{
        e.gaze.rotation.y+=target*.49*tuck;e.gaze.rotation.x+=.26*tuck;
      }
    }
  }else if(kind==='listen'){
    const lean=pulse(t,0,.44,1.85,2.45);
    head.z+=side*.4*lean;head.y+=side*.61*lean;
    for(const e of rig.eyestalks){
      e.basePiv.rotation.z-=side*.25*lean;
      e.gaze.rotation.y+=side*(.42-.68*smooth(.89,1.04,t))*lean;
    }
  }else if(kind==='yawn'){
    const stretch=pulse(t,0,.87,1.69,2.8);
    head.x-=.41*stretch;arm.shoulder.rotation.z+=arm.side*2.3*stretch;
    arm.elbow.rotation.x-=.58*stretch;
    rig.jawGroup.rotation.x+=.43*stretch;rig.mouth.scale.y+=.036*stretch;
    close=stretch*.94;
  }else{
    const nod=pulse(t,0,1.56,1.92,2.18),startle=pulse(t,2,2.2,2.32,3.1);
    head.x+=.62*nod-.31*startle;head.z+=side*.18*nod;
    close=pulse(t,0,1.1,1.97,2.13);
    for(const e of rig.eyestalks)e.midPiv.rotation.x+=.38*nod-.22*startle;
  }
  for(const e of rig.eyestalks){
    e.upperLid.rotation.x*=1-close;e.lowerLid.rotation.x*=1-close;
  }
}
