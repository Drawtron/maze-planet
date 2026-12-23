import * as THREE from 'three';
import { createSeepage } from './seep.js';

export function initGems({ gems, basics, sound, planet, graphics, textures, beacon, hud, alien, scoring, session, controls, daylight, eruption }) {
  // ---------- Collectible Raw Mineral Geodes (3 per maze in dead ends) ----------
  const geodeGroup = new THREE.Group();
  graphics.scene.add(geodeGroup);
  const seepage = createSeepage({ basics, planet, graphics, textures });
  gems.geodes = [];
  gems.geodesCollected = 0;
  const geodeShellMat = new THREE.MeshStandardMaterial({ color: 0x2a223a, roughness: 0.9, metalness: 0.12, flatShading: true });
  const geodeCoreMats = [
    new THREE.MeshStandardMaterial({ color: 0x66f5ff, emissive: 0x22d4e8, emissiveIntensity: 1.5, roughness: 0.12, metalness: 0.3, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xc47aff, emissive: 0x8b32e8, emissiveIntensity: 1.5, roughness: 0.12, metalness: 0.3, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x52ffd8, emissive: 0x16b898, emissiveIntensity: 1.5, roughness: 0.12, metalness: 0.3, flatShading: true })
  ];
  const geodeShellGeo = new THREE.IcosahedronGeometry(0.22, 1);
  const geodeCoreGeo = new THREE.OctahedronGeometry(0.16, 0);

  function syncGeodeRewards() {
    hud.updateGeodesBadge();
    const U = alien.rider.userData;
    U.bioNodeMat.emissiveIntensity = 1.1 + gems.geodesCollected * 0.65;
    graphics.lamp.angle = 0.58 + gems.geodesCollected * 0.08;
    graphics.lamp.distance = 11 + gems.geodesCollected * 2.5;
  }

  let survey = null;
  function switchGeodes(active, random) {
    if (active) {
      survey = { items:gems.geodes, count:gems.geodesCollected };
      gems.geodes = [];
      spawnGeodes(random);
    } else {
      for (const g of gems.geodes) g.halo.material.dispose();
      geodeGroup.clear();
      gems.geodes = survey.items;
      gems.geodesCollected = survey.count;
      for (const g of gems.geodes) geodeGroup.add(g.wrap);
      survey = null;
      syncGeodeRewards();
      seepage.rebuild(gems.geodes, session.hasStaff && session.gameMode === 'exploration', session.world?.rule || 'seepage');
    }
  }

  function spawnGeodes(random) {
    // Each halo owns its own material. Shells, cores and textures are shared.
    for (const geode of gems.geodes) geode.halo.material.dispose();
    geodeGroup.clear();
    gems.geodes = []; gems.geodesCollected = 0; syncGeodeRewards();
    const deadEnds = [], fallbacks = [];
    for (let k = 0; k < planet.cells.length; k++) {
      if (k === session.cur || (session.gameMode === 'exploration' && k === session.goal) || planet.blocked.has(k)) continue;
      if (planet.cells[k].open.size === 1) deadEnds.push(k);
      else if (planet.cells[k].open.size > 0) fallbacks.push(k);
    }
    const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    let picks;
    if (session.gameMode === 'bloom') {
      // Spread 4 power geodes across the planet away from start
      const cands = shuffle([...deadEnds, ...fallbacks]).filter(k => planet.cells[k].dir.angleTo(planet.cells[session.cur].dir) > 0.65);
      picks = [];
      for (const k of cands) {
        if (picks.every(p => planet.cells[k].dir.angleTo(planet.cells[p].dir) > 0.85)) picks.push(k);
        if (picks.length >= 4) break;
      }
      while (picks.length < 4 && cands.length) {
        const k = cands.shift();
        if (!picks.includes(k)) picks.push(k);
      }
    } else {
      picks = [...shuffle(deadEnds), ...shuffle(fallbacks)].slice(0, 3);
    }
    picks.forEach((cellIdx, i) => {
      const dir = planet.cells[cellIdx].dir.clone(), h = planet.heightAt(dir, 0);
      const wrap = new THREE.Group();
      wrap.position.copy(dir).multiplyScalar(h + 0.36);
      wrap.quaternion.setFromUnitVectors(basics.up, dir);
      const spinGrp = new THREE.Group();
      const crustA = new THREE.Mesh(geodeShellGeo, geodeShellMat); crustA.scale.set(1.05, 0.85, 0.65); crustA.position.set(0, -0.04, -0.09);
      const crustB = new THREE.Mesh(geodeShellGeo, geodeShellMat); crustB.scale.set(0.95, 0.72, 0.55); crustB.position.set(0.06, -0.08, 0.08); crustB.rotation.set(0.4, 0.6, -0.3);
      const core = new THREE.Mesh(geodeCoreGeo, geodeCoreMats[i % geodeCoreMats.length]); core.scale.set(0.95, 1.35, 0.95); core.position.y = 0.05;
      const shard = new THREE.Mesh(geodeCoreGeo, geodeCoreMats[i % geodeCoreMats.length]); shard.scale.set(0.55, 0.95, 0.55); shard.position.set(0.09, 0.02, 0.05); shard.rotation.z = -0.45;
      spinGrp.add(crustA, crustB, core, shard);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 2 === 0 ? textures.sparkCyanTex : textures.sparkMagTex, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(0.95, 0.95, 1);
      wrap.add(spinGrp, halo);
      geodeGroup.add(wrap);
      gems.geodes.push({ cell: cellIdx, dir, baseH: h + 0.36, wrap, spinGrp, halo, collected: false, phase: i * 2.1 });
    });
    seepage.rebuild(gems.geodes, session.gameMode === 'exploration', session.world?.rule || 'seepage');
  }

  function updateGeodes(dt, time) {
    const U = alien.rider.userData;
    // Collectible geodes
    if (scoring.geodePowerTimer > 0) scoring.geodePowerTimer = Math.max(0, scoring.geodePowerTimer - dt);
    if (session.gameMode === 'bloom') scoring.updateMeters(dt);
    if (controls.running && scoring.invulnTimer > 0) scoring.invulnTimer = Math.max(0, scoring.invulnTimer - dt);
    alien.rider.visible = scoring.invulnTimer <= 0 || Math.sin(time * 28) > 0;
    if (session.gameMode === 'bloom' && scoring.geodePowerTimer > 0) {
      U.powerRing.visible = true;
      const warn = scoring.geodePowerTimer < 2.5 ? (Math.sin(time * 20) > 0 ? 1 : 0.25) : 1;
      const sc = 0.92 + 0.16 * Math.sin(time * 8);
      U.powerRing.scale.set(sc, sc, 1);
      U.powerRing.material.opacity = (0.45 + 0.35 * (scoring.geodePowerTimer / 9.0)) * warn;
    } else {
      U.powerRing.visible = false;
    }

    const orbitExploration = session.gameMode === 'exploration' && !session.chase;
    for (let gIdx = 0; gIdx < gems.geodes.length; gIdx++) {
      const gd = gems.geodes[gIdx];
      if (gd.collected) continue;
      // Keep unvisited pickups hidden from orbit view until explored nearby
      gd.wrap.visible = !orbitExploration || session.memory.isNearVisited(gd.cell);
      gd.spinGrp.rotation.y = time * 1.4 + gd.phase;
      gd.wrap.position.copy(gd.dir).multiplyScalar(gd.baseH + Math.sin(time * 2.6 + gd.phase) * 0.06);
      gd.halo.material.opacity = THREE.MathUtils.lerp(0.45, 0.88, daylight.nightMix) + Math.sin(time * 3.5 + gd.phase) * 0.12;
      if (session.pos.distanceTo(gd.wrap.position) < 0.92 || session.cur === gd.cell) {
        gd.collected = true; gd.wrap.visible = false;
        seepage.markCollected(gIdx);
        gems.geodesCollected++; syncGeodeRewards();
        beacon.resetPing();
        if (session.gameMode === 'exploration') {
          session.geodeOrder.push(gIdx);
          session.crystal.receive(gIdx,gd.wrap.position);
          if (!session.surveyed && session.journey.length < 3) {
            session.journey.push(session.lastNote ?? [1, 3, 5][gIdx]);
            session.lastNote = null;
          }
          hud.updateFlagsBadge();
          session.checkpoint();
        }
        session.geodeCelebrate = 0.9; sound.AudioEngine.playGeodeChime(
          session.gameMode === 'exploration' ? session.journey : undefined);
        if (session.gameMode === 'bloom') {
          beacon.burstBeaconSparks(gd.wrap.position, gd.dir, false);
          scoring.geodePowerTimer = scoring.POWER_SECONDS;
          scoring.powerChain = 0;
          scoring.addPoints(100);
          scoring.floatPoints(session.pos, 'Geode +100');
          if (!basics.reduce) {
            beacon.pingOriginDir.copy(session.nrm);
            beacon.pingTimer = beacon.pingDuration = 1.35;
          }
          scoring.showToast('Geode power! Eat the aliens!', 1200);
        } else if (session.celebrate <= 0) {
          scoring.showToast(gems.geodesCollected === 3 ? 'Ping for the golden path to the Observatory' : `Geode ${gems.geodesCollected}/3`, 2100);
        }
      }
    }

    seepage.mesh.visible = session.hasStaff && session.gameMode === 'exploration' && seepage.mesh.count > 0;
    seepage.update(daylight.nightMix, dt, eruption.front?.density || 0, time);
  }

  Object.assign(gems, { group:geodeGroup, seepage, geodeCoreMats, syncGeodeRewards, spawnGeodes, switchGeodes, updateGeodes });
}
