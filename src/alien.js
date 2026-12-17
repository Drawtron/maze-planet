import {createGait} from './gait.js';
import {dressTraveller, travellerScale} from './traveller.js';
import * as THREE from 'three';

export function initAlien({ alien, sound, planet, graphics, textures, gems, dust, tracks, session, landscape }) {
  // ---------- ORGANIC ALIEN CHARACTER (Skin Texture, Eyestalks, Mouth + 4-Segment Floppy Tongue) ----------
  const rider = new THREE.Group();
  {
    const skinMat = new THREE.MeshStandardMaterial({
      map: textures.pbr.skinDiff,
      normalMap: textures.pbr.skinNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.46,
      metalness: 0.06
    });
    const deepSkinMat = new THREE.MeshStandardMaterial({
      map: textures.pbr.skinDiff,
      normalMap: textures.pbr.skinNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x8cb8e8,
      roughness: 0.50,
      metalness: 0.06
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      map: textures.pbr.skinDiff,
      normalMap: textures.pbr.skinNorm,
      normalScale: new THREE.Vector2(0.6, 0.6),
      color: 0xc2d8ff,
      roughness: 0.44,
      metalness: 0.04
    });
    const harnessMat = new THREE.MeshStandardMaterial({ color: 0x1e1736, roughness: 0.44, metalness: 0.24 });
    const bioNodeMat = new THREE.MeshStandardMaterial({ color: 0x52ffd8, emissive: 0x1cc8a8, emissiveIntensity: 1.1, roughness: 0.22 });
    const mouthCavityMat = new THREE.MeshStandardMaterial({ color: 0x450b2a, roughness: 0.72, metalness: 0.05 });
    const lipMat = new THREE.MeshStandardMaterial({ color: 0x567ab8, roughness: 0.42, metalness: 0.06 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xff5a8a, emissive: 0x3b0818, emissiveIntensity: 0.25, roughness: 0.22, metalness: 0.05 });
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.14, metalness: 0.05 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0xffb830, emissive: 0x8c4400, emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.15 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x07080e, roughness: 0.08, metalness: 0.2 });

    const sph = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    const cap = (r, l, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 12), mat);

    // Soft contact shadow decal beneath feet
    const shadowDecal = new THREE.Mesh(
      new THREE.CircleGeometry(0.30, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x090414, transparent: true, opacity: 0.44, depthWrite: false })
    );
    shadowDecal.position.y = 0.02;
    rider.add(shadowDecal);

    const pelvisGroup = new THREE.Group();
    pelvisGroup.position.y = 0.56;
    rider.add(pelvisGroup);

    const pelvis = sph(0.095, deepSkinMat);
    pelvis.scale.set(1.06, 0.88, 0.94);
    pelvisGroup.add(pelvis);

    // Articulated Legs with overlapping hip, knee, ankle spheres & 2-toed webbed/padded feet
    const legs = [-0.074, 0.074].map(x => {
      const hip = new THREE.Group(); hip.position.set(x, -0.02, 0);
      hip.add(sph(0.050, deepSkinMat));
      const thigh = cap(0.040, 0.20, deepSkinMat); thigh.position.y = -0.125; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.245;
      knee.add(sph(0.044, skinMat));
      const shin = cap(0.032, 0.21, skinMat); shin.position.y = -0.125; knee.add(shin);
      const ankle = new THREE.Group(); ankle.position.y = -0.245;
      ankle.add(sph(0.036, skinMat));
      const footPad = sph(0.048, deepSkinMat);
      footPad.scale.set(0.92, 0.42, 1.45); footPad.position.set(0, -0.022, 0.036); ankle.add(footPad);
      [-0.024, 0.024].forEach(tx => {
        const toe = cap(0.017, 0.042, skinMat); toe.rotation.x = Math.PI / 2;
        toe.position.set(tx, -0.024, 0.098); ankle.add(toe);
      });
      // Webbing between toes
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.048), bellyMat);
      web.position.set(0, -0.028, 0.088); ankle.add(web);
      knee.add(ankle); hip.add(knee); pelvisGroup.add(hip);
      return { hip, knee, ankle };
    });

    // Organic pot-bellied/ribbed torso connected via waist sphere
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.06;
    torsoGroup.add(sph(0.082, skinMat));
    const torso = cap(0.094, 0.26, skinMat); torso.position.y = 0.16; torso.scale.set(1.04, 1.0, 0.88);
    torsoGroup.add(torso);
    const belly = sph(0.088, bellyMat); belly.position.set(0, 0.11, 0.032); belly.scale.set(0.95, 1.08, 0.85);
    torsoGroup.add(belly);

    // Subtle dark-indigo explorer chest strap/harness + glowing bio-crystal node
    for (let r = 0; r < 2; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.088 - r * 0.004, 0.013, 8, 18), harnessMat);
      rib.rotation.x = Math.PI / 2; rib.scale.set(1.08, 0.92, 1); rib.position.y = 0.12 + r * 0.095;
      torsoGroup.add(rib);
    }
    const chestNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.030, 0), bioNodeMat);
    chestNode.position.set(0, 0.18, 0.133); torsoGroup.add(chestNode);


    // Rounded profiles overlap at the pivot so the elbow stays filled when bent.
    function limb(profile,side,bow,depth) {
      const shape = new THREE.LatheGeometry(profile.map(([y,r])=>new THREE.Vector2(r,y)),16);
      const p = shape.attributes.position;
      for(let i=0;i<p.count;i++){
        const t = THREE.MathUtils.clamp(-p.getY(i)/0.26,0,1);
        const arc = Math.sin(Math.PI*t);
        p.setX(i,p.getX(i)*(0.94-0.08*arc)+side*bow*arc);
        p.setZ(i,p.getZ(i)+depth*arc);
      }
      shape.computeVertexNormals();
      return new THREE.Mesh(shape,skinMat);
    }
    // Articulated arms with a soft upper arm and a tapered, slightly bowed forearm.
    const arms = [-0.132, 0.132].map(x => {
      const shoulder = new THREE.Group(); shoulder.position.set(x, 0.29, 0);
      shoulder.add(sph(0.048, skinMat));
      const side = Math.sign(x);
      shoulder.add(limb([[-0.301,0],[-0.296,0.018],[-0.284,0.029],[-0.27,0.033],
        [-0.247,0.032],[-0.222,0.036],[-0.18,0.045],[-0.13,0.047],[-0.07,0.041],[0,0.04]],side,0.009,0.012));
      const elbow = new THREE.Group(); elbow.position.y = -0.27;
      elbow.add(limb([[-0.269,0.018],[-0.248,0.022],[-0.22,0.021],[-0.19,0.024],
        [-0.15,0.03],[-0.112,0.038],[-0.081,0.042],[-0.052,0.041],[-0.021,0.035],
        [0,0.033],[0.015,0.029],[0.028,0.017],[0.033,0]],side,0.014,-0.009));
      const wrist = new THREE.Group(); wrist.position.y = -0.26;
      wrist.add(sph(0.024, skinMat));
      const palm = sph(0.033, skinMat); palm.scale.set(0.95, 1.18, 0.58); palm.position.y = -0.026; wrist.add(palm);
      // Three long slender articulated fingers (outer, long middle, inner) + opposing thumb
      const fingers = [
        { x: -0.024, len: 0.052, splay: 0.14 },
        { x: 0,      len: 0.062, splay: 0.0 },
        { x: 0.024,  len: 0.050, splay: -0.14 }
      ].map(f => {
        const base = new THREE.Group();
        base.position.set(f.x, -0.052, 0.008);
        base.rotation.z = f.splay;
        const prox = cap(0.0085, f.len * 0.54, skinMat);
        prox.position.y = -f.len * 0.30;
        base.add(prox);
        const tip = new THREE.Group();
        tip.position.y = -f.len * 0.58;
        const dist = cap(0.0070, f.len * 0.44, skinMat);
        dist.position.y = -f.len * 0.24;
        tip.add(dist);
        base.add(tip);
        wrist.add(base);
        return { base, tip };
      });
      const thumb = new THREE.Group();
      thumb.position.set(-side * 0.028, -0.028, 0.018);
      thumb.rotation.set(0.25, 0, -side * 0.55);
      const thumbSeg = cap(0.0085, 0.036, skinMat);
      thumbSeg.position.y = -0.022;
      thumb.add(thumbSeg);
      wrist.add(thumb);
      elbow.add(wrist); shoulder.add(elbow); torsoGroup.add(shoulder);
      return { shoulder, elbow, wrist, fingers, thumb, side: x < 0 ? -1 : 1 };
    });

    // Neck & Sculpted Domed Head
    const neckGroup = new THREE.Group(); neckGroup.position.y = 0.34;
    neckGroup.add(sph(0.044, skinMat));
    const neck = cap(0.034, 0.10, skinMat); neck.position.y = 0.055; neckGroup.add(neck);
    torsoGroup.add(neckGroup);

    const head = new THREE.Group(); head.position.y = 0.12;
    head.add(sph(0.044, skinMat));
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 16), skinMat);
    skull.scale.set(1.06, 1.48, 1.14); skull.position.set(0, 0.15, -0.02); skull.rotation.x = -0.15;
    const upperFace = sph(0.092, skinMat);
    upperFace.scale.set(1.08, 0.72, 1.05); upperFace.position.set(0, 0.115, 0.048);
    const upperLip = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 8, 16, Math.PI), lipMat);
    upperLip.position.set(0, 0.072, 0.115); upperLip.rotation.z = 0; upperLip.rotation.x = 0.25;
    const mouthCavity = sph(0.056, mouthCavityMat);
    mouthCavity.scale.set(1.05, 0.85, 0.9); mouthCavity.position.set(0, 0.058, 0.092);
    head.add(skull, upperFace, upperLip, mouthCavity);

    // Hinged Lower Jaw + Long 4-Segment Floppy Glossy Pink-Coral Tongue
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, 0.052, 0.068);
    const lowerJaw = sph(0.066, bellyMat);
    lowerJaw.scale.set(1.05, 0.56, 1.18); lowerJaw.position.set(0, -0.024, 0.034);
    const lowerLip = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI), lipMat);
    lowerLip.position.set(0, -0.004, 0.048); lowerLip.rotation.z = Math.PI; lowerLip.rotation.x = -0.2;
    jawGroup.add(lowerJaw, lowerLip);

    // 4-segment tapered floppy tongue anchored inside the mouth
    const tongueSegs = [];
    let tParent = jawGroup;
    const tLengths = [0.068, 0.065, 0.062, 0.056];
    const tRadii = [0.024, 0.021, 0.017, 0.013];
    for (let s = 0; s < 4; s++) {
      const piv = new THREE.Group();
      if (s === 0) piv.position.set(0, 0.006, 0.042);
      else piv.position.set(0, 0, tLengths[s - 1]);
      const segMesh = cap(tRadii[s], tLengths[s] * 0.72, tongueMat);
      segMesh.rotation.x = Math.PI / 2;
      segMesh.scale.set(1.15, 1.0, 0.62);
      segMesh.position.z = tLengths[s] * 0.5;
      piv.add(segMesh);
      tParent.add(piv);
      tongueSegs.push(piv);
      tParent = piv;
    }
    head.add(jawGroup);

    // TWO Long Organic Articulated Eyestalks (2 segments + fleshy eye-socket + glossy eyeball + blinking eyelids)
    const eyestalks = [-0.052, 0.052].map(x => {
      const side = x < 0 ? -1 : 1;
      const basePiv = new THREE.Group();
      basePiv.position.set(x, 0.25, 0.035);
      basePiv.add(sph(0.024, skinMat));
      const stalk1 = cap(0.016, 0.14, skinMat);
      stalk1.position.y = 0.075; stalk1.rotation.z = -side * 0.18;
      basePiv.add(stalk1);

      const midPiv = new THREE.Group();
      midPiv.position.set(side * 0.026, 0.145, 0.012);
      midPiv.add(sph(0.020, skinMat));
      const stalk2 = cap(0.014, 0.13, skinMat);
      stalk2.position.y = 0.07; stalk2.rotation.z = -side * 0.22;
      midPiv.add(stalk2);

      // Bulbous fleshy eye socket + large glossy eyeball + animated eyelids
      const eyeHead = new THREE.Group();
      eyeHead.position.set(side * 0.032, 0.14, 0.018);
      const socket = sph(0.052, skinMat); socket.position.z = -0.01;
      const eyeball = sph(0.046, scleraMat); eyeball.position.z = 0.008;
      const iris = sph(0.028, irisMat); iris.scale.set(1, 1, 0.55); iris.position.z = 0.039;
      const pupil = sph(0.016, pupilMat); pupil.scale.set(1, 1, 0.45); pupil.position.z = 0.048;
      const catchlight = sph(0.008, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      catchlight.position.set(0.012, 0.014, 0.052);

      const upperLid = new THREE.Mesh(new THREE.SphereGeometry(0.049, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), skinMat);
      upperLid.position.z = 0.008; upperLid.rotation.x = -1.25;
      const lowerLid = new THREE.Mesh(new THREE.SphereGeometry(0.049, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), skinMat);
      lowerLid.position.z = 0.008; lowerLid.rotation.x = 1.25;

      eyeHead.add(socket, eyeball, iris, pupil, catchlight, upperLid, lowerLid);
      midPiv.add(eyeHead);
      basePiv.add(midPiv);
      head.add(basePiv);
      return { basePiv, midPiv, eyeHead, upperLid, lowerLid, iris, side, angleZ: 0, velZ: 0, angleX: 0, velX: 0 };
    });

    const powerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x52f2ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    powerRing.position.y = 0.06;
    powerRing.visible = false;
    rider.add(powerRing);

    const {sway,bag}=dressTraveller(head,torsoGroup,arms,legs);
    neckGroup.add(head);
    pelvisGroup.add(torsoGroup);
    rider.traverse(o => { if (o.isMesh && o !== shadowDecal && o !== powerRing) o.castShadow = true; });
    rider.userData = {
      shadowDecal, pelvisGroup, torsoGroup, neckGroup, legs, arms, head, jawGroup,
      tongueSegs, eyestalks, bag, sway, chestNode, bioNodeMat, powerRing
    };
    rider.scale.setScalar(1.16 * travellerScale);
  }
  graphics.scene.add(rider);

  const gait=createGait(rider,session,landscape,sound,tracks,planet);
  let phase = 0, walkBlend = 0, blinkTimer = 2.4, blinkProg = 0, prevSinPhase = 0, idleTime = 0;
  function animateAlien(dt, time, moving, turnRate, speedMult, bounceMult, h, xAxis, volcProx) {
    // Organic Alien Animation
    const U = rider.userData;

    // Reverent Sanctuary Pose inside the Observatory Temple (Solemn Stair Ascent -> Reverence -> Prayer -> Telescope)
    const rev = session.temple?.reverence || 0;
    if (rev > 0.01) {
      gait.reset();
      const cl = session.temple.climb || 0;
      const clPh = session.temple.climbPhase || 0;
      const pr = session.temple.prayer || 0;
      const pe = session.temple.peer || 0;
      const breath = Math.sin(time * 1.35) * 0.008;

      if (cl > 0.02) {
        // Solemn, deliberate alternating stair-stepping gait (clear knee lift + back-leg push-off + weight shift)
        const stepSin = Math.sin(clPh);
        const stepCos = Math.cos(clPh);
        const stepLift = Math.abs(stepSin);
        U.pelvisGroup.position.x = -stepSin * 0.032;
        U.pelvisGroup.position.y = 0.56 + stepLift * 0.024 + breath;
        U.pelvisGroup.rotation.set(0.04, stepSin * 0.08, stepSin * 0.06);
        U.torsoGroup.rotation.set(0.13 + stepLift * 0.04, -stepSin * 0.07, -stepSin * 0.04);
        U.chestNode.rotation.y = time * 0.55;
        U.sway(time, 0, 0);

        U.legs.forEach((lg, i) => {
          const s = i === 0 ? stepSin : -stepSin;
          const c = i === 0 ? stepCos : -stepCos;
          const swing = Math.max(0, s);         // Leg actively lifting UP to the next tread
          const push = Math.max(0, -s);         // Trailing leg extending behind to push body up
          const reach = Math.max(0, -c) * swing;
          lg.hip.rotation.set(-swing * 0.96 - reach * 0.20 + push * 0.34, 0, 0);
          lg.knee.rotation.set(swing * 1.38 + push * 0.16, 0, 0);
          lg.ankle.rotation.set(-swing * 0.44 + push * 0.26, 0, 0);
        });

        // Arms held calmly and respectfully low/inward (no waving)
        U.arms.forEach(ar => {
          const s = ar.side;
          ar.shoulder.rotation.set(-0.22, s * 0.14, s * 0.04);
          ar.elbow.rotation.set(-0.62, 0, s * 0.24);
          ar.wrist.rotation.set(0, 0, s * 0.10);
        });

        // Calm gaze slightly lifted toward the elevated sanctuary ahead
        U.head.rotation.set(-0.10, 0, 0);
      } else {
        // Calm kneeling/settled pelvis & legs (no sporadic hops or sway)
        U.pelvisGroup.position.x = 0;
        U.pelvisGroup.position.y = 0.56 - pr * 0.13 - pe * 0.04 + breath;
        U.pelvisGroup.rotation.set(0, 0, 0);
        U.torsoGroup.rotation.set(0.06 + pr * 0.22 + pe * 0.28 + breath * 1.4, 0, 0);
        U.chestNode.rotation.y = time * 0.55;
        U.sway(time, 0, 0);

        U.legs.forEach(lg => {
          lg.hip.rotation.set(-pr * 0.62 - pe * 0.18, 0, 0);
          lg.knee.rotation.set(pr * 1.15 + pe * 0.34, 0, 0);
          lg.ankle.rotation.set(-pr * 0.52 - pe * 0.16, 0, 0);
        });

        // Both hands brought together inward at heart-center in a prayer-like posture,
        // then gently lifting to steady the ancient telescope
        U.arms.forEach(ar => {
          const s = ar.side;
          ar.shoulder.rotation.set(
            -0.30 - pr * 0.58 - pe * 0.44,
            -s * (pr * 0.36 + pe * 0.14),
            -s * (0.08 + pr * 0.28 + pe * 0.12)
          );
          ar.elbow.rotation.set(
            -0.45 - pr * 1.15 - pe * 0.90,
            0,
            -s * (0.14 + pr * 0.52 + pe * 0.20)
          );
          ar.wrist.rotation.set(0, 0, -s * (pr * 0.22));
        });

        // Head bows softly in prayer, then lifts to peer into the telescope eyepiece
        U.head.rotation.set(-0.04 + pr * 0.36 - pe * 0.26, 0, 0);
      }

      // Mouth peacefully closed; floppy tongue completely tucked away
      U.jawGroup.rotation.x = 0;
      U.tongueSegs.forEach((seg, s) => {
        if (s === 0) seg.position.z = 0;
        seg.rotation.set(0, 0, 0);
      });

      // Eyestalks calm and converge forward; eyelids soften in prayer, open in awe at the eyepiece
      U.eyestalks.forEach(es => {
        es.velZ = es.velX = 0;
        es.angleZ += (-es.side * (0.12 + pe * 0.10) - es.angleZ) * (1 - Math.exp(-dt * 8));
        es.angleX += ((pr * 0.22 - pe * 0.30 - cl * 0.08) - es.angleX) * (1 - Math.exp(-dt * 8));
        es.basePiv.rotation.set(es.angleX * 0.6, 0, es.angleZ * 0.6);
        es.midPiv.rotation.set(es.angleX * 0.55, 0, es.angleZ * 0.55);
        es.upperLid.rotation.x = -1.25 + pr * 0.88 + pe * 0.10;
        es.lowerLid.rotation.x = 1.25 - pr * 0.82 - pe * 0.10;
      });
      return;
    }
    walkBlend += ((moving ? 1 : 0) - walkBlend) * (1 - Math.exp(-dt * 7.5));
    const wb = walkBlend, idleB = 1 - wb;
    const celB = session.celebrate > 0 ? Math.min(1, session.celebrate * 2.5) : 0;
    const gCelB = session.geodeCelebrate > 0 ? Math.min(1, session.geodeCelebrate * 2.5) : 0;
    if (!moving && session.celebrate <= 0) idleTime += dt; else idleTime = 0;

    phase += moving ? dt * 8.2 * speedMult : 0;
    const sP = Math.sin(phase), cP = Math.cos(phase);
    if (!session.hasStaff && moving && ((prevSinPhase <= 0 && sP > 0) || (prevSinPhase >= 0 && sP < 0))) {
      sound.AudioEngine.playFootstep('dust',sP>0);
    }
    prevSinPhase = sP;

    const aheadNrm = session.nrm.clone().addScaledVector(session.fwd, 0.03).normalize();
    const slopeDelta = planet.heightAt(aheadNrm, planet.pathDist(aheadNrm)) - h;
    const slopeLean = Math.max(-0.22, Math.min(0.22, slopeDelta * 1.4)) * wb;

    if(session.hasStaff && !celB && !gCelB){
      gait.update(dt,moving,turnRate,slopeLean,bounceMult,time);
      U.sway(time,phase,wb);
      U.chestNode.rotation.y=time*1.5;
    }else{
      gait.reset();
      const doubleBounce = Math.abs(sP) * 0.072 * wb * bounceMult;
      const celHop = celB > 0 ? Math.abs(Math.sin(session.celebrate * 8.5)) * 0.36 * celB : 0;
      const gHop = gCelB > 0 ? Math.sin((1 - session.geodeCelebrate / 0.9) * Math.PI) * 0.28 : 0;
      const gSpin = gCelB > 0 ? (1 - session.geodeCelebrate / 0.9) * Math.PI * 2 : 0;
      U.pelvisGroup.position.y = 0.56 + doubleBounce + celHop + gHop + Math.sin(time * 2.2) * 0.012 * idleB;
      U.pelvisGroup.rotation.z = (-sP * 0.14 * wb) + Math.sin(time * 1.1) * 0.03 * idleB;
      U.pelvisGroup.rotation.y = (cP * 0.10 * wb) + gSpin;

      U.torsoGroup.rotation.y = -cP * 0.16 * wb;
      U.torsoGroup.rotation.x = 0.09 * wb + slopeLean + Math.sin(time * 2.2) * 0.02 * idleB;
      U.sway(time,phase,wb);
      U.chestNode.rotation.y = time * 1.5;

      // High-knee goofy prance & floppy ankles
      U.legs.forEach((lg, i) => {
        const s = i === 0 ? sP : -sP;
        const lift = Math.max(0, s);
        lg.hip.rotation.x = (-s * 0.74 * wb) + (celB * (i ? -0.35 : 0.35) * Math.sin(session.celebrate * 8.5));
        lg.knee.rotation.x = (lift * 0.96 * wb) + (celB * 0.25);
        lg.ankle.rotation.x = (-lift * 0.45 * wb) + (Math.max(0, -s) * 0.28 * wb);
      });

    }

    // Resting arms when stationary; staff-planting stride on left arm when holding staff
    U.arms.forEach((ar, i) => {
      if (i === 0 && session.hasStaff) {
        // Plant staff forward in counter-phase to stride, pivot back as body paces past it
        const staffSwing = cP * wb;
        const staffPlant = Math.max(0, Math.sin(phase - 0.35)) * wb;
        ar.shoulder.rotation.set(
          -0.38 - staffSwing * 0.44,
          0.12 * wb,
          -0.42 - staffPlant * 0.08
        );
        ar.elbow.rotation.set(-1.18 + staffSwing * 0.34, 0, -0.18);
        ar.wrist.rotation.set(0.18 + staffSwing * 0.22, 0, 0.06);
        // Wrap all three long fingers cleanly around the outside surface of the slender cane
        ar.fingers.forEach((f, fi) => {
          f.base.rotation.x = 1.24 + fi * 0.05;
          f.tip.rotation.x = 1.38;
        });
        ar.thumb.rotation.set(0.75, 0, -ar.side * 0.24);
        return;
      }
      ar.elbow.rotation.x = 0;
      const wave = Math.sin(phase * 1.45 + i * 2.1);
      const celWave = Math.sin(time * 16 + i * 2.4);
      const active = Math.max(wb, celB);
      ar.shoulder.rotation.z = ar.side * (0.12 * (1 - active) + (2.78 + wave * 0.34) * wb + (2.88 + celWave * 0.35) * celB * (1 - wb));
      ar.shoulder.rotation.x = (-0.18 * wb) + Math.cos(phase * 1.45 + i * 2.1) * 0.24 * wb;
      ar.elbow.rotation.z = ar.side * (0.14 * (1 - active) + (0.28 + Math.sin(phase * 1.45 + i * 2.1 - 0.7) * 0.45) * active);
      ar.wrist.rotation.z = ar.side * Math.sin(phase * 1.45 + i * 2.1 - 1.3) * 0.55 * active;
      ar.fingers.forEach(f => {
        f.base.rotation.x = 0.22 + 0.14 * active;
        f.tip.rotation.x = 0.24 + 0.12 * active;
      });
      ar.thumb.rotation.x = 0.25;
    });
    session.staffStride = { phase, wb };

    // Head bob, curious idle tilts, nervous volcano glance

    let volcGlanceY = 0;
    if (volcProx > 0.32 && moving) {
      const toVolc = planet.volcDir.clone().sub(session.nrm).projectOnPlane(session.nrm).normalize();
      volcGlanceY = Math.max(-0.55, Math.min(0.55, toVolc.dot(xAxis) * 0.85)) * ((volcProx - 0.32) / 0.68);
    }
    const curious = idleTime > 3.0 ? Math.min(1, (idleTime - 3.0) * 0.6) : 0;
    const seekGlance = !session.hasStaff ? (session.staffLookX || 0) * 0.42 : 0;
    const sniff = session.discovering ? Math.sin(Math.min(1, (session.discoverAge || 0) / 1.1) * Math.PI) : 0;
    U.head.rotation.x = -0.13 + sniff * 0.28 + Math.sin(phase * 2 - 0.55) * 0.08 * wb - 0.08 * wb + curious * Math.max(0, Math.sin(time * 0.85)) * -0.20;
    U.head.rotation.z = Math.sin(phase - 0.5) * 0.15 * wb + curious * Math.sin(time * 1.35) * 0.25 + celB * Math.sin(time * 18) * 0.22;
    U.head.rotation.y = Math.sin(time * 0.75) * 0.34 * idleB + cP * 0.12 * wb + volcGlanceY + seekGlance;

    // Expressive hinged jaw & 4-segment floppy tongue physics
    const idleLick = Math.max(0, Math.sin(time * 1.4) - 0.72) / 0.28;
    const mouthOpen = Math.min(1, wb * 0.85 + celB * 0.95 + idleLick * 0.32 + sniff * 0.55 + 0.16);
    const gulp = dust.pickupAge < 1 ? Math.sin(dust.pickupAge * Math.PI) : 0;
    U.jawGroup.rotation.x = mouthOpen * 0.55 + gulp * 0.35;
    const tongueOut = Math.min(1, wb * 0.95 + celB * 1.0 + idleLick * 0.45 + sniff * 0.75 + 0.18);
    U.tongueSegs.forEach((seg, s) => {
      if (s === 0) {
        seg.position.z = 0.015 + tongueOut * 0.048;
        seg.rotation.x = 0.28 * tongueOut + Math.sin(phase * 2 - 0.3) * 0.18 * wb;
        seg.rotation.y = Math.sin(phase * 1.6) * 0.36 * wb + Math.sin(time * 9) * 0.22 * idleLick + celB * Math.sin(time * 18) * 0.42;
      } else {
        const lag = s * 0.65;
        seg.rotation.x = (0.18 + Math.sin(phase * 2.2 - lag) * 0.26) * wb + Math.sin(time * 14 - lag) * 0.24 * celB + (idleLick * 0.15 - 0.06) * idleB;
        seg.rotation.y = Math.sin(phase * 1.6 - lag) * (0.34 + s * 0.12) * wb + Math.sin(time * 18 - lag) * 0.35 * celB + Math.sin(time * 11 - lag) * 0.25 * idleLick;
      }
    });

    // Articulated Eyestalks (spring-physics sway, turn lean, volcano surprise, blinking eyelids)
    blinkTimer -= dt;
    if (blinkTimer <= 0) { blinkProg = 1; blinkTimer = 2.0 + Math.random() * 2.8; }
    if (blinkProg > 0) blinkProg = Math.max(0, blinkProg - dt * 7.5);
    const blinkAmt = Math.sin(blinkProg * Math.PI);
    const surprised = volcProx > 0.42 ? (volcProx - 0.42) / 0.58 : 0;

    U.eyestalks.forEach((es, i) => {
      const tgtZ = (Math.sin(phase - 0.7 + i * 0.55) * 0.28 * wb) + (turnRate * 0.28) + (Math.sin(time * 2.2 + i * 1.6) * 0.10 * idleB) + (celB * Math.sin(time * 16 + i) * 0.34) + (es.side * surprised * 0.26);
      const tgtX = (-0.18 * wb) + (Math.cos(phase * 2 - 0.6) * 0.18 * wb) + (Math.cos(time * 1.7 + i) * 0.08 * idleB);
      es.velZ += (tgtZ - es.angleZ) * 85 * dt; es.velZ *= Math.exp(-7.5 * dt); es.angleZ += es.velZ * dt;
      es.velX += (tgtX + gulp * 0.42 - es.angleX) * 85 * dt; es.velX *= Math.exp(-7.5 * dt); es.angleX += es.velX * dt;
      es.basePiv.rotation.z = es.angleZ * 0.6;
      es.basePiv.rotation.x = es.angleX * 0.6;
      es.midPiv.rotation.z = es.angleZ * 0.55;
      es.midPiv.rotation.x = es.angleX * 0.55;
      // Eyelids close during blink, open extra wide when surprised
      es.upperLid.rotation.x = -1.25 - surprised * 0.22 + blinkAmt * 1.25;
      es.lowerLid.rotation.x = 1.25 + surprised * 0.22 - blinkAmt * 1.25;
    });

  }

  Object.assign(alien, { rider, animateAlien, stance:gait.nextSide, resetGait:gait.reset });
}
