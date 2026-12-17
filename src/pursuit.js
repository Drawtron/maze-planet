import * as THREE from 'three';

export function initPursuit({ pursuit, basics, sound, planet, graphics, beacon, gems, hud, scoring, dust, tracks, session, controls, steering }) {

  const enemyGroup = new THREE.Group();
  graphics.scene.add(enemyGroup);
  pursuit.enemies = [];
  const enemyConfigs = [
    { name: 'Crimson', color: 0xff3b6b, emissive: 0x6b0b28, role: 'hunter' },
    { name: 'Amber', color: 0xffaa2b, emissive: 0x6b3a05, role: 'flanker' },
    { name: 'Violet', color: 0xc25bff, emissive: 0x481078, role: 'roamer' },
    { name: 'Jade', color: 0x51eb94, emissive: 0x0a5936, role: 'guardian' },
    { name: 'Pearl', color: 0xeefaff, emissive: 0x495974, role: 'sleeper' }
  ];

  // Shared static geometries across all enemy aliens & board restarts
  const sharedGeo = {
    body: new THREE.SphereGeometry(0.28, 16, 12),
    crest: new THREE.ConeGeometry(0.11, 0.24, 5),
    horn: new THREE.ConeGeometry(0.048, 0.26, 5),
    visor: new THREE.BoxGeometry(0.32, 0.075, 0.12),
    shield: new THREE.TorusGeometry(0.35, 0.045, 6, 12),
    shard: new THREE.OctahedronGeometry(0.068, 0),
    stalk: new THREE.CylinderGeometry(0.025, 0.036, 0.16, 8),
    bulb: new THREE.SphereGeometry(0.072, 12, 10),
    pup: new THREE.SphereGeometry(0.036, 8, 8),
    leg: new THREE.CapsuleGeometry(0.042, 0.18, 4, 8),
    shadow: new THREE.CircleGeometry(0.28, 14).rotateX(-Math.PI / 2)
  };
  const sharedGeoSet = new Set(Object.values(sharedGeo));
  const tmpTgt = basics.V(), tmpAxis = basics.V();

  function createEnemyAlien(cfg) {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.emissive, emissiveIntensity: 0.45, roughness: 0.36, metalness: 0.14 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffe484, emissiveIntensity: 0.7, roughness: 0.18 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x16091e });

    const body = new THREE.Mesh(sharedGeo.body, bodyMat);
    body.scale.set(1.05, 1.18, 0.96);
    body.position.y = 0.48;
    body.castShadow = true;

    const crest = new THREE.Mesh(sharedGeo.crest, bodyMat);
    crest.position.set(0, 0.80, -0.04);
    crest.rotation.x = -0.25;

    if (cfg.role === 'hunter') {
      const hornMat = new THREE.MeshStandardMaterial({ color: 0x1e132b, roughness: 0.35, metalness: 0.45 });
      [-1, 1].forEach(side => {
        const horn = new THREE.Mesh(sharedGeo.horn, hornMat);
        horn.position.set(side * 0.16, 0.78, 0.02);
        horn.rotation.z = -side * 0.48;
        horn.rotation.x = 0.22;
        grp.add(horn);
      });
    } else if (cfg.role === 'flanker') {
      const visor = new THREE.Mesh(
        sharedGeo.visor,
        new THREE.MeshStandardMaterial({ color: 0xffe478, emissive: 0xff9d00, emissiveIntensity: 1.2, roughness: 0.15 })
      );
      visor.position.set(0, 0.60, 0.24);
      grp.add(visor);
    } else if (cfg.role === 'guardian') {
      const shield = new THREE.Mesh(sharedGeo.shield, bodyMat);
      shield.rotation.x = Math.PI / 2;
      shield.position.y = 0.44;
      grp.add(shield);
    } else if (cfg.role === 'roamer') {
      const shardMat = new THREE.MeshStandardMaterial({ color: 0xd8a8ff, emissive: 0x8d32e8, emissiveIntensity: 1.1, roughness: 0.2, flatShading: true });
      [-1, 1].forEach(side => {
        const sh = new THREE.Mesh(sharedGeo.shard, shardMat);
        sh.position.set(side * 0.32, 0.64, 0);
        grp.add(sh);
      });
    }

    const eyes = [];
    [-1, 1].forEach(side => {
      const stalk = new THREE.Mesh(sharedGeo.stalk, bodyMat);
      stalk.position.set(side * 0.13, 0.68, 0.12);
      stalk.rotation.z = -side * 0.22; stalk.rotation.x = 0.22;
      const bulb = new THREE.Mesh(sharedGeo.bulb, eyeMat);
      bulb.position.set(0, 0.09, 0.02);
      const pup = new THREE.Mesh(sharedGeo.pup, pupilMat);
      pup.position.set(0, 0, 0.056);
      bulb.add(pup); stalk.add(bulb); grp.add(stalk);
      eyes.push(stalk);
    });

    const legs = [];
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1, fb = i % 2 === 0 ? 1 : -1;
      const leg = new THREE.Mesh(sharedGeo.leg, bodyMat);
      leg.position.set(side * 0.18, 0.22, fb * 0.12);
      grp.add(leg);
      legs.push({ mesh: leg, side, fb, idx: i });
    }

    const shadowDisc = new THREE.Mesh(
      sharedGeo.shadow,
      new THREE.MeshBasicMaterial({ color: 0x090414, transparent: true, opacity: 0.36, depthWrite: false })
    );
    shadowDisc.position.y = 0.03;

    grp.add(body, crest, shadowDisc);
    grp.scale.setScalar(1.06);
    return { grp, body, crest, bodyMat, eyeMat, eyes, legs, baseColor: cfg.color, baseEmissive: cfg.emissive, role: cfg.role, trailTimer: Math.random() * 0.3 };
  }

  function spawnEnemies(random) {
    // Dispose per-enemy materials; keep shared geometries alive across restarts.
    const owned = new Set();
    enemyGroup.traverse(node => {
      if (!node.isMesh) return;
      if (!sharedGeoSet.has(node.geometry)) owned.add(node.geometry);
      owned.add(node.material);
    });
    enemyGroup.clear();
    for (const resource of owned) resource.dispose();
    pursuit.enemies = [];
    if (session.gameMode !== 'bloom') return;
    const cands = [];
    for (let k = 0; k < planet.cells.length; k++) {
      if (!planet.blocked.has(k) && planet.cells[k].open.size > 0 && planet.cells[k].dir.angleTo(planet.cells[session.cur].dir) > 1.25) cands.push(k);
    }
    for (let i = cands.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]];
    }
    const chosen = [];
    for (const k of cands) {
      if (chosen.every(c => planet.cells[k].dir.angleTo(planet.cells[c].dir) > 0.7)) chosen.push(k);
      if (chosen.length >= scoring.difficulty().enemies) break;
    }
    enemyConfigs.slice(0, scoring.difficulty().enemies).forEach((cfg, idx) => {
      const spawnCell = chosen[idx] !== undefined ? chosen[idx] : planet.farthest(session.cur);
      const vis = createEnemyAlien(cfg);
      enemyGroup.add(vis.grp);
      const sDir = planet.cells[spawnCell].dir;
      const anyNb = [...planet.cells[spawnCell].open][0];
      const eFwd = anyNb !== undefined ? planet.cells[anyNb].dir.clone().sub(sDir).projectOnPlane(sDir).normalize() : basics.V(0, 0, 1);
      pursuit.enemies.push({
        ...vis,
        spawnCell,
        release: idx * 1.8,
        cur: spawnCell,
        to: -1,
        t: 0,
        prevCell: -1,
        state: cfg.role === 'sleeper' ? 'sleeping' : 'active',
        phase: idx * 2.1,
        pos: sDir.clone().multiplyScalar(planet.heightAt(sDir, 0)),
        nrm: sDir.clone(),
        fwd: eFwd
      });
    });
  }

  // Forecast along legal corridors, stopping at the first meaningful fork.
  function interceptionCell() {
    let from = session.cur, next = session.to;
    if (next < 0) return session.cur;
    for (let step = 0; step < 3; step++) {
      const exits = planet.cells[next].open;
      if (exits.size !== 2) break;
      const forward = [...exits].find(k => k !== from);
      from = next;
      next = forward;
    }
    return next;
  }

  function enemyTarget(enemy) {
    if (enemy.role === 'flanker') return interceptionCell();
    if (enemy.role === 'roamer' && scoring.trail.length && scoring.pursuitTime % 12 < 7) return scoring.trail[0];
    if (enemy.role === 'guardian') {
      const distance = planet.bfs(session.cur).dist;
      let target = -1;
      for (const geode of gems.geodes) {
        if (geode.collected) continue;
        if (target < 0 || distance[geode.cell] < distance[target]) target = geode.cell;
      }
      if (target < 0) {
        for (let i = 0; i < dust.pelletCells.length; i++) {
          const k = dust.pelletCells[i];
          if (!dust.pelletDone[i] && (target < 0 || distance[k] < distance[target])) target = k;
        }
      }
      if (target >= 0 && distance[target] > 2) return target;
    }
    return session.cur;
  }

  function planEnemyStep(enemy, frightened, scatter) {
    if (enemy.state === 'eaten' && enemy.cur === enemy.spawnCell) {
      if (frightened) return;
      enemy.state = 'active';
    }
    const returning = enemy.state === 'eaten';
    const fleeing = frightened && !returning;
    const patrol = scatter && !returning && !fleeing;
    let target = session.cur;
    if (returning || patrol) target = enemy.spawnCell;
    else if (!fleeing) target = enemyTarget(enemy);

    // A reverse BFS gives every exit its true distance through the maze.
    const distance = planet.bfs(target).dist;
    const exits = planet.cells[enemy.cur].open;
    let best = -1, bestCost = Infinity;
    for (const next of exits) {
      if (distance[next] < 0) continue;
      const reverse = next === enemy.prevCell;
      if (patrol && reverse && exits.size > 1) continue;
      let cost = fleeing ? -distance[next] : distance[next];
      if (!returning) {
        if (reverse) cost += 0.25;
        if (fleeing && planet.cells[next].open.size === 1) cost += 3;
        if (enemy.role === 'roamer' && pursuit.enemies.some(other => other !== enemy && other.to === next)) cost += 3;
      }
      if (cost < bestCost) { bestCost = cost; best = next; }
    }
    enemy.prevCell = enemy.cur;
    enemy.to = best;
    enemy.t = 0;
  }

  function resetBloomPositions() {
    session.cur = scoring.startCell; session.to = -1; session.t = 0;
    controls.resetSteering();
    const n = planet.cells[session.cur].dir, any = [...planet.cells[session.cur].open][0];
    if (any !== undefined) session.fwd.copy(planet.cells[any].dir).sub(n).projectOnPlane(n).normalize();
    session.camUp.copy(session.fwd);
    pursuit.enemies.forEach((e, index) => {
      e.release = index * 1.8;
      e.cur = e.spawnCell; e.to = -1; e.t = 0; e.prevCell = -1;
      e.state = e.role === 'sleeper' ? 'sleeping' : 'active';
      e.nrm.copy(planet.cells[e.cur].dir);
      e.pos.copy(e.nrm).multiplyScalar(planet.heightAt(e.nrm, 0));
      e.fwd.copy(steering.exitDirection(e.cur, planet.cells[e.cur].open.values().next().value));
      e.body.visible = true; e.crest.visible = true;
      e.bodyMat.color.setHex(e.baseColor); e.bodyMat.emissive.setHex(e.baseEmissive);
    });
  }

  function updateArcade(dt, time) {
    // The Bloom: Dust Pellet Collection & Enemy Alien AI
    if (session.gameMode === 'bloom') {
      const pIdx = dust.pelletIndexByCell.get(session.cur);
      if (pIdx !== undefined && !dust.pelletDone[pIdx] && session.t < 0.35) {
        dust.pelletDone[pIdx] = true;
        scoring.pelletsCollected++;
        scoring.collectDust();
        if (!basics.reduce) {
          dust.pelletMesh.getMatrixAt(pIdx, basics.m4);
          dust.dustOrigin.setFromMatrixPosition(basics.m4);
          dust.pickupAge = 0;
        }
        basics.s3.setScalar(0); basics.m4.compose(basics.V(), basics.q, basics.s3);
        dust.pelletMesh.setMatrixAt(pIdx, basics.m4);
        dust.pelletMesh.instanceMatrix.needsUpdate = true;
        hud.updateBloomBadges();
        if (scoring.pelletsCollected >= scoring.dustTarget() && session.celebrate <= 0) {
          sound.AudioEngine.playBeaconChime(true);
          beacon.burstBeaconSparks(session.pos, session.nrm, true);
          return scoring.finishBoard(true);
        }
      }

      if (controls.running && scoring.geodePowerTimer <= 0) scoring.pursuitTime += dt;
      const scatterPhase = scoring.pursuitTime % 25 < scoring.difficulty().scatter;
      const frightened = scoring.geodePowerTimer > 0;
      const warnFlash = frightened && scoring.geodePowerTimer < 2.5 && Math.sin(time * 22) > 0;

      for (const e of pursuit.enemies) {
        if (e.state === 'sleeping' && controls.running && !frightened &&
            (session.pos.distanceTo(e.pos) < 6 || scoring.pelletsCollected >= scoring.dustTarget() * 0.7)) {
          e.state = 'waking';
          e.release = scoring.pursuitTime + 1.2;
          sound.AudioEngine.playEnemyWake();
        }
        if (e.state === 'waking' && scoring.pursuitTime >= e.release) e.state = 'active';
        if (controls.running && e.to < 0 && e.state !== 'sleeping' && scoring.pursuitTime >= e.release) {
          planEnemyStep(e, frightened, scatterPhase);
        }

        if (e.to >= 0) {
          const len = planet.cells[e.cur].dir.angleTo(planet.cells[e.to].dir) * basics.R;
          const pressure = 0.12 * scoring.pelletsCollected / scoring.dustTarget();
          const eSpeed = e.state === 'eaten' ? 4.4 : (frightened ? 1.65 : scoring.difficulty().speed + pressure);
          e.t += eSpeed * dt / Math.max(0.1, len);
          if (e.t >= 1) { e.cur = e.to; e.to = -1; e.t = 0; }
        }

        const eA = planet.cells[e.cur].dir, eB = e.to >= 0 ? planet.cells[e.to].dir : eA;
        e.nrm.copy(eA).lerp(eB, e.t).normalize();
        const eH = planet.heightAt(e.nrm, planet.pathDist(e.nrm));
        e.pos.copy(e.nrm).multiplyScalar(eH);
        if (e.to >= 0) {
          tmpTgt.copy(eB).sub(eA).projectOnPlane(e.nrm).normalize();
          e.fwd.lerp(tmpTgt, 1 - Math.exp(-dt * 10));
        }
        e.fwd.projectOnPlane(e.nrm).normalize();
        tmpAxis.crossVectors(e.nrm, e.fwd).normalize();
        basics.m4.makeBasis(tmpAxis, e.nrm, e.fwd);
        e.grp.quaternion.setFromRotationMatrix(basics.m4);
        e.grp.position.copy(e.pos);
        if (e.state === 'waking') e.grp.position.addScaledVector(e.nrm, 0.12 + 0.08 * Math.sin(time * 24));

        const asleep = e.state === 'sleeping';
        e.grp.scale.y = asleep ? 0.44 : e.state === 'waking' ? 0.84 + 0.22 * Math.sin(time * 30) : 1.06;
        for (const eye of e.eyes) eye.visible = !asleep;
        e.eyeMat.emissiveIntensity = e.state === 'waking' ? 1.8 + 0.8 * Math.sin(time * 28) : 0.7;
        if (asleep) {
          e.bodyMat.color.setHex(0x534666);
          e.bodyMat.emissive.setHex(0x140e20);
        } else if (e.state === 'eaten') {
          e.body.visible = false; e.crest.visible = false;
        } else if (frightened) {
          e.body.visible = true; e.crest.visible = true;
          e.bodyMat.color.setHex(warnFlash ? 0xe6f8ff : 0x1b7cff);
          e.bodyMat.emissive.setHex(warnFlash ? 0x62d4ff : 0x0a3899);
        } else {
          e.body.visible = true; e.crest.visible = true;
          e.bodyMat.color.setHex(e.baseColor); e.bodyMat.emissive.setHex(e.baseEmissive);
        }

        if (e.state === 'active' && e.to >= 0 && !basics.reduce) {
          e.trailTimer -= dt;
          if (e.trailTimer <= 0) {
            e.trailTimer = 0.34;
            tracks.spawnDust(e.pos, e.nrm, e.fwd);
          }
        }

        const ePh = time * (frightened ? 14 : 10) + e.phase;
        e.body.position.y = 0.48 + Math.abs(Math.sin(ePh)) * 0.05;
        e.legs.forEach(lg => {
          const sp = Math.sin(ePh + lg.idx * 1.6);
          lg.mesh.rotation.x = sp * 0.42;
        });

        const separation = session.pos.distanceTo(e.pos);
        if (controls.running) scoring.trackNearMiss(e, separation, dt);
        if (controls.running && e.state === 'active' && session.celebrate <= 0 && separation < 0.88) {
          if (frightened) {
            e.state = 'eaten';
            const points = 200 * 2 ** scoring.powerChain;
            scoring.powerChain++;
            scoring.aliensEaten++;
            scoring.addPoints(points);
            sound.AudioEngine.playEatAlien();
            beacon.burstBeaconSparks(e.pos, e.nrm, true);
            scoring.floatPoints(e.pos, `Chomp +${scoring.formatScore(points)}`);
          } else if (scoring.invulnTimer <= 0) {
            scoring.lives--;
            hud.updateBloomBadges();
            sound.AudioEngine.playLoseLife();
            scoring.hitShake = 0.48;
            for (let sk = 0; sk < 5; sk++) tracks.spawnDust(session.pos, session.nrm, session.fwd);
            if (scoring.lives > 0) {
              scoring.invulnTimer = 2.2;
              resetBloomPositions();
              scoring.showToast(`Caught! Lives left: ${scoring.lives}`, 1400);
              break;
            } else {
              scoring.finishBoard(false);
              break;
            }
          }
        }
      }
    }

  }

  Object.assign(pursuit, { spawnEnemies, updateArcade });
}
