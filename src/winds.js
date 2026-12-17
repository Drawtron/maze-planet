import * as THREE from 'three';

export function initWinds({ winds, basics, planet, graphics, textures, minerals, daylight }) {
  // ---------- Mini Dust Devils (2) & Wind-Blown Mineral Dust Streaks (14) ----------
  const dustDevils = [];
  for (let dIdx = 0; dIdx < 2; dIdx++) {
    const grp = new THREE.Group(), layers = [];
    for (let l = 0; l < 6; l++) {
      const u = l / 5;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.dustTex, color: 0xd4bcf2, transparent: true, opacity: 0.28 * (1 - u * 0.45), depthWrite: false }));
      const sc = 0.28 + u * 0.72; sp.scale.set(sc, sc * 0.55, 1); sp.position.y = 0.14 + u * 1.45;
      grp.add(sp); layers.push({ sp, u, ph: l * 1.1 });
    }
    graphics.scene.add(grp);
    const startDir = planet.randDir();
    const axis = planet.randDir().projectOnPlane(startDir).normalize();
    dustDevils.push({ grp, layers, dir: startDir, axis, spd: 0.055 + dIdx * 0.022, ph: dIdx * 3.1 });
  }

  const windStreaks = [];
  const streakGeo = new THREE.PlaneGeometry(0.14, 1.8).rotateX(-Math.PI / 2);
  const streakMat = new THREE.MeshBasicMaterial({ map: textures.dustTex, color: 0xd8c6f4, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(streakGeo, streakMat.clone());
    graphics.scene.add(m);
    const dir = planet.randDir();
    const axis = planet.randDir().projectOnPlane(dir).normalize();
    windStreaks.push({ mesh: m, dir, axis, spd: 0.14 + Math.random() * 0.09, alt: 0.25 + Math.random() * 0.55, ph: Math.random() * 6.28 });
  }

  function updateWind(dt, time) {
    // Fumaroles, dust devils & wind-blown dust streaks
    for (const fm of minerals.fumaroles) {
      const cycle = (time * 0.34 + fm.phase) % 1;
      for (const pf of fm.puffs) {
        const u = (cycle + pf.offset) % 1;
        pf.sp.position.copy(fm.origin).addScaledVector(fm.dir, u * 1.75);
        const sc = 0.25 + u * 0.95; pf.sp.scale.set(sc, sc, 1);
        pf.sp.material.opacity = Math.sin(u * Math.PI) * 0.32;
      }
    }
    for (const dv of dustDevils) {
      if (!basics.reduce) dv.dir.applyAxisAngle(dv.axis, dt * dv.spd).normalize();
      dv.grp.position.copy(dv.dir).multiplyScalar(planet.heightAt(dv.dir, planet.pathDist(dv.dir)));
      dv.grp.quaternion.setFromUnitVectors(basics.up, dv.dir);
      for (const ly of dv.layers) {
        const ang = time * (5.5 + ly.u * 3.5) + ly.ph + dv.ph;
        const swayR = 0.04 + ly.u * 0.14;
        ly.sp.position.x = Math.cos(ang) * swayR; ly.sp.position.z = Math.sin(ang) * swayR;
      }
    }
    for (const ws of windStreaks) {
      if (!basics.reduce) ws.dir.applyAxisAngle(ws.axis, dt * ws.spd).normalize();
      const tan = basics.V().crossVectors(ws.axis, ws.dir).normalize();
      const right = basics.V().crossVectors(ws.dir, tan).normalize();
      basics.m4.makeBasis(right, ws.dir, tan);
      ws.mesh.position.copy(ws.dir).multiplyScalar(planet.heightAt(ws.dir, planet.pathDist(ws.dir)) + ws.alt);
      ws.mesh.quaternion.setFromRotationMatrix(basics.m4);
      ws.mesh.material.opacity = (0.12 + 0.10 * Math.sin(time * 2.2 + ws.ph)) * (1 - daylight.nightMix * 0.45);
    }

  }

  Object.assign(winds, { updateWind });
}
