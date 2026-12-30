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
    return session.temple.approachCell;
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
      if (session.cur === session.temple.approachCell && gems.geodesCollected === 3) {
        session.temple.beginAscent();
        return;
      }
      if (!session.queue.length) session.queue = planet.route(session.cur, autoTarget());
      if (session.queue.length) { session.to = session.queue.shift(); session.t = 0; }
      return;
    }
    if(session.chase && controls.backStep===controls.press)return;
    const n = planet.cells[session.cur].dir;
    const queued = controls.takeWalkTurn?.(n);
    const held = inputDir(n);
    function exitToward(d) {
      let best = -1, bd = 0.35;
      for (const k of planet.cells[session.cur].open) {
        const dir = planet.cells[k].dir.clone().sub(n).projectOnPlane(n).normalize(), s = dir.dot(d);
        if (s > bd) { bd = s; best = k; }
      }
      return best;
    }
    let best = -1;
    if (queued && queued.lengthSq() > 1e-9) {
      best = exitToward(queued);
      // No exit that way here: keep the turn for the next junction and follow the held direction.
      if (best < 0 && held) controls.keepWalkTurn?.(queued);
    }
    if (best < 0 && held) best = exitToward(held);
    if (best >= 0 && best === session.temple.cell && session.gameMode === "exploration") return session.temple.beginAscent();
    if(best>=0){
      if(session.chase && exitDirection(session.cur,best).dot(session.fwd)<-0.7)
        controls.backStep=controls.press;
      session.firefly?.depart(session.cur,best);
      session.to=best;session.t=0;
    }
  }
  function arrive() {
    if (session.gameMode !== 'exploration' || !session.hasStaff) return;
    session.firefly?.arrive(session.cur);
    session.memory.mark(session.cur);
    session.checkpoint();
  }

  Object.assign(steering, { inputDir, exitDirection, pickNext, arrive });
}
