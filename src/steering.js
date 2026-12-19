export function initSteering({ steering, basics, sound, planet, graphics, beacon, gems, hud, scoring, session, controls, observatory }) {
  function inputDir(n) {
    const e = graphics.camera.matrixWorld.elements;
    const right = basics.V(e[0], e[1], e[2]), cu = basics.V(e[4], e[5], e[6]), cf = basics.V(-e[8], -e[9], -e[10]);
    const upT = cu.add(cf).projectOnPlane(n).normalize(), rt = right.projectOnPlane(n).normalize(), d = basics.V();
    if (controls.keys.has('up') || controls.controllerDirection === 'up') d.add(upT);
    if (controls.keys.has('down') || controls.controllerDirection === 'down') d.sub(upT);
    if (controls.keys.has('right') || controls.controllerDirection === 'right') d.add(rt);
    if (controls.keys.has('left') || controls.controllerDirection === 'left') d.sub(rt);
    return d.lengthSq() > 0 ? d.normalize() : null;
  }
  // Choose in the local tangent plane so turns work across cube-face seams.
  function exitDirection(from, end) {
    const normal = planet.cells[from].dir;
    return planet.cells[end].dir.clone().projectOnPlane(normal).normalize();
  }
  function pickArcadeExit() {
    if (!controls.running && !controls.requested) return;
    const exits = planet.cells[session.cur].open;
    const heading = controls.previousCell < 0 ? session.fwd : exitDirection(session.cur, controls.previousCell).negate();
    let straight = -1, turn = -1, alignment = -Infinity, match = 0.62;
    if (controls.requested) controls.requested.projectOnPlane(planet.cells[session.cur].dir).normalize();
    for (const next of exits) {
      const dir = exitDirection(session.cur, next);
      const score = controls.requested ? dir.dot(controls.requested) : 0;
      if (score > match) { match = score; turn = next; }
      if (next === controls.previousCell) continue;
      const forward = dir.dot(heading);
      if (forward > alignment) { alignment = forward; straight = next; }
    }
    if (turn >= 0) {
      session.to = turn;
      controls.clearTurn();
    } else if (controls.running || exits.size === 1) {
      // Continue through bends. Stop at a dead end until the player reverses.
      session.to = straight;
      if (exits.size !== 2 || alignment < 0.5) controls.clearTurn();
    } else {
      controls.clearTurn();
      return;
    }
    if (session.to >= 0) controls.running = true;
    session.t = 0;
  }
  function autoTarget() {
    if (!session.surveyed) {
      const remaining = gems.geodes.filter(g => !g.collected);
      if (remaining.length) {
        const dist = planet.bfs(session.cur).dist;
        let best = remaining[0].cell, bestD = Infinity;
        for (const g of remaining) {
          if (dist[g.cell] >= 0 && dist[g.cell] < bestD) { bestD = dist[g.cell]; best = g.cell; }
        }
        return best;
      }
    }
    return session.goal;
  }
  function pickNext() {
    if (!session.hasStaff) {
      if(session.inPass)return;
      if (session.approach.length && (controls.keys.has('up') || controls.controllerDirection==='up')) {
        session.to=session.approach.shift();
        session.t=0;
      }
      return;
    }
    if (session.gameMode === 'bloom') return pickArcadeExit();
    if (session.temple?.active) return;
    if (session.auto) {
      if (!session.queue.length) session.queue = planet.route(session.cur, autoTarget());
      if (session.queue.length) { session.to = session.queue.shift(); session.t = 0; }
      return;
    }
    const n = planet.cells[session.cur].dir, d = inputDir(n); if (!d) return;
    // Allow leaving the path at the foot of the Observatory stairs to solemnly ascend the off-path temple
    if (session.temple && session.cur === session.temple.approachCell && session.temple.cell >= 0) {
      if (d.dot(session.temple.faceDir) > 0.52) {
        session.temple.beginAscent();
        return;
      }
    }
    let best = -1, bd = 0.35;
    for (const k of planet.cells[session.cur].open) {
      if (k === session.temple?.cell) continue;
      const dir = planet.cells[k].dir.clone().sub(n).projectOnPlane(n).normalize(), s = dir.dot(d);
      if (s > bd) { bd = s; best = k; }
    }
    if (best >= 0) { session.to = best; session.t = 0; }
  }
  function arrive() {
    if (session.gameMode !== 'exploration') return;
    if (!session.hasStaff) return;
    session.memory.mark(session.cur);
    if (session.cur === session.goal) {
      session.flags++;
      const firstSurvey = gems.geodesCollected >= 3 && !session.surveyed;
      if (firstSurvey) {
        session.surveyed = true;
        session.surveyMotif = sound.AudioEngine.surveyPhrase(session.journey);
        session.surveyUnlockCount = (session.surveyUnlockCount || 0) + 1;
        session.celebrate = 2.2;
        if (session.auto) controls.setAuto(false);
        sound.AudioEngine.playSurveyResolution(session.surveyMotif);
        beacon.burstBeaconSparks(beacon.flag.position, planet.cells[session.goal].dir, true);
        scoring.showToast(session.observatoryVisited ? 'Planet surveyed · Song saved' : 'Song saved · Climb the Observatory stairs near the stone', 4000);
        observatory?.syncUnlock?.();
      } else if (session.surveyed) {
        session.celebrate = 1.5;
        if (session.auto) controls.setAuto(false);
        sound.AudioEngine.playBeaconChime(false);
        beacon.burstBeaconSparks(beacon.flag.position, planet.cells[session.goal].dir, false);
        scoring.showToast(session.observatoryVisited ? 'Survey complete · Open Observatory or The Bloom' : 'Find the Observatory stairs near the stone', 1800);
      } else {
        session.celebrate = 1.5;
        sound.AudioEngine.playBeaconChime(false);
        beacon.burstBeaconSparks(beacon.flag.position, planet.cells[session.goal].dir, false);
        const left = Math.max(0, 3 - gems.geodesCollected);
        scoring.showToast(`Flag reached! · Find ${left} more ${left === 1 ? 'geode' : 'geodes'} to unlock Observatory`, 2200);
      }
      hud.updateFlagsBadge();
      const next = planet.farthest(session.cur);
      session.goal = next;
      scoring.boardTimer = setTimeout(() => session.newGoal(next), 750);
    } else if (!session.auto) {
      session.queue = planet.route(session.cur, session.goal);
    }
    session.checkpoint();
  }

  Object.assign(steering, { inputDir, exitDirection, pickNext, arrive });
}
