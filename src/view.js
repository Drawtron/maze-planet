import * as THREE from 'three';

export function initView({ view, basics, graphics, shaders, scoring, pursuit, session, controls }) {
  const tmpWant = basics.V(), tmpLook = basics.V(), tmpRight = basics.V(), tmpBankUp = basics.V();

  function updateView(dt, moving, turnRate) {
    // Camera with drag-to-orbit decay & subtle chase-cam corner banking
    const k = controls.snapCamera ? 1 : 1 - Math.exp(-dt * (controls.arcade ? 7 : session.chase ? 4.2 : 2.4));
    session.reveal = Math.max(0, session.reveal - dt);
    controls.snapCamera = false;
    session.camUp.projectOnPlane(session.nrm).normalize();
    if (session.chase) session.camUp.lerp(session.fwd, k).normalize();

    if (session.orbitIdle > 0 && !moving) session.orbitIdle -= dt;
    else if (controls.activePtrs.size === 0) {
      session.orbitYaw *= Math.exp(-dt * 2.2);
      session.orbitPitch *= Math.exp(-dt * 2.2);
    }

    if (session.temple?.active && session.gameMode === 'exploration') {
      // Intimate sanctuary framing rising with the traveller up the stairs through the open archway
      const f = session.temple.faceDir;
      const side = tmpRight.crossVectors(session.nrm, f).normalize();
      const pe = session.temple.peer || 0;
      const cl = session.temple.climb || 0;
      const anchor = session.temple.riderWorldPos;
      tmpWant.copy(anchor)
        .addScaledVector(session.nrm, 1.18 + cl * 0.32 - pe * 0.22)
        .addScaledVector(f, -2.05 - cl * 0.35 + pe * 0.55)
        .addScaledVector(side, 0.62 + cl * 0.18 - pe * 0.26);
      tmpLook.copy(anchor)
        .addScaledVector(session.nrm, 0.60 + pe * 0.14)
        .addScaledVector(f, 0.32 + pe * 0.34);
      // Draw close beneath the cornice so the traveller and the three cups stay in frame.
      if(cl<0.1 && session.temple.state==='ascending'){
        const root=session.temple.root;
        tmpWant.set(0.36,1.63,1.43).applyQuaternion(root.quaternion).add(root.position);
        tmpLook.set(0,1.12,-0.05).applyQuaternion(root.quaternion).add(root.position);
      }
      const tk = 1 - Math.exp(-dt * 4.5);
      session.look.lerp(tmpLook, tk);
      session.camPos.lerp(tmpWant, tk);
      session.chaseBank *= Math.exp(-dt * 6);
    } else if (controls.arcade) {
      // Stable screen axes through corners. Look ahead gently along the path.
      let danger = 0;
      for (const enemy of pursuit.enemies) {
        if (enemy.state === 'active') danger += 1 - THREE.MathUtils.smoothstep(session.pos.distanceTo(enemy.pos), 3, 9);
      }
      const scale = controls.arcadeZoom * (1 + 0.10 * Math.min(2, danger)) * Math.max(1, Math.min(1.45, 0.78 / graphics.camera.aspect));
      tmpWant.copy(session.pos).addScaledVector(session.nrm, 12 * scale).addScaledVector(session.camUp, -7 * scale);
      tmpLook.copy(session.pos).addScaledVector(session.fwd, controls.running ? 1.15 : 0.35);
      session.look.lerp(tmpLook, k);
      session.chaseBank = 0;
    } else if (session.chase) {
      const reveal = THREE.MathUtils.smoothstep(session.reveal, 0.55, 2);
      // Blend back to manual framing as the player pans, orbits or zooms.
      const offset=Math.abs(session.chaseYaw)+Math.abs(session.chasePitch-.88)+
        Math.abs(session.chaseDist-4.75)*.36+Math.abs(session.chasePanX)+Math.abs(session.chasePanY);
      const close=session.grove.focus*(1-THREE.MathUtils.smoothstep(offset,0,.42));
      const pitch=session.chasePitch-.22*close;
      const dist = (session.chaseDist-.88*close) * (graphics.camera.aspect < 0.65 ? 1.12 : 1);
      // Full spherical orbit around the traveller: 360° yaw, ground-skimming to overhead pitch
      const viewFwd = tmpRight.copy(session.fwd).applyAxisAngle(session.nrm, session.chaseYaw).normalize();
      const viewRight = tmpBankUp.crossVectors(viewFwd, session.nrm).normalize();
      const elev = Math.max(0.28, Math.sin(pitch) * dist);
      const back = Math.cos(pitch) * dist;
      const customAngle = Math.abs(session.chaseYaw) > 0.04 || Math.abs(session.chasePitch - 0.88) > 0.06 || Math.abs(session.chasePanX) > 0.02 || Math.abs(session.chasePanY) > 0.02;
      const lead = customAngle ? 0.35 : 1.45-.47*close;
      tmpLook.copy(session.pos)
        .addScaledVector(session.nrm, 0.55 + session.chasePanY)
        .addScaledVector(viewFwd, lead)
        .addScaledVector(viewRight, session.chasePanX);
      tmpWant.copy(tmpLook)
        .addScaledVector(session.nrm, elev - 0.55 + reveal * 22)
        .addScaledVector(viewFwd, -back - lead - reveal * 5);
      // Keep camera cleanly above the planet surface even at very low pitch
      const minRad = session.pos.length() + 0.25;
      if (tmpWant.length() < minRad) tmpWant.setLength(minRad);
      const chaseK = controls.activePtrs.size > 0 ? Math.min(1, k * 3.2) : k;
      session.look.lerp(tmpLook, chaseK);
      session.chaseBank += ((customAngle ? 0 : turnRate * 0.11) - session.chaseBank) * (1 - Math.exp(-dt * 5));
      session.camPos.lerp(tmpWant, chaseK);
    } else {
      tmpWant.copy(session.nrm).addScaledVector(session.camUp, -0.42).normalize();
      tmpRight.crossVectors(session.camUp, session.nrm).normalize();
      tmpWant.applyAxisAngle(session.camUp, session.orbitYaw).applyAxisAngle(tmpRight, session.orbitPitch).normalize();
      tmpWant.multiplyScalar(session.camDist);
      tmpLook.copy(session.nrm).multiplyScalar(1.2);
      session.look.lerp(tmpLook, k);
      session.chaseBank *= Math.exp(-dt * 6);
      session.camPos.lerp(tmpWant, k);
    }
    if (controls.arcade) session.camPos.lerp(tmpWant, k);
    graphics.camera.position.copy(session.camPos);
    if (scoring.hitShake > 0) {
      scoring.hitShake = Math.max(0, scoring.hitShake - dt);
      const amp = scoring.hitShake * 0.65;
      graphics.camera.position.x += (Math.random() - 0.5) * amp;
      graphics.camera.position.y += (Math.random() - 0.5) * amp;
      graphics.camera.position.z += (Math.random() - 0.5) * amp;
    }
    if (session.temple?.active && session.gameMode === 'exploration') {
      tmpBankUp.copy(session.nrm);
    } else if (session.chase) {
      const overhead = THREE.MathUtils.smoothstep(session.chasePitch, 1.15, 1.48);
      tmpBankUp.copy(session.nrm).lerp(tmpRight.copy(session.fwd).applyAxisAngle(session.nrm, session.chaseYaw), overhead).normalize().applyAxisAngle(session.fwd, session.chaseBank);
    } else {
      tmpBankUp.copy(session.camUp).applyAxisAngle(session.fwd, session.chaseBank);
    }
    graphics.camera.up.copy(tmpBankUp);
    graphics.camera.lookAt(session.look);
    shaders.fadeObstacles.value = session.chase || controls.arcade || (session.temple?.active && session.gameMode === 'exploration');
    if (shaders.fadeObstacles.value) {
      shaders.riderView.value.copy(session.pos).addScaledVector(session.nrm, 0.78);
      graphics.camera.worldToLocal(shaders.riderView.value).negate();
    }
  }

  Object.assign(view, { updateView });
}
