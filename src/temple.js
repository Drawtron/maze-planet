import * as THREE from 'three';

// A terminal chamber reached by crossing the last edge of the maze on foot.
export function createTemple({ basics, planet, landscape, graphics, session, gems, sound, scoring, controls, observatory, hud }) {
  const root = new THREE.Group();
  root.visible = false;
  landscape.world.add(root);

  const ELEV = 0.78; // Elevated temple summit height above the corridor floor
  const STEPS = 6;

  const rockBaseMat = new THREE.MeshStandardMaterial({ color: 0x261f36, flatShading: true, roughness: 0.90, metalness: 0.05 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3d3552, flatShading: true, roughness: 0.78, metalness: 0.08 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x2b243b, flatShading: true, roughness: 0.84, metalness: 0.06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x74698e, flatShading: true, roughness: 0.60, metalness: 0.14 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8a852, roughness: 0.34, metalness: 0.78 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x7ef2ff, emissive: 0x26c6da, emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.25 });
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb84d, emissiveIntensity: 0.3, roughness: 0.2 });

  // Volcano-style rocky temple hill / terraced stone mound anchored deeply into the planet surface
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.32, 0.72, 14), rockBaseMat);
  mound.position.y = 0.14;
  mound.receiveShadow = true;
  mound.castShadow = true;
  const pod1 = new THREE.Mesh(new THREE.CylinderGeometry(0.90, 1.04, 0.28, 16), darkStoneMat);
  pod1.position.y = 0.42;
  pod1.receiveShadow = true;
  pod1.castShadow = true;
  const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.90, 0.22, 16), stoneMat);
  pod2.position.y = 0.62;
  pod2.receiveShadow = true;
  pod2.castShadow = true;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.14, 16), trimMat);
  deck.position.y = ELEV - 0.05;
  deck.receiveShadow = true;
  const floorRune = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.52, 32).rotateX(-Math.PI / 2), runeMat);
  floorRune.position.y = ELEV + 0.025;
  root.add(mound, pod1, pod2, deck, floorRune);

  // Ceremonial 6-step stone staircase (deep 0.20 treads x gentle 0.13 rise so legs never clip risers)
  const stairStartZ = 1.62;
  const stairEndZ = 0.42;
  const stepDepth = (stairStartZ - stairEndZ) / STEPS;
  const stepRise = ELEV / STEPS;
  for (let i = 0; i < STEPS; i++) {
    const h = (i + 1) * stepRise;
    const z = stairStartZ - (i + 0.5) * stepDepth;
    const width = 0.68 - i * 0.014;
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(width, h + 0.28, stepDepth + 0.05),
      i % 2 === 0 ? trimMat : stoneMat
    );
    tread.position.set(0, h * 0.5 - 0.14, z);
    tread.receiveShadow = true;
    tread.castShadow = true;
    root.add(tread);
  }

  // Low stepped stone balustrades flanking the staircase + twin glowing lanterns at the path entrance
  const stairLen = Math.hypot(ELEV, stairStartZ - stairEndZ);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, stairLen + 0.06), darkStoneMat);
    rail.position.set(side * 0.38, ELEV * 0.48, (stairStartZ + stairEndZ) * 0.5);
    rail.rotation.x = Math.atan2(ELEV, stairStartZ - stairEndZ);
    rail.castShadow = true;
    root.add(rail);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.34, 8), stoneMat);
    post.position.set(side * 0.38, 0.12, stairStartZ + 0.04);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), lanternMat);
    orb.position.set(side * 0.38, 0.32, stairStartZ + 0.04);
    root.add(post, orb);
  }

  // Elevated sanctuary superstructure (columns, cornice, brass band, split dome, telescope, light shaft)
  const upper = new THREE.Group();
  upper.position.y = ELEV;
  root.add(upper);

  // 6 fluted temple columns arranged around the back/sides, leaving a wide 120° open front archway (+Z)
  const colGeo = new THREE.CylinderGeometry(0.055, 0.068, 1.15, 8);
  const capGeo = new THREE.CylinderGeometry(0.09, 0.065, 0.08, 8);
  const colAngles = [1.05, 1.85, 2.55, -2.55, -1.85, -1.05];
  for (const a of colAngles) {
    const cx = Math.sin(a) * 0.72, cz = Math.cos(a) * 0.72;
    const col = new THREE.Mesh(colGeo, stoneMat);
    col.position.set(cx, 0.58, cz);
    col.castShadow = true;
    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.set(cx, 1.16, cz);
    upper.add(col, cap);
  }

  const cornice = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.055, 8, 24), trimMat);
  cornice.rotation.x = Math.PI / 2;
  cornice.position.y = 1.20;
  const brassBand = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.022, 8, 24), brassMat);
  brassBand.rotation.x = Math.PI / 2;
  brassBand.position.y = 1.24;
  upper.add(cornice, brassBand);

  const domeGeoL = new THREE.SphereGeometry(0.72, 16, 10, 0.18, Math.PI - 0.36, 0, Math.PI * 0.48);
  const domeGeoR = new THREE.SphereGeometry(0.72, 16, 10, Math.PI + 0.18, Math.PI - 0.36, 0, Math.PI * 0.48);
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x2b2442, flatShading: true, roughness: 0.56, metalness: 0.32, side: THREE.DoubleSide });
  const domeL = new THREE.Mesh(domeGeoL, domeMat);
  const domeR = new THREE.Mesh(domeGeoR, domeMat);
  domeL.position.y = domeR.position.y = 1.20;
  upper.add(domeL, domeR);

  // Ancient Brass Telescope on a carved stone pedestal at the back of the elevated sanctuary (-Z)
  const telescopeGroup = new THREE.Group();
  telescopeGroup.position.set(0, 0.02, -0.34);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.56, 8), trimMat);
  ped.position.y = 0.28;
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 12, Math.PI), brassMat);
  cradle.position.y = 0.58;
  cradle.rotation.z = Math.PI;
  const tubePivot = new THREE.Group();
  tubePivot.position.set(0, 0.62, 0);
  tubePivot.rotation.x = -0.58;
  const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.050, 0.56, 12), brassMat);
  barrel1.rotation.x = Math.PI / 2;
  barrel1.position.z = -0.06;
  const barrel2 = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.070, 0.26, 12), brassMat);
  barrel2.rotation.x = Math.PI / 2;
  barrel2.position.z = -0.40;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 16), brassMat);
  ring1.position.z = -0.26;
  const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.14, 10), brassMat);
  eyepiece.rotation.x = Math.PI / 2;
  eyepiece.position.z = 0.27;
  const objective = new THREE.Mesh(new THREE.CircleGeometry(0.072, 16), lensMat);
  objective.position.z = -0.535;
  objective.rotation.y = Math.PI;
  tubePivot.add(barrel1, barrel2, ring1, eyepiece, objective);
  telescopeGroup.add(ped, cradle, tubePivot);
  upper.add(telescopeGroup);

  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0x7ef2ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.46, 1.9, 14, 1, true), shaftMat);
  shaft.position.set(0, 1.05, -0.14);
  upper.add(shaft);

  // The brass cups frame the telescope. Their stones use the staff's inlay colours.
  const offerings = gems.geodeCoreMats.map((material,i) => {
    const cup = new THREE.Group();
    cup.position.set((i-1)*0.31,0,i===1 ? -0.18 : -0.055);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.082,0.112,0.21,8),darkStoneMat);
    plinth.position.y=0.11;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.079,0.012,6,24),brassMat);
    rim.rotation.x=Math.PI/2;rim.position.y=0.225;
    cup.add(plinth,rim);upper.add(cup);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.078),material.clone());
    gem.visible=false;
    const light=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,8),
      new THREE.MeshBasicMaterial({color:material.color,transparent:true,opacity:0.13,
        blending:THREE.AdditiveBlending,depthWrite:false}));
    gem.add(light);upper.add(gem);
    return {gem,from:basics.V(),goal:cup.position.clone().setY(0.28)};
  });
  let offered=0, landed=0;
  function matchStone(gem,i){
    const mat=gems.geodeCoreMats[session.geodeOrder[i] ?? i];
    gem.material.copy(mat);
    gem.children[0].material.color.copy(mat.color);
  }
  function restoreOfferings(){
    offered=landed=session.awakened?3:0;
    for(const [i,{gem,goal}] of offerings.entries()){
      if(session.awakened)matchStone(gem,i);
      gem.position.copy(goal);gem.visible=!!session.awakened;
      gem.scale.set(1,1.3,1);
    }
  }
  function offer(t){
    offerings.forEach(({gem,from,goal},i)=>{
      const phase=(t-4.05-i*1.02)/0.88;
      if(phase<0||i<landed)return;
      if(i===offered){
        matchStone(gem,i);
        session.crystal.inlays[i].getWorldPosition(from);
        upper.worldToLocal(from);
        offered++;gem.visible=true;
      }
      const u=THREE.MathUtils.smoothstep(phase,0,1);
      gem.position.lerpVectors(from,goal,u);
      gem.position.y+=Math.sin(Math.PI*u)*0.32;
      const size=0.22+0.78*THREE.MathUtils.smoothstep(phase,0,0.45);
      gem.scale.set(size,size*1.3,size);
      gem.rotation.y=u*Math.PI*2;
      if(phase>=1){
        landed++;
        sound.AudioEngine.seatGeode(session.journey[i]??[1,3,5][i],i);
      }
    });
    if(landed===3 && !session.awakened){
      session.surveyMotif=sound.AudioEngine.surveyPhrase(session.journey);
      session.awakened=session.surveyed=true;
      session.surveyUnlockCount++;
      session.checkpoint(approachCell);
      hud.updateFlagsBadge();
      sound.AudioEngine.playSurveyResolution(session.surveyMotif);
    }
  }

  // Sanctuary state
  let cell = -1;         // Off-path ridge cell where the temple mound stands
  let approachCell = -1; // Path cell at the foot of the stairs (usually Resonance Stone / startCell)
  let faceDir = basics.V(0, 0, 1); // Tangent direction from approachCell up the stairs toward telescope (-Z)
  let state = 'idle'; // 'idle' | 'ascending' | 'lockedWait' | 'viewing' | 'descending'
  let ritualTime = 0;
  let climb = 0, climbPhase = 0, lastStepIdx = -1;
  let reverence = 0, prayer = 0, peer = 0;
  let riderLocalY = 0, riderLocalZ = 0;
  let hinted = false;
  const basis = new THREE.Matrix4();
  const tmpUp = basics.V(), tmpRight = basics.V(), tmpFwd = basics.V(), riderWorldPos = basics.V();

  function place(startCell) {
    state = 'idle';
    ritualTime = 0;
    climb = climbPhase = 0;
    lastStepIdx = -1;
    reverence = prayer = peer = 0;
    riderLocalY = riderLocalZ = 0;
    hinted = false;
    cell = -1;
    approachCell = startCell;

    restoreOfferings();
    cell=session.goal;
    if (planet.cells[cell].open.size!==1 || gems.geodes.some(g=>g.cell===cell))
      throw Error('An unobstructed Observatory terminus is required.');
    approachCell = [...planet.cells[cell].open][0];

    // Anchor the temple mound at the path-floor height of approachCell so the foot of the stairs
    // meets the corridor floor cleanly while the temple summit rises ELEV units above it.
    const p = planet.cells[cell].dir;
    const ap = planet.cells[approachCell].dir;
    const baseH = planet.heightAt(ap, 0);
    tmpUp.copy(p);
    tmpFwd.copy(ap).sub(p).projectOnPlane(tmpUp).normalize();
    tmpRight.crossVectors(tmpUp, tmpFwd).normalize();
    basis.makeBasis(tmpRight, tmpUp, tmpFwd);
    root.position.copy(p).multiplyScalar(baseH);
    root.quaternion.setFromRotationMatrix(basis);
    // Direction from approachCell toward the temple stairs (in approachCell's tangent plane)
    faceDir.copy(p).sub(ap).projectOnPlane(ap).normalize();
    root.visible = true;
  }

  function beginAscent() {
    if (state !== 'idle' || cell < 0 || session.cur!==approachCell || !session.hasStaff ||
        session.gameMode!=='exploration' || session.to>=0) return;
    if(gems.geodesCollected!==3){
      if(!hinted)scoring.showToast('Three geodes awaken the Observatory · '+gems.geodesCollected+'/3',2400);
      hinted=true;
      return;
    }
    document.body.classList.add('ascent');
    state = 'ascending';
    ritualTime = 0;
    lastStepIdx = -1;
    riderLocalY = 0;
    riderLocalZ = stairStartZ + 0.06;
    climb = 1;
    reverence = 1;
    prayer = peer = 0;
    controls.setAuto(false);
    session.queue = [];
    session.to = -1;
    session.t = 0;
    sound.AudioEngine.playStone(false);
    session.revisit = session.awakened;
  }

  function beginDescent() {
    if (state === 'idle' || state === 'descending') return;
    state = 'descending';
    ritualTime = 0;
    lastStepIdx = -1;
    prayer = peer = 0;
  }

  function leave() {
    if (state === 'viewing') {
      beginDescent();
    } else {
      state = 'idle';
      ritualTime = 0;
      climb = reverence = prayer = peer = 0;
    }
  }

  function cancelImmediate() {
    document.body.classList.remove('ascent');
    restoreOfferings();
    state = 'idle';
    ritualTime = 0;
    climb = reverence = prayer = peer = 0;
  }

  function positionRider(rider) {
    if (!root.visible || state === 'idle' || cell < 0) return;
    riderWorldPos.set(0, riderLocalY, riderLocalZ).applyQuaternion(root.quaternion).add(root.position);
    rider.position.copy(riderWorldPos);
    session.pos.copy(riderWorldPos);
    // Face up the stairs while ascending/praying/peering, and down the stairs while descending
    tmpUp.copy(planet.cells[cell].dir);
    tmpFwd.copy(planet.cells[approachCell].dir).sub(planet.cells[cell].dir).projectOnPlane(tmpUp).normalize();
    if (state !== 'descending') tmpFwd.negate();
    tmpRight.crossVectors(tmpUp, tmpFwd).normalize();
    basis.makeBasis(tmpRight, tmpUp, tmpFwd);
    rider.quaternion.setFromRotationMatrix(basis);
  }

  function update(dt, time) {
    const show = session.hasStaff && session.gameMode === 'exploration' && cell >= 0;
    root.visible = show;
    if (!show) {
      cancelImmediate();
      return;
    }

    const unlocked = session.awakened;
    const spread=unlocked?1:landed/6;
    domeL.position.x=-0.28*spread;domeR.position.x=0.28*spread;
    const pulse = unlocked ? (0.7 + 0.3 * Math.sin(time * 2.2)) : 0;
    lensMat.emissiveIntensity = unlocked ? 1.1 + 0.5 * pulse : 0.15;
    lanternMat.emissiveIntensity = unlocked ? 0.95 + 0.45 * pulse : 0.22;
    runeMat.opacity = unlocked ? 0.55 + 0.25 * pulse : 0.12;
    shaftMat.opacity = unlocked ? (state !== 'idle' ? 0.20 : 0.08 + 0.04 * pulse) : 0;

    // Gentle prompt when standing on the path right at the foot of the stairs
    const atFoot = session.cur === approachCell && session.to < 0;
    if (!atFoot) hinted = false;
    else if (state === 'idle' && !hinted) {
      hinted = true;
      scoring.showToast(gems.geodesCollected===3 ? 'Walk up the Observatory stairs' :
        'Three geodes awaken the Observatory · '+gems.geodesCollected+'/3', 2600);
    }

    if (state === 'ascending') {
      ritualTime += dt;
      const climbDur = 3.0;
      if (ritualTime < climbDur) {
        const u = ritualTime / climbDur;
        const exactStep = u * STEPS;
        const stepIdx = Math.min(STEPS - 1, Math.floor(exactStep));
        const frac = exactStep - stepIdx;
        // Lift foot UP to the next tread before advancing over the riser so neither foot clips
        const riseU = THREE.MathUtils.smoothstep(frac, 0.04, 0.60);
        const advU = THREE.MathUtils.smoothstep(frac, 0.22, 0.88);
        const treadStartZ = stairStartZ - stepIdx * stepDepth;
        const treadCenterZ = treadStartZ - stepDepth * 0.55;
        riderLocalY = (stepIdx + riseU) * stepRise + 0.045;
        riderLocalZ = THREE.MathUtils.lerp(stepIdx === 0 ? stairStartZ + 0.08 : treadStartZ + stepDepth * 0.45, treadCenterZ, advU);
        climb = 1;
        climbPhase = exactStep * Math.PI;
        reverence = 1;
        if (stepIdx !== lastStepIdx) {
          lastStepIdx = stepIdx;
          sound.AudioEngine.playFootstep('rock', stepIdx % 2 === 0);
        }
      } else {
        riderLocalY = ELEV + 0.025;
        riderLocalZ = THREE.MathUtils.lerp(riderLocalZ, 0.16, 1 - Math.exp(-dt * 6));
        climb = Math.max(0, climb - dt * 5);
        reverence = 1;
        const release=session.revisit?4.35:7.45;
        prayer=THREE.MathUtils.smoothstep(ritualTime,3.25,4.0)*
          (1-THREE.MathUtils.smoothstep(ritualTime,release,release+0.6));
        if(!session.revisit)offer(ritualTime);
        peer=THREE.MathUtils.smoothstep(ritualTime,release+0.4,release+1.4);
        if (ritualTime >= release+2.12 && session.awakened) {
          state = 'viewing';
          observatory.open();
        }
      }
      riderWorldPos.set(0, riderLocalY, riderLocalZ).applyQuaternion(root.quaternion).add(root.position);
    } else if (state === 'viewing') {
      riderLocalY = ELEV + 0.025;
      riderLocalZ = 0.16;
      climb = 0;
      reverence = 1;
      prayer = 0;
      peer = 1;
      riderWorldPos.set(0, riderLocalY, riderLocalZ).applyQuaternion(root.quaternion).add(root.position);
    } else if (state === 'descending') {
      ritualTime += dt;
      const descDur = 1.65;
      if (ritualTime < descDur) {
        const u = ritualTime / descDur;
        const exactStep = u * STEPS;
        const stepIdx = Math.min(STEPS - 1, Math.floor(exactStep));
        const frac = exactStep - stepIdx;
        // On descent, step forward OFF the tread first (0.0->0.55), THEN lower down (0.42->0.94)
        const advU = THREE.MathUtils.smoothstep(frac, 0.0, 0.55);
        const dropU = THREE.MathUtils.smoothstep(frac, 0.42, 0.94);
        const zFrom = stairEndZ + stepIdx * stepDepth;
        const zTo = zFrom + stepDepth;
        riderLocalY = Math.max(0, ELEV - (stepIdx + dropU) * stepRise) + 0.025;
        riderLocalZ = THREE.MathUtils.lerp(zFrom, zTo, advU);
        climb = 1;
        climbPhase = exactStep * Math.PI;
        reverence = 1;
        if (stepIdx !== lastStepIdx) {
          lastStepIdx = stepIdx;
          sound.AudioEngine.playFootstep('rock', stepIdx % 2 === 0);
        }
        riderWorldPos.set(0, riderLocalY, riderLocalZ).applyQuaternion(root.quaternion).add(root.position);
      } else {
        cancelImmediate();
      }
    }
  }

  return {
    root,
    place,
    update,
    beginAscent,
    leave,
    cancelImmediate,
    positionRider,
    get offered() {return offered;},
    get landed() {return landed;},
    get cell() { return cell; },
    get approachCell() { return approachCell; },
    get active() { return state !== 'idle'; },
    get state() { return state; },
    get climb() { return climb; },
    get climbPhase() { return climbPhase; },
    get reverence() { return reverence; },
    get prayer() { return prayer; },
    get peer() { return peer; },
    get faceDir() { return faceDir; },
    get riderWorldPos() { return riderWorldPos; }
  };
}
