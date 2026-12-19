import {landingLead} from './gait.js';
import {sole} from './prints.js';
import * as THREE from 'three';
import {streams} from './seed.js';
import {planetMusic} from './music.js';

// Anchor instruments to the original tree. Opening shortcuts never moves a note.
export function trailScore(planet, seed, start) {
  const random = streams(seed)('water-and-ore-v1');
  const {dist,prev} = planet.bfs(start), motif = planetMusic(seed).motif;
  const sites = [];
  function add(a,b,t,kind,degree) {
    sites.push({a,b,t,kind,degree,phase:random()*6.28});
  }
  for (let b=0;b<dist.length;b++) {
    const a = prev[b];
    if (a<0) continue;
    if (dist[b]===1) {
      add(a,b,0.38,'water',0);
      add(a,b,0.74,'water',motif[1]);
    } else if (dist[b]===2) {
      add(a,b,0.29,'water',5);
      add(a,b,0.72,'ore',3);
    } else if (dist[b]>4 && random()<0.078) {
      const root = motif[Math.floor(random()*4)];
      if (random()<0.42) add(a,b,0.5,'ore',root);
      else {
        add(a,b,0.28,'water',root);
        add(a,b,0.69,'water',root+(random()<0.5?3:5));
      }
    }
  }
  return sites;
}

const POOL_SEG = 12;
const POOL_VERTS = (POOL_SEG + 1) * (POOL_SEG + 1);
const POOL_IDX = POOL_SEG * POOL_SEG * 6;

