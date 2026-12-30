import { Clock } from 'three';
import { BUILD } from './version.js';

export function initLoop({ loop, sound, basics, planet, graphics, landscape, fauna, beacon, gems, alien, scoring, dust, pursuit, tracks, winds, cosmos, atmosphere, eruption, session, controls, steering, view, daylight, observatory }) {
  const clock = new Clock();
  let elapsed = 0, manualClock = false;
  const devEl = basics.$('devHud');
  let fpsFrames = 0, fpsMark = performance.now(), fpsVal = 60, msVal = 16.7, devMark = 0;
  function updateDevHud(nowMs) {
    if (!devEl) return;
    fpsFrames++;
    const span = nowMs - fpsMark;
    if (span >= 350) {
      fpsVal = (fpsFrames * 1000) / span;
      msVal = span / fpsFrames;
      fpsFrames = 0;
      fpsMark = nowMs;
    }
    if (nowMs - devMark < 350) return;
    devMark = nowMs;
    const fpsInt = Math.round(fpsVal);
    const cls = fpsInt < 30 ? 'fpsBad' : fpsInt < 45 ? 'fpsWarn' : '';
    const calls = graphics.renderer.info.render.calls;
    const code = session.code || '';
    devEl.innerHTML =
      `<div class="devRow">v${BUILD.version} · <span class="${cls}">${fpsInt} fps</span> (${msVal.toFixed(1)}ms) · ${calls} dc</div>` +
      `<div class="devRow devNote">${code} · c${session.cur} · ${BUILD.note}</div>`;
  }
  let lastPress=-1;
  function tick(rawDt) {
    try {
      const dt = Math.min(Math.max(0, rawDt), 0.05);
      controls.pollGamepad(dt);
      if (controls.entryPanel.open || controls.journeyPanel.open || controls.resultsPanel.open || controls.pausePanel.open || observatory?.panel?.open) {
        sound.AudioEngine.quiet();
        return;
      }
      elapsed += dt;
      const time = elapsed;
      const showResults = scoring.showResults;
      scoring.showResults = false;
      if (session.celebrate > 0) session.celebrate -= dt;
      if (session.geodeCelebrate > 0) session.geodeCelebrate -= dt;
      const jumping=session.vault.flying;
      session.vault.advance(dt);
      if (!jumping && !controls.snapCamera && !showResults && session.to < 0 && session.celebrate <= 0) steering.pickNext();

      // Arcade geodes grant a sprint only during the power window.
      const speedMult = session.gameMode === 'exploration' ? (1 + gems.geodesCollected * 0.12)*session.firefly.multiplier : (scoring.geodePowerTimer > 0 ? 1.12 : 1);
      const bounceMult = 1 + gems.geodesCollected * 0.16;

      let moving = false;
      if (session.to >= 0) {
        if (session.hasStaff && !session.auto) {
          const n = planet.cells[session.cur].dir;
          const d = session.gameMode === 'bloom' ? controls.requested : steering.inputDir(n);
          const dir = planet.cells[session.to].dir.clone().sub(n).normalize();
          // A rotating chase camera must never turn a held key into a reversal.
          const canReverse=session.gameMode==='bloom' || lastPress!==controls.press;
          lastPress=controls.press;
          if (d && canReverse && dir.dot(d) < (session.gameMode === 'bloom' ? -0.72 : -0.5)) {
            const c = session.cur; session.cur = session.to; session.to = c; session.t = 1 - session.t;
            if(session.chase && session.gameMode==='exploration')controls.backStep=controls.press;
            controls.clearTurn();
            for (let sk = 0; sk < 3; sk++) tracks.spawnDust(session.pos, session.nrm, session.fwd);
          }
        }
        const len = planet.cells[session.cur].dir.angleTo(planet.cells[session.to].dir) * basics.R;
        session.t += (session.hasStaff ? (session.auto ? 2.3 : 2.65)*speedMult : session.approachSpeed) * dt / len;
        moving = true;
        if (session.t >= 1) {
          if (session.gameMode === 'bloom') {
            scoring.trail.push(session.cur);
            if (scoring.trail.length > 5) scoring.trail.shift();
          }
          controls.previousCell = session.cur; session.cur = session.to; session.to = -1; session.t = 0; steering.arrive();
        }
      }

      const A = planet.cells[session.cur].dir, B = session.to >= 0 ? planet.cells[session.to].dir : A;
      session.nrm.copy(A).lerp(B, session.t).normalize();
      const h = planet.heightAt(session.nrm, planet.pathDist(session.nrm));
      session.pos.copy(session.nrm).multiplyScalar(h);

      session.vault.position(dt);
      let turnRate = 0;
      if (session.to >= 0) {
        const tgt = B.clone().sub(A).projectOnPlane(session.nrm).normalize();
        const crossTurn = basics.V().crossVectors(session.fwd, tgt).dot(session.nrm);
        turnRate = Math.max(-1, Math.min(1, crossTurn * 3.5));
        // Linear interpolation collapses at a 180-degree turn. Rotate in
        // the local tangent plane and choose a consistent side at dead ends.
        const angle=Math.atan2(Math.abs(crossTurn)<1e-6 ? 0 : crossTurn,session.fwd.dot(tgt));
        session.fwd.applyAxisAngle(session.nrm,angle*(1-Math.exp(-dt*9)));
      }
      session.fwd.projectOnPlane(session.nrm).normalize();
      const xAxis = basics.V().crossVectors(session.nrm, session.fwd).normalize();
      basics.m4.makeBasis(xAxis, session.nrm, session.fwd);
      alien.rider.quaternion.setFromRotationMatrix(basics.m4);
      alien.rider.position.copy(session.pos);
      controls.syncStone();
      session.stone.update(dt,time);
      session.temple.update(dt,time);
      session.temple.positionRider(alien.rider);
      if (session.hasStaff) {
        sound.AudioEngine.motion(moving);
        session.trail.update(dt,moving);
      }
      session.memory.update(session.hasStaff, !session.chase, session.gameMode === 'bloom');
      landscape.updateRegionLabel(session.nrm);

      const volcProx = Math.max(0, 1 - session.nrm.angleTo(planet.volcDir) / 0.95);
      alien.animateAlien(dt, time, moving, turnRate, speedMult, bounceMult, h, xAxis, volcProx);
      session.grove.update(dt,time);
      session.vault.update(time);
      session.crystal.update(dt,time);
      session.firefly.update(dt,time);
      view.updateView(dt, moving, turnRate);
      daylight.updateLighting(dt, time, volcProx);
      if (session.hasStaff) beacon.updateBeacon(dt, time);
      if (session.hasStaff) eruption.updateEruption(dt, time);
      if (session.hasStaff && !session.vault.flying) gems.updateGeodes(dt, time);
      pursuit.updateArcade(dt, time);
      if (scoring.showResults) return;
      winds.updateWind(dt, time);
      tracks.updateTracks(dt, moving && !session.trail.wet);
      beacon.updateSparks(dt, time);
      cosmos.updateSpace(dt, time);

      dust.updatePickup(dt);
      if (session.hasStaff) fauna.updateWildlife(dt, time);
      atmosphere.updateWeather(dt);
      if (session.hasStaff) atmosphere.updateSkyEvent(dt);
      graphics.renderer.render(graphics.scene, graphics.camera);
      updateDevHud(performance.now());
      if (showResults) controls.resultsPanel.showModal();
      if (!window.__mazeBooted) {
        document.getElementById('launch').remove();
        document.body.classList.add('ready');
        window.__mazeBooted = true;
        controls.showEntry();
      }
    } catch (err) {
      basics.showErr('Render error: ' + err.message);
    }
  }

  function frame() {
    if (!manualClock) tick(clock.getDelta());
    requestAnimationFrame(frame);
  }

  function setManualClock(v) {
    manualClock = !!v;
    clock.getDelta();
  }

  function step(dt = 1 / 60, count = 1) {
    for (let i = 0; i < count; i++) tick(dt);
  }

  addEventListener('resize', () => {
    graphics.camera.aspect = innerWidth / innerHeight;
    graphics.camera.updateProjectionMatrix();
    graphics.fitPixelRatio();
    graphics.renderer.setSize(innerWidth, innerHeight);
  });

  function start() {
    controls.syncControls();
    session.newMaze();
    frame();
  }

  function resetTime() {
    elapsed = 0;
    clock.getDelta();
  }

  Object.assign(loop, { start, setManualClock, step, resetTime, time: () => elapsed });
}
