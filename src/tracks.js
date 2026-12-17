import {createPrints} from './prints.js';
import * as THREE from 'three';

export function initTracks({ tracks, basics, graphics, textures, session, landscape }) {
  const prints=createPrints(graphics.scene,landscape);
  const fpPool=prints.pool, stampFootprint=prints.stamp;
  const DUST_N = 36;
  const dustPool = [];
  for (let i = 0; i < DUST_N; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.dustTex, transparent: true, opacity: 0, depthWrite: false }));
    graphics.scene.add(sp);
    dustPool.push({ sp, life: 0, max: 1, vel: basics.V() });
  }
  let dustIdx = 0, dustTimer = 0;
  const tmpSide = basics.V();
  function spawnDust(origin, normal, forward) {
    const d = dustPool[dustIdx++ % DUST_N];
    d.life = d.max = 0.48 + Math.random() * 0.3;
    tmpSide.crossVectors(normal, forward).multiplyScalar((Math.random() - 0.5) * 0.16);
    d.sp.position.copy(origin).addScaledVector(normal, 0.06).addScaledVector(forward, -0.08).add(tmpSide);
    d.vel.copy(normal).multiplyScalar(0.24 + Math.random() * 0.22).addScaledVector(forward, -0.24 - Math.random() * 0.2).addScaledVector(tmpSide, 1.3);
  }

  function updateTracks(dt, moving) {
    prints.update(dt);
    if (moving && !session.trail.bank) { dustTimer += dt; if (dustTimer > 0.10) { dustTimer = 0; spawnDust(session.pos, session.nrm, session.fwd); } }
    for (const d of dustPool) {
      if (d.life > 0) {
        d.life -= dt; d.sp.position.addScaledVector(d.vel, dt); d.vel.multiplyScalar(Math.exp(-dt * 2.5));
        const u = 1 - Math.max(0, d.life / d.max), sc = 0.18 + u * 0.45;
        d.sp.scale.set(sc, sc, 1); d.sp.material.opacity = Math.sin(u * Math.PI) * 0.44;
      } else { d.sp.material.opacity = 0; }
    }

  }

  function resetTracks() {
    dustIdx = dustTimer = 0;
    prints.reset();
    for (const d of dustPool) {
      d.life = 0;
      d.sp.material.opacity = 0;
    }
    updateTracks(0, false);
  }

  Object.assign(tracks, { resetTracks, fpPool, stampFootprint, spawnDust, updateTracks });
}
