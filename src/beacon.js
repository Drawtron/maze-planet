import * as THREE from 'three';

export function initBeacon({ beacon, basics, sound, planet, graphics, textures, minerals, gems, session }) {
  // ---------- Sci-Fi Survey Beacon + Skyward Ping Beam + Sparks ----------
  const flag = new THREE.Group();
  {
    const metal = new THREE.MeshStandardMaterial({ color: 0xd6dceb, metalness: 0.72, roughness: 0.28 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 1.55, 8).translate(0, 0.78, 0), metal);
    mast.castShadow = true;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.52, 6), metal);
      leg.position.set(Math.cos(a) * 0.16, 0.2, Math.sin(a) * 0.16);
      leg.rotation.z = -Math.cos(a) * 0.55; leg.rotation.x = Math.sin(a) * 0.55;
      flag.add(leg);
    }
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.62, -0.16); sh.lineTo(0, -0.36);
    const cloth = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0xff5ad1, emissive: 0xa81674, emissiveIntensity: 0.9, side: THREE.DoubleSide }));
    cloth.position.y = 1.52; cloth.castShadow = true;
    const tipBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7ef2ff }));
    tipBulb.position.y = 1.6;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.48, 24).rotateX(-Math.PI / 2).translate(0, 0.04, 0), new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    const pingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.34, 15, 16, 1, true).translate(0, 7.5, 0),
      new THREE.MeshBasicMaterial({ color: 0x62f5ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const pingBeamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.12, 15, 12, 1, true).translate(0, 7.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xff62d8, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const cairn = minerals.buildCairn(minerals.rockMat());
    cairn.position.set(0.42, 0, -0.22);
    cairn.scale.setScalar(0.75);
    flag.add(mast, cloth, tipBulb, ring, pingBeam, pingBeamCore, cairn);
    flag.userData = { cloth, ring, tipBulb, pingBeam, pingBeamCore };
  }
  graphics.scene.add(flag);

  // Celebratory spark burst pool
  const SPARK_N = 36;
  const sparks = [];
  for (let i = 0; i < SPARK_N; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 2 === 0 ? textures.sparkCyanTex : textures.sparkMagTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    graphics.scene.add(sp);
    sparks.push({ sp, life: 0, max: 1, vel: basics.V() });
  }
  function burstBeaconSparks(origin, normal, big = false) {
    const count = big ? SPARK_N : 22;
    for (let i = 0; i < count; i++) {
      const s = sparks[i];
      s.life = s.max = (big ? 0.95 : 0.65) + Math.random() * 0.55;
      s.sp.position.copy(origin).addScaledVector(normal, 0.45);
      s.vel.copy(normal).multiplyScalar((big ? 3.2 : 2.3) + Math.random() * 2.8).addScaledVector(planet.randDir(), big ? 3.0 : 2.1);
      const sc = (big ? 0.34 : 0.24) + Math.random() * 0.28; s.sp.scale.set(sc, sc, 1);
    }
  }

  // ---------- Diegetic Orbital Radar Ping Ring ----------
  const pingRing = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1.0, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x66f5ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  graphics.scene.add(pingRing);
  beacon.pingTimer = 0;
  beacon.pingDuration = 2.8;
  beacon.pingCooldown = 0;
  beacon.mistClear = 0;
  beacon.resonancePulse = 0;
  const pingOriginDir = basics.V(0, 1, 0);

  function triggerPing() {
    if (!session.hasStaff) return;
    if (beacon.pingCooldown > 0) return;
    beacon.pingCooldown = 1.8;
    sound.AudioEngine.init();
    sound.AudioEngine.playSonarPing();
    const g = gems.geodesCollected;
    // 8.3 Staff Ping progression:
    // 1+ geode: local mineral resonance echo if an uncollected geode is nearby
    // 2+ geodes: brief opening in the mist
    // 3 geodes: sustained skyward bearing toward the final flag
    beacon.pingDuration = 2.8 + g * 1.0 + (g >= 3 ? 2.2 : 0);
    beacon.pingTimer = beacon.pingDuration;
    pingOriginDir.copy(session.nrm);
    if (g >= 1 && session.gameMode === 'exploration') {
      let nearest = Infinity;
      for (const gd of gems.geodes) {
        if (!gd.collected) nearest = Math.min(nearest, session.nrm.angleTo(gd.dir));
      }
      if (nearest < 0.85) {
        beacon.resonancePulse = 1.0;
        sound.AudioEngine.playLocalResonance(1 - nearest / 0.85);
      }
    }
    if (g >= 2 && session.gameMode === 'exploration') {
      beacon.mistClear = 1.0;
    }
    basics.$('bPing').setAttribute('aria-pressed', 'true');
    setTimeout(() => basics.$('bPing').setAttribute('aria-pressed', 'false'), 600);
  }

  function updateBeacon(dt, time) {
    if (beacon.pingCooldown > 0) beacon.pingCooldown = Math.max(0, beacon.pingCooldown - dt);
    if (beacon.mistClear > 0) beacon.mistClear = Math.max(0, beacon.mistClear - dt / 3.5);
    if (beacon.resonancePulse > 0) beacon.resonancePulse = Math.max(0, beacon.resonancePulse - dt / 2.0);
    // Diegetic Signal Ping sweep & skyward beacon beam
    if (beacon.pingTimer > 0) {
      beacon.pingTimer = Math.max(0, beacon.pingTimer - dt);
      const u = 1 - beacon.pingTimer / beacon.pingDuration;
      const arc = u * Math.PI * 0.85;
      const rad = basics.R * Math.sin(arc) + 0.35;
      const distC = basics.R * Math.cos(arc);
      pingRing.position.copy(pingOriginDir).multiplyScalar(distC);
      pingRing.quaternion.setFromUnitVectors(basics.up, pingOriginDir);
      pingRing.scale.setScalar(rad);
      pingRing.material.opacity = Math.sin(u * Math.PI) * 0.65;

      const beamBoost = gems.geodesCollected >= 3 ? 1.35 : 1.0;
      const beamFade = Math.sin(u * Math.PI);
      flag.userData.pingBeam.material.opacity = Math.min(0.85, beamFade * 0.36 * beamBoost);
      flag.userData.pingBeamCore.material.opacity = Math.min(0.95, beamFade * 0.58 * beamBoost);
    } else {
      pingRing.material.opacity = 0;
      flag.userData.pingBeam.material.opacity = 0;
      flag.userData.pingBeamCore.material.opacity = 0;
    }

  }
  function updateSparks(dt, time) {
    // Sparks, beacon, space & micrometeors
    for (const s of sparks) {
      if (s.life > 0) {
        s.life -= dt; s.sp.position.addScaledVector(s.vel, dt); s.vel.multiplyScalar(Math.exp(-dt * 2.4));
        s.sp.material.opacity = Math.max(0, s.life / s.max);
      } else { s.sp.material.opacity = 0; }
    }
    flag.userData.cloth.rotation.y = Math.sin(time * 3.4) * 0.28;
    flag.userData.ring.rotation.z = time * 1.1;
    flag.userData.tipBulb.scale.setScalar(0.85 + Math.sin(time * 6) * 0.25);
  }

  Object.assign(beacon, { flag, burstBeaconSparks, pingOriginDir, triggerPing, updateBeacon, updateSparks });
}
