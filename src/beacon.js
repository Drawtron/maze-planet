import {createRipple} from './ripple.js';
import {createEcho} from './echo.js';
import * as THREE from 'three';

export function initBeacon({ beacon, basics, sound, planet, graphics, textures, landscape, gems, session }) {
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

  const echo=createEcho({graphics,basics,planet,session,gems,landscape});
  let ripple;
  function toggleRipple(enabled){
    if(!session.rippleTrial)return;
    ripple ??=createRipple({graphics,landscape,planet,basics});
    beacon.rippling=enabled;
    resetPing();
  }
  function resetPing(){
    ripple?.clear();
    echo.clear();
    beacon.pingTimer=beacon.pingCooldown=beacon.resonancePulse=beacon.mistClear=0;
    pingRing.material.opacity=0;
    flag.userData.pingBeam.material.opacity=flag.userData.pingBeamCore.material.opacity=0;
  }

  function triggerPing() {
    if (!session.hasStaff || session.temple?.active) return;
    if (session.firefly?.recall()) return;
    if (beacon.pingCooldown > 0) return;
    session.firefly?.arm();
    beacon.pingCooldown = 1.8;
    sound.AudioEngine.init();
    const exploring=session.gameMode==='exploration';
    const g=gems.geodesCollected;
    const answers=exploring ? echo.call() : null;
    const bounce=exploring && beacon.rippling
      ? ripple.launch(session.to>=0 ? session.to : session.cur) : 0;
    sound.AudioEngine.playSonarPing(answers,bounce);
    if (exploring) {
      beacon.resonancePulse=answers[0]?.near ?? 0;
      if(g>=2) beacon.mistClear=1;
    }
    // In exploration the distant lens echoes the colour of the last cast.
    flag.userData.pingBeam.material.color.setHex(exploring?0xffbd55:0x62f5ff);
    flag.userData.pingBeamCore.material.color.setHex(exploring?0xfff2ba:0xff62d8);
    beacon.pingDuration=exploring ? 4 : 2.8+g;
    beacon.pingTimer=exploring && g<3 ? 0 : beacon.pingDuration;
    pingOriginDir.copy(session.nrm);
    basics.$('bPing').setAttribute('aria-pressed', 'true');
    setTimeout(() => basics.$('bPing').setAttribute('aria-pressed', 'false'), 600);
  }

  function updateBeacon(dt, time) {
    if(session.temple.active)ripple?.clear();
    else ripple?.update(dt);
    echo.update(dt);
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
      pingRing.material.opacity = basics.reduce || session.gameMode==='exploration' ? 0 : Math.sin(u * Math.PI) * 0.32;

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

  Object.assign(beacon, { echo, resetPing, toggleRipple, flag, burstBeaconSparks, pingOriginDir, triggerPing, updateBeacon, updateSparks });
}