function waterSurface(capacity, reduce) {
  const geo = new THREE.BufferGeometry();
  const maxVerts = capacity * POOL_VERTS;
  const maxIdx = capacity * POOL_IDX;
  const posArr = new Float32Array(maxVerts * 3);
  const nrmArr = new Float32Array(maxVerts * 3);
  const uvArr = new Float32Array(maxVerts * 2);
  const depthArr = new Float32Array(maxVerts);
  const dataArr = new Float32Array(maxVerts * 3);
  const impArr = new Float32Array(maxVerts * 4);
  const idxArr = new Uint32Array(maxIdx);
  // Prebuild shared grid topology for every pool slot
  let wi = 0;
  for (let p = 0; p < capacity; p++) {
    const base = p * POOL_VERTS;
    for (let iy = 0; iy < POOL_SEG; iy++) {
      for (let ix = 0; ix < POOL_SEG; ix++) {
        const a = base + iy * (POOL_SEG + 1) + ix;
        const b = a + 1;
        const c = a + (POOL_SEG + 1);
        const d = c + 1;
        idxArr[wi++] = a; idxArr[wi++] = b; idxArr[wi++] = c;
        idxArr[wi++] = b; idxArr[wi++] = d; idxArr[wi++] = c;
      }
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  geo.setAttribute('localUv', new THREE.BufferAttribute(uvArr, 2));
  geo.setAttribute('waterDepth', new THREE.BufferAttribute(depthArr, 1));
  geo.setAttribute('poolData', new THREE.BufferAttribute(dataArr, 3));
  geo.setAttribute('impact', new THREE.BufferAttribute(impArr, 4));
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
  geo.setDrawRange(0, 0);

  const mat = new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},motion:{value:reduce?0:1},night:{value:0}},
    transparent:true,
    depthWrite:false,
    polygonOffset:true,
    polygonOffsetFactor:-1,
    polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec2 localUv;
      attribute float waterDepth;
      attribute vec3 poolData;
      attribute vec4 impact;
      varying vec2 local;
      varying float vDepth;
      varying vec3 state;
      varying vec4 strike;
      varying vec3 vNorm;
      varying vec3 vViewDir;
      void main(){
        state=poolData;
        strike=impact;
        local=localUv;
        vDepth=waterDepth;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNorm=normalize(normalMatrix*normal);
        vViewDir=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:sole+`
      varying vec2 local;
      varying float vDepth;
      varying vec3 state;
      varying vec4 strike;
      varying vec3 vNorm;
      varying vec3 vViewDir;
      uniform float clock,motion,night;
      void main(){
        vec2 p=local;
        float a=atan(p.y,p.x+0.00001), phase=state.x;
        // Organic basin contour combined with real corridor topography (radial falloff, zero square edges)
        float lobe=1.+.18*sin(2.*a+phase)+.12*cos(3.*a-phase*.8)+.06*sin(5.*a+phase*1.3);
        float r=length(p)*lobe;
        float basinFade=1.-smoothstep(.52,.92,r);
        float d=vDepth * basinFade - (1.-basinFade)*0.022;
        if(d<-0.011 || r>.95) discard;
        float dampRim=smoothstep(-0.011,0.001,d)*0.36;
        float waterMask=smoothstep(-0.001,0.007,d);
        float deepMask=smoothstep(0.003,0.020,d);
        float edgeAlpha=max(dampRim, waterMask*(0.52 + 0.36*deepMask));
        float age=clock-state.y;
        float swell=exp(-age*4.);
        float wave=sin(18.*length(p)-clock*motion*2.4+phase);
        vec2 q=(p-strike.xy)*vec2(.62,abs(strike.z));
        float distQ=length(q);
        // Primary + trailing secondary ripple train from footstep impact
        float rip1=exp(-62.*abs(distQ-age*.84))*(1.-smoothstep(.36,.92,age));
        float age2=max(0.,age-.11);
        float rip2=step(.11,age)*exp(-52.*abs(distQ-age2*.74))*(1.-smoothstep(.34,.96,age2))*.58;
        float rip=(rip1+rip2)*motion*waterMask;
        float printD=sole(vec2(q.x*strike.w/.068,q.y*sign(strike.z)/.108));
        float fill=1.-smoothstep(.06,.64,age);
        // Natural mineral water palette (no artificial neon glow border)
        vec3 wetSoil=mix(vec3(.12,.095,.085),vec3(.03,.04,.065),night);
        vec3 shallow=mix(vec3(.11,.19,.24),vec3(.04,.09,.16),night);
        vec3 deep=mix(vec3(.025,.09,.16),vec3(.06,.04,.18),state.z);
        vec3 sheen=mix(vec3(.52,.78,.86),vec3(.34,.58,.88),state.z);
        // Grazing-angle sky & ring reflection
        float ndv=max(0.,dot(normalize(vNorm),normalize(vViewDir)));
        float fres=(1.-ndv)*(1.-ndv);
        float fresSharp=fres*fres;
        vec3 skyRefl=mix(vec3(.76,.78,.88),vec3(.22,.46,.72),night);
        float ringBand=smoothstep(.20,.76,sin(p.x*5.2-p.y*3.8+clock*motion*.45+phase)*.5+.5);
        vec3 waterCol=mix(shallow,deep,deepMask + 0.04*wave);
        waterCol+=sheen*(swell*.16*waterMask);
        waterCol*=1.-.72*fill*(1.-smoothstep(-.09,.12,printD))*waterMask;
        waterCol+=sheen*.42*fill*exp(-8.*abs(printD-.12))*waterMask;
        waterCol=mix(waterCol,skyRefl*(.78+.22*ringBand),(fres*.48+fresSharp*.32)*waterMask);
        waterCol+=vec3(.76,.92,1.)*(rip*0.9);
        vec3 col=mix(wetSoil,waterCol,smoothstep(0.0,0.6,waterMask));
        gl_FragColor=vec4(col,edgeAlpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export function createTrail({basics,planet,landscape,session,sound,alien}) {
  const root = new THREE.Group(), dummy = new THREE.Object3D();
  const water = waterSurface(140, basics.reduce);
  water.renderOrder = 3;
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshStandardMaterial({flatShading:true,roughness:0.18,metalness:0.16,emissive:0x643152}),
    planet.cells.length*6);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.021,5,4),
    new THREE.MeshBasicMaterial({color:0xbaffff}),24);
  const {position:wPos,normal:wNrm,localUv:wUv,waterDepth:wDepth,poolData:data,impact}=water.geometry.attributes;
  for (const mesh of [water,crystals,drops]) {
    if(mesh!==water) mesh.count=0;
    mesh.frustumCulled=false;
    root.add(mesh);
  }
  landscape.world.add(root);
  const cool = new THREE.Color(0x9161d9), bright = new THREE.Color(0xffcc64);
  const flash = new THREE.Color(), lit = new THREE.Color(2.2,1.6,0.82);
  const x=basics.V(), z=basics.V(), dir=basics.V(), side=basics.V(), sampleDir=basics.V();
  const key=(a,b)=>Math.min(a,b)*planet.cells.length+Math.max(a,b);
  const paths=new Map();
  let sites=[], waterCount=0, clock=0, active=[], wet=false, bank=false, landing=null;
  function setPoolData(poolIdx, phase, hitTime, degNorm) {
    const base = poolIdx * POOL_VERTS;
    for (let i = 0; i < POOL_VERTS; i++) data.setXYZ(base + i, phase, hitTime, degNorm);
  }
  function setPoolHit(poolIdx, hitTime, ix, iy, iz, iw) {
    const base = poolIdx * POOL_VERTS;
    for (let i = 0; i < POOL_VERTS; i++) {
      data.setY(base + i, hitTime);
      impact.setXYZW(base + i, ix, iy, iz, iw);
    }
  }
  function tint(s,amount) {
    for(let i=0;i<6;i++) crystals.setColorAt(s.index+i,
      flash.copy(i%3===0?bright:cool).lerp(lit,amount));
    crystals.instanceColor.needsUpdate=true;
  }
  function reset() {
    wet=bank=false;
    landing=null;
    drops.count=0;
    for(const s of sites) {
      s.inside=false;
      if(s.kind==='water') setPoolData(s.index, s.phase, -10, Math.min(1, s.degree / 6));
      else tint(s,0);
    }
    active=[];
    data.needsUpdate=true;
  }
  function place(seed,start) {
    sites=trailScore(planet,seed,start);
    paths.clear();
    waterCount=crystals.count=clock=0;
    for (const s of sites) {
      const k=key(s.a,s.b);
      if(!paths.has(k)) paths.set(k,[]);
      paths.get(k).push(s);
      const A=planet.cells[s.a].dir, B=planet.cells[s.b].dir;
      dir.copy(A).lerp(B,s.t).normalize();
      s.length=A.angleTo(B)*basics.R;
      z.copy(B).sub(A).projectOnPlane(dir).normalize();
      x.crossVectors(z,dir).normalize();
      const h=planet.heightAt(dir,planet.pathDist(dir));
      s.pos=dir.clone().multiplyScalar(h+0.016);
      dummy.quaternion.setFromRotationMatrix(basics.m4.makeBasis(x,z,dir));
      if (s.kind==='water' && waterCount < 140) {
        s.index=waterCount++;
        s.radius=Math.min(0.48,s.length*0.22);
        s.strike=s.pos.clone();
        s.normal=dir.clone(); s.x=x.clone(); s.z=z.clone();
        // Sample the actual terrain height across the corridor basin to find the true lowest depression
        const halfW = 0.62, halfL = s.radius;
        const base = s.index * POOL_VERTS;
        const heights = new Float32Array(POOL_VERTS);
        const dirs = new Array(POOL_VERTS);
        let minH = Infinity, vi = 0;
        for (let iy = 0; iy <= POOL_SEG; iy++) {
          const ly = (iy / POOL_SEG) * 2 - 1;
          for (let ix = 0; ix <= POOL_SEG; ix++) {
            const lx = (ix / POOL_SEG) * 2 - 1;
            const sd = sampleDir.copy(dir)
              .addScaledVector(x, (lx * halfW) / basics.R)
              .addScaledVector(z, (ly * halfL) / basics.R)
              .normalize().clone();
            const sh = planet.heightAt(sd, planet.pathDist(sd));
            heights[vi] = sh;
            dirs[vi] = sd;
            // Anchor the water level from the inner corridor floor (not outer bank walls)
            if (Math.abs(lx) <= 0.65 && Math.abs(ly) <= 0.65 && sh < minH) minH = sh;
            vi++;
          }
        }
        // True horizontal water surface filling 2.2cm above the lowest point in the corridor depression
        const waterLevel = minH + 0.022;
        vi = 0;
        for (let iy = 0; iy <= POOL_SEG; iy++) {
          const ly = (iy / POOL_SEG) * 2 - 1;
          for (let ix = 0; ix <= POOL_SEG; ix++) {
            const lx = (ix / POOL_SEG) * 2 - 1;
            const sd = dirs[vi];
            const sh = heights[vi];
            const depth = waterLevel - sh;
            // Level water surface where submerged; follow terrain + 5mm where damp soil rim climbs the bank
            const vh = depth > 0 ? waterLevel + 0.005 : sh + 0.005;
            wPos.setXYZ(base + vi, sd.x * vh, sd.y * vh, sd.z * vh);
            wNrm.setXYZ(base + vi, sd.x, sd.y, sd.z);
            wUv.setXY(base + vi, lx, ly);
            wDepth.setX(base + vi, depth);
            vi++;
          }
        }
        setPoolData(s.index, s.phase, -10, Math.min(1, s.degree / 6));
      } else if (s.kind==='ore') {
        s.index=crystals.count;
        const q=dummy.quaternion.clone();
        for (const sign of [-1,1]) for(let i=0;i<3;i++){
          side.copy(s.pos).addScaledVector(x,sign*(i===0?0.395:0.44)).addScaledVector(z,[0,-0.15,0.15][i]);
          const height=[0.58,0.39,0.27][i]*(sign===1?1:0.86);
          dummy.position.copy(side).addScaledVector(dir,height*0.55);
          dummy.quaternion.copy(q);
          dummy.rotateY(-sign*(i===0?0.17:0.41));
          dummy.rotateX((i-1)*0.22);
          dummy.scale.set(0.098,0.096,height);
          dummy.updateMatrix();
          crystals.setMatrixAt(crystals.count++,dummy.matrix);
        }
      }
    }
    water.geometry.setDrawRange(0, waterCount * POOL_IDX);
    wPos.needsUpdate=wNrm.needsUpdate=wUv.needsUpdate=wDepth.needsUpdate=data.needsUpdate=crystals.instanceMatrix.needsUpdate=true;
  }
  function update(dt,moving) {
    clock+=dt;
    water.material.uniforms.clock.value=clock;
    wet=bank=false;
    landing=null;
    const onPath=session.to>=0 ? paths.get(key(session.cur,session.to)) : null;
    for(const s of sites) {
      if(!onPath?.includes(s)) { s.inside=false; continue; }
      const t=session.cur===s.a?session.t:1-session.t;
      const d=Math.abs(t-s.t)*s.length;
      if(d>0.34) s.inside=false;
      if(s.kind==='water'){
        if(d<0.83)bank=true;
        if(d<s.radius*0.91)wet=true;
        if(d>Math.min(0.235,s.radius*0.71))continue;
      }else if(d>0.235)continue;
      if(!moving || s.inside) continue;
      s.inside=true;
      s.hit=clock;
      if(!active.includes(s)) active.push(s);
      if(s.kind==='water') {
        // Pool X points left on the original edge. Mirror both axes on return.
        const direction=session.cur===s.a?1:-1;
        const foot=-direction*alien.stance();
        const lateral=foot*0.042, along=(t-s.t)*s.length+direction*landingLead;
        s.strike.copy(s.pos).addScaledVector(s.x,lateral).addScaledVector(s.z,along);
        landing=s.strike;
        setPoolHit(s.index, clock, lateral/0.62, along/s.radius, direction*s.radius, foot);
        data.needsUpdate=impact.needsUpdate=true;
      }
      if (session.gameMode === 'exploration' && !session.surveyed && session.journey.length < 3) {
        session.lastNote = s.degree;
      }
      sound.AudioEngine.playTerrain(s.kind,s.degree,session.gameMode==='bloom');
    }
    drops.count=0;
    for(let i=active.length-1;i>=0;i--){
      const s=active[i],age=clock-s.hit;
      if(s.kind==='ore') tint(s,Math.max(0,1-age/0.85));
      if(age>=0.86){active.splice(i,1);continue;}
      if(s.kind!=='water'||basics.reduce||age>0.38) continue;
      const u=age/0.38;
      for(let j=0;j<8 && drops.count<24;j++){
        const a=j*2.4+s.phase;
        dummy.position.copy(s.strike).addScaledVector(s.x,Math.cos(a)*u*0.38)
          .addScaledVector(s.z,Math.sin(a)*u*0.27)
          .addScaledVector(s.normal,4*u*(1-u)*(0.1+0.05*(j%4)));
        dummy.scale.setScalar(1-u*0.75);
        dummy.updateMatrix();
        drops.setMatrixAt(drops.count++,dummy.matrix);
      }
    }
    if(drops.count) drops.instanceMatrix.needsUpdate=true;
  }
  function setNight(v) { water.material.uniforms.night.value = v; }
  return {root,place,update,reset,setNight,get landing(){return landing;},get wet(){return wet;},get bank(){return bank&&!wet;},get sites(){return sites;}};
}
