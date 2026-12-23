import * as T from 'three';
import {travellerScale} from './traveller.js';

// One object moves from the trail to the palm. Its orientation follows the
// ground normal, independently of the alien's flailing free arm.
export function createCrystal({graphics,textures,planet,session,alien,basics,gems,sound,controls,scoring,beacon,daylight}) {
  const staff=new T.Group(), rider=alien.rider;
  const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:0.91});
  const brass=new T.MeshStandardMaterial({color:0xe0ac5b,emissive:0x913807,emissiveIntensity:0.48,metalness:0.32});
  function mesh(geometry,material,y=0) {
    const m=new T.Mesh(geometry,material);
    m.position.y=y;
    staff.add(m);
    return m;
  }
  function branch(points,radius,material) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    if(material!==wood) return mesh(new T.TubeGeometry(curve,14,radius,6,false),material);
    // Longitudinal grain follows the bend. Uneven growth thickens the fork.
    const sides=16, rows=32, tube=new T.TubeGeometry(curve,rows,radius,sides,false);
    const p=tube.attributes.position, colours=[], centre=new T.Vector3(), point=new T.Vector3();
    const dark=new T.Color(0x603219), honey=new T.Color(0xe29d55), tint=new T.Color();
    for(let i=0;i<=rows;i++){
      const t=i/rows;
      curve.getPointAt(t,centre);
      const girth=radius>0.014 ? 0.92+0.20*t+0.16*Math.exp(-((t-0.84)**2)/0.005) : 1.24-0.68*t;
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j, a=j*2*Math.PI/sides;
        const grain=Math.sin(5*a+0.8*Math.sin(9*t+a))+0.45*Math.cos(7*a-5*t);
        point.fromBufferAttribute(p,k).sub(centre).multiplyScalar(girth*(1+0.06*grain)).add(centre);
        p.setXYZ(k,point.x,point.y,point.z);
        tint.copy(dark).lerp(honey,0.48+0.29*grain+0.06*Math.sin(t*21));
        colours.push(tint.r,tint.g,tint.b);
      }
    }
    tube.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    tube.computeVertexNormals();
    mesh(tube,material);
    const endMaterial=new T.MeshStandardMaterial({color:0xa76a39,roughness:0.92});
    const tip=mesh(new T.SphereGeometry(radius*(radius>0.014?1.12:0.59),10,6),endMaterial);
    tip.position.copy(curve.getPoint(1));
    if(radius>0.014){
      const foot=mesh(new T.SphereGeometry(radius*0.90,10,6),endMaterial);
      foot.position.copy(curve.getPoint(0));
    }
  }
  // Slender carved wooden walking staff (lower length -0.68 plants cleanly without detaching from hand)
  branch([[0,-0.68,0],[-0.020,-0.40,0],[0,0,0],[0.010,0.33,0],[-0.014,0.52,0]],0.017,wood);
  for(const sign of [-1,1]){
    branch([[0,0.34,0],[sign*0.032,0.47,0],[sign*0.125,0.61,sign*0.028],
      [sign*0.105,sign>0?0.82:0.74,0]],0.011,wood);
  }
  for(const y of [-0.075,0.075]) mesh(new T.CylinderGeometry(0.021,0.021,0.018,10),brass,y);
  const inlays=gems.geodeCoreMats.map((mat,i)=>mesh(new T.OctahedronGeometry(0.032),mat,0.16+i*0.068));
  // One stone travels from its shell to the staff. The saved pickup is
  // committed immediately, even if the player leaves before it settles.
  const shard=new T.Mesh(new T.OctahedronGeometry(1),gems.geodeCoreMats[0]);
  shard.visible=false;
  graphics.scene.add(shard);
  const startPoint=basics.V(),socket=basics.V(),arch=basics.V();
  let receiving=-1,pickupAge=0;
  function cancelPickup(){
    shard.visible=false;
    receiving=-1;
  }
  function receive(index,position){
    cancelPickup();
    const slot=session.geodeOrder.length-1;
    inlays[slot].material=gems.geodeCoreMats[index];
    if(basics.reduce){inlays[slot].visible=true;return;}
    receiving=slot;
    pickupAge=0;
    startPoint.copy(position);
    arch.copy(session.nrm);
    shard.material=inlays[slot].material;
    shard.position.copy(position);
    shard.scale.set(0.15,0.19,0.15);
    shard.visible=true;
  }
  function settle(dt){
    if(receiving<0)return;
    pickupAge+=dt;
    const t=Math.min(1,pickupAge/0.64),u=T.MathUtils.smoothstep(t,0,1);
    inlays[receiving].getWorldPosition(socket);
    shard.position.lerpVectors(startPoint,socket,u).addScaledVector(arch,Math.sin(Math.PI*u)*0.62);
    const scale=T.MathUtils.lerp(0.15,0.032*travellerScale,u);
    shard.scale.set(scale,scale*1.23,scale);
    shard.quaternion.setFromUnitVectors(basics.up,arch);
    shard.rotateY(u*Math.PI*2);
    if(t===1)cancelPickup();
  }
  const core=mesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    color:0xbbffff,emissive:0x2fffe9,flatShading:true,roughness:0.18}),0.7);
  core.name='crystal';
  const bag=rider.userData.bag;
  staff.add(bag);
  bag.position.set(-0.185,0.216,0);
  branch([[0,0.39,0],[-0.15,0.425,0],[-0.185,0.31,0]],0.009,brass);
  const halo=new T.Sprite(new T.SpriteMaterial({map:textures.sparkCyanTex,blending:T.AdditiveBlending,depthWrite:false}));
  staff.add(halo);
  // A single camera-facing ripple, centred on the singing crystal.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ink=canvas.getContext('2d');
  ink.beginPath();
  ink.arc(64,64,54,0,Math.PI*2);
  ink.strokeStyle=ink.shadowColor='#fff';
  ink.shadowBlur=6;
  ink.lineWidth=4;
  ink.stroke();
  const ripple=new T.Sprite(new T.SpriteMaterial({
    map:new T.CanvasTexture(canvas),depthWrite:false,transparent:true,sizeAttenuation:false
  }));
  ripple.visible=false;
  staff.add(ripple);
  const mint=new T.Color(0x58fff0),gold=new T.Color(0xffcf68);

  // Drifting particles in the staff clearing + expanding Awakening light-wave ring
  const moteGroup=new T.Group();
  const motes=[];
  for(let i=0;i<10;i++){
    const sp=new T.Sprite(new T.SpriteMaterial({map:i%2?textures.sparkCyanTex:textures.sparkMagTex,transparent:true,opacity:0.65,blending:T.AdditiveBlending,depthWrite:false}));
    sp.scale.setScalar(0.16);
    moteGroup.add(sp);
    motes.push({sp,ph:i*0.9,r:0.35+(i%3)*0.22,y:0.25+(i%4)*0.22});
  }
  staff.add(moteGroup);

  const waveRing=new T.Mesh(
    new T.RingGeometry(0.65,1.0,40).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x7cf8ff,transparent:true,opacity:0,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
  );
  graphics.scene.add(waveRing);

  // Soft volumetric mist cone projecting from the staff crystal along the headlamp aim
  const beamGeo=new T.ConeGeometry(1.15,4.8,18,1,true);
  beamGeo.translate(0,-2.4,0);
  beamGeo.rotateX(Math.PI/2);
  const beamMat=new T.ShaderMaterial({
    uniforms:{uColor:{value:new T.Color(0x7cf8ff)},uOpacity:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,side:T.FrontSide,
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vNrm;
      varying vec3 vView;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNrm=normalize(normalMatrix*normal);
        vView=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNrm;
      varying vec3 vView;
      void main(){
        float ndv=abs(dot(normalize(vNrm),normalize(vView)));
        float edge=ndv*ndv;
        float along=smoothstep(0.,0.18,1.-vUv.y)*smoothstep(0.,0.85,vUv.y);
        float a=edge*along*uOpacity;
        if(a<0.002) discard;
        gl_FragColor=vec4(uColor,a);
      }`
  });
  const beamMesh=new T.Mesh(beamGeo,beamMat);
  beamMesh.visible=false;
  beamMesh.renderOrder=4;
  graphics.scene.add(beamMesh);

  const grip=new T.Vector3();
  const arm=rider.userData.arms[0];
  let elapsed=0, waveAge=-1;

  function sync() {
    const held=session.hasStaff;
    inlays.forEach((m,i)=>{m.material=gems.geodeCoreMats[session.geodeOrder[i] ?? i];});
    session.discovering=false;
    session.staffNear=0;
    session.staffLookX=0;
    session.discoverAge=0;
    waveAge=-1;
    waveRing.visible=false;
    if(graphics.scene.fog) graphics.scene.fog.density=0;
    document.body.classList.toggle('seeking',!held);
    document.body.classList.remove('rescue');
    session.stone.root.visible=session.trail.root.visible=gems.group.visible=held;
    beacon.flag.visible=held && session.gameMode==='exploration';
    moteGroup.visible=!held;
    controls.syncControls();
    sound.AudioEngine.setSeeking(!held);
    elapsed=held?3:0;
    // Once held, the staff inherits the rider scale.
    staff.scale.setScalar(held?1:travellerScale);
    if(held) {
      rider.add(staff);
    } else {
      graphics.scene.add(staff);
      controls.setCamera(false,true);
      if(graphics.scene.fog){graphics.scene.fog.color.setHex(0x161224);graphics.scene.fog.density=0.105;}
      const start=planet.cells[session.cur].dir;
      const route=session.queue.length?session.queue:planet.route(session.cur,planet.farthest(session.cur));
      session.approach=route.slice(0,2);
      session.approachCount=session.approach.length;
      session.fwd.copy(planet.cells[route[0]].dir).projectOnPlane(start).normalize();
      session.camUp.copy(session.fwd);
      let length=0, previous=start;
      for(const cell of session.approach){
        const next=planet.cells[cell].dir;
        length+=previous.angleTo(next)*basics.R;
        previous=next;
      }
      session.approachSpeed=length/3.4;
    }
  }

  function collect(){
    session.hasStaff=true;
    sync();
    elapsed=0;
    if(graphics.scene.fog){graphics.scene.fog.color.setHex(0x161224);graphics.scene.fog.density=0.105;}
    waveAge=0;
    waveRing.position.copy(session.pos).addScaledVector(session.nrm,0.18);
    waveRing.quaternion.setFromUnitVectors(basics.up,session.nrm);
    waveRing.visible=!basics.reduce;
    session.reveal=basics.reduce?0:3.4;
    sound.AudioEngine.awaken();
    if(!basics.reduce){
      const title=basics.$('awakeningTitle');
      if(title){
        title.classList.add('on');
        setTimeout(()=>title.classList.remove('on'),2800);
      }
    }
    session.queue=planet.route(session.cur,session.goal);
    session.checkpoint();
  }

  function update(dt,time){
    elapsed+=dt;
    if(waveAge>=0){
      waveAge+=dt;
      const wu=Math.min(1,waveAge/2.4);
      waveRing.scale.setScalar(1+wu*18);
      waveRing.material.opacity=(1-wu)*0.72;
      if(graphics.scene.fog){
        graphics.scene.fog.density=0.105*(1-wu);
      }
      if(wu>=1){waveAge=-1;waveRing.visible=false;}
    }

    const held=session.hasStaff, level=gems.geodesCollected;
    if(held){
      arm.wrist.updateWorldMatrix(true,false);
      // Place the slender staff cleanly against the front surface of the palm (no clipping through hand)
      grip.set(0,-0.038,0.036).applyMatrix4(arm.wrist.matrixWorld);
      rider.worldToLocal(grip);
      staff.position.copy(grip);
      const st=session.staffStride||{phase:0,wb:0};
      const swing=Math.cos(st.phase)*st.wb;
      // Tilt staff forward to plant ahead, then pivot backward as the traveller paces over it
      // while staying firmly locked in the curled 3-finger hand grip.
      const tiltX=0.05 - swing*0.26 + 0.02*Math.sin(time*1.9)*(1-st.wb);
      const tiltZ=-0.06 + 0.02*Math.sin(time*1.3)*(1-st.wb);
      staff.rotation.set(tiltX,0,tiltZ);
    } else {
      motes.forEach(m=>{
        const a=time*1.4+m.ph;
        m.sp.position.set(Math.cos(a)*m.r,m.y+Math.sin(time*2+m.ph)*0.12,Math.sin(a)*m.r);
        m.sp.material.opacity=0.35+0.3*Math.sin(time*3+m.ph);
      });
    }

    const beat=basics.reduce?0.5:0.5+0.5*Math.sin(time*(held?2.3:4.4));
    const cue=sound.AudioEngine.glow();
    const pitch=cue?T.MathUtils.clamp((cue.degree-5)/5,0,1):0;
    const pulse=cue?cue.attack*(1-cue.phase)**2:0;
    const cast=beacon.echo.energy;
    const tint=cast>0 ? (beacon.echo.home?1:0) : pitch;
    const flare=Math.max(cast,held?1-elapsed/1.7:0,pulse*(basics.reduce?0.24:held?1:0.16));
    core.material.emissive.copy(mint).lerp(gold,tint*Math.max(cast,pulse));
    ripple.visible=held && (cast>0.04 || !!cue) && !basics.reduce;
    if(ripple.visible){
      ripple.position.copy(core.position);
      ripple.material.color.copy(mint).lerp(gold,tint);
      if(cast>0.04){
        ripple.material.opacity=Math.min(0.87,cast*1.22);
        ripple.scale.setScalar(0.026+0.15*(1-cast));
      } else {
        ripple.material.opacity=cue.attack*(1-cue.phase)*0.94;
        // Keep the ring readable in planet view without covering the chase camera.
        ripple.scale.setScalar(0.042+(0.105+pitch*0.084)*(1-(1-cue.phase)**3));
      }
    }
    core.position.y=0.7+beat*0.036;
    core.rotation.y=time*0.83;
    core.scale.set(0.097,0.19,0.095).multiplyScalar(1+level*0.062+beat*0.06);
    core.material.emissiveIntensity=0.38+beat*0.48+flare*2+(elapsed>90&&!held?0.8:0);
    halo.material.color.setRGB(1,1,1).lerp(gold,cast*tint);
    halo.position.copy(core.position);
    halo.scale.setScalar((held?0.55:1.45+(elapsed>90?0.6:0))+beat*0.4+flare*1.4);
    halo.material.opacity=0.48+beat*0.34;
    if(session.discovering){
      halo.scale.multiplyScalar(0.58);
      halo.material.opacity*=0.74;
    }
    settle(dt);
    inlays.forEach((m,i)=>{m.visible=held && i!==receiving && i<level && (session.gameMode==='bloom' || i>=session.temple.offered);});
    core.getWorldPosition(graphics.lamp.position);
    graphics.staffBounce.position.copy(graphics.lamp.position);
    const fogD=graphics.scene.fog ? graphics.scene.fog.density : 0;
    const beamOp=held && !basics.reduce && session.chase
      ? Math.min(0.28, (fogD*5.8 + pulse*0.18 + (graphics.lamp.intensity>2 ? 0.08 : 0)) * (1 + level*0.12))
      : 0;
    beamMesh.visible=beamOp>0.008;
    if(beamMesh.visible){
      beamMesh.position.copy(graphics.lamp.position);
      beamMesh.lookAt(graphics.lamp.target.position);
      const lenScale=Math.max(0.16,Math.min(1,(daylight?.wallClearance??3.2)/4.8));
      beamMesh.scale.set(0.68,0.68,lenScale);
      beamMat.uniforms.uColor.value.copy(mint).lerp(gold,tint*Math.max(cast,pulse));
      beamMat.uniforms.uOpacity.value=beamOp;
    }
  }
  return {staff,core,inlays,receive,cancelPickup,sync,collect,update};
}
