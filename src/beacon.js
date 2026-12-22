import * as THREE from 'three';

export function initBeacon({ beacon, basics, sound, planet, graphics, textures, minerals, gems, session }) {
  // ---------- Sci-Fi Survey Beacon + Skyward Ping Beam + Sparks ----------
  const flag = new THREE.Group();
  {
    const pingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.34, 15, 16, 1, true).translate(0, 7.5, 0),
      new THREE.MeshBasicMaterial({ color: 0x62f5ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const pingBeamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.12, 15, 12, 1, true).translate(0, 7.5, 0),
      new THREE.MeshBasicMaterial({ color: 0xff62d8, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flag.add(pingBeam, pingBeamCore);
    flag.userData = { pingBeam, pingBeamCore };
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
    if (!session.hasStaff || session.temple?.active) return;
    if (beacon.pingCooldown > 0) return;
    beacon.pingCooldown = 1.8;
    sound.AudioEngine.init();
    sound.AudioEngine.playSonarPing();
    const g = gems.geodesCollected;
    // 8.3 Staff Ping progression:
    // 1+ geode: local mineral resonance echo if an uncollected geode is nearby
    // 2+ geodes: brief opening in the mist
    // The third geode reveals the Observatory.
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
  }

  Object.assign(beacon, { flag, burstBeaconSparks, pingOriginDir, triggerPing, updateBeacon, updateSparks });
}
