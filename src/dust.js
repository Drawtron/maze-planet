import * as THREE from 'three';

export function initDust({ dust, basics, planet, graphics, textures, gems, hud, alien, scoring, session }) {
  dust.pelletCells = [];
  dust.pelletDone = [];
  dust.pelletIndexByCell = new Map();
  const pelletGeo = new THREE.OctahedronGeometry(0.088, 0);
  const pelletMat = new THREE.MeshStandardMaterial({ color: 0x9ef7ff, emissive: 0x26c6da, emissiveIntensity: 1.05, roughness: 0.2, metalness: 0.2, flatShading: true });
  const pelletMesh = new THREE.InstancedMesh(pelletGeo, pelletMat, 400);
  pelletMesh.frustumCulled = false; pelletMesh.visible = false;
  graphics.scene.add(pelletMesh);

  // Reuse a short trail that follows the animated jaw between pickups.
  const dustOrigin = basics.V(), jawTarget = basics.V();
  dust.pickupAge = 1;
  function glowSprite(parent) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.sparkCyanTex, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sprite.visible = false;
    parent.add(sprite);
    return sprite;
  }
  const dustTrail = Array.from({ length: 7 }, (_, i) => {
    const mote = glowSprite(graphics.scene);
    mote.scale.setScalar(0.38 - i * 0.038);
    return mote;
  });
  const mouthGlow = glowSprite(alien.rider.userData.jawGroup);
  mouthGlow.position.z = 0.14;

  function updatePickup(dt) {
    if (dust.pickupAge >= 1) return;
    dust.pickupAge = Math.min(1, dust.pickupAge + dt / 0.38);
    alien.rider.userData.jawGroup.getWorldPosition(jawTarget);
    dustTrail.forEach((mote, i) => {
      const u = (dust.pickupAge - i * 0.034) / 0.65;
      mote.visible = u >= 0 && u < 1;
      if (!mote.visible) return;
      const arc = Math.sin(u * Math.PI);
      mote.position.lerpVectors(dustOrigin, jawTarget, u)
        .addScaledVector(session.nrm, arc * 0.24).addScaledVector(session.fwd, arc * 0.54);
    });
    mouthGlow.visible = dust.pickupAge > 0.5 && dust.pickupAge < 1;
    mouthGlow.scale.setScalar(0.82 * Math.max(0, -Math.sin(dust.pickupAge * Math.PI * 2)));
  }

  function spawnPellets() {
    dust.pelletCells = []; dust.pelletDone = []; dust.pelletIndexByCell.clear();
    scoring.pelletsCollected = 0; scoring.pelletsTotal = 0;
    if (session.gameMode !== 'bloom') { pelletMesh.visible = false; pelletMesh.count = 0; hud.updateBloomBadges(); return; }
    const geodeSet = new Set(gems.geodes.map(g => g.cell));
    for (let k = 0; k < planet.cells.length; k++) {
      if (planet.blocked.has(k) || planet.cells[k].open.size === 0 || k === session.cur || geodeSet.has(k)) continue;
      const idx = dust.pelletCells.length;
      dust.pelletCells.push(k);
      dust.pelletDone.push(false);
      dust.pelletIndexByCell.set(k, idx);
      const p = planet.cells[k].dir, h = planet.heightAt(p, 0) + 0.24;
      basics.q.setFromUnitVectors(basics.up, p);
      basics.s3.setScalar(1);
      basics.m4.compose(p.clone().multiplyScalar(h), basics.q, basics.s3);
      pelletMesh.setMatrixAt(idx, basics.m4);
    }
    scoring.pelletsTotal = dust.pelletCells.length;
    pelletMesh.count = scoring.pelletsTotal;
    pelletMesh.instanceMatrix.needsUpdate = true;
    pelletMesh.visible = scoring.pelletsTotal > 0;
    hud.updateBloomBadges();
  }

  Object.assign(dust, { pelletMesh, dustOrigin, dustTrail, mouthGlow, updatePickup, spawnPellets });
}
