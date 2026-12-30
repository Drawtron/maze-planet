import {createVault} from './vault.js';
import {createFirefly} from './firefly.js';
import {createGrove} from './grove.js';
import {createCrystal} from './crystal.js';
import { createTrail } from './trail.js';
import { createMemory } from './memory.js';
import { freshSeed, parseCode, planetCode, streams } from './seed.js';
import { worldDef } from './worlds.js';

import { createStone } from './stone.js';
import { createTemple } from './temple.js';

export function initSession(game) {
  const { session, sound, tracks, basics, planet, shaders, landscape, minerals, fauna, beacon, gems, hud, scoring, dust, pursuit, atmosphere, eruption, controls, daylight } = game;
  session.gameMode = 'exploration';
  session.rippleTrial = ['/ripple','/ripple/','/ripple/index.html'].includes(location.pathname);
  session.groveTrial=/^\/grove(?:\/index\.html|\/)?$/.test(location.pathname);
  session.grove=createGrove(game);
  session.firefly=createFirefly(game);
  session.vault=createVault(game);
  session.vaultTrial=['/vault','/vault/','/vault/index.html'].includes(location.pathname);
  session.seed = session.vaultTrial ? 0x37015f06 : session.groveTrial ? 0x9c42feb3 : session.rippleTrial ? 0xb59505a1 : (parseCode(location.hash.slice(1)) ?? freshSeed());
  // ---------- state & camera orbit ----------
  let terrain, props, savedChase = false;
  const stone = createStone(landscape, basics);
  session.stone = stone;
  session.temple = createTemple(game);
  session.trail = createTrail(game);
  session.memory = createMemory(game);
  session.crystal=createCrystal(game);
  // Cliff and companion are shelved. Start at the maze entrance with the staff.
  session.inPass=false;
  session.cur = 0;
  session.to = -1;
  session.t = 0;
  session.goal = 0;
  session.queue = [];
  session.auto = false;
  session.chase = false;
  session.celebrate = 0;
  session.geodeCelebrate = 0;
  session.flags = 0;
  session.camDist = 44;
  session.chaseBank = 0;
  session.chaseYaw = 0;
  session.chasePitch = 0.88;
  session.chaseDist = 4.75;
  session.chasePanX = 0;
  session.chasePanY = 0;
  session.orbitYaw = 0;
  session.orbitPitch = 0;
  session.orbitIdle = 0;
  const fwd = basics.V(0, 0, 1), camUp = basics.V(0, 1, 0), camPos = basics.V(0, 0, 30), look = basics.V(), pos = basics.V(), nrm = basics.V();

  function newMaze(level = 1, seed = session.seed, record = session.savedPlanet(seed)) {
    if (session.gameMode === 'bloom') switchMode(false, true);
    session.seed = seed;
    session.stage = record?.stage ?? level;
    session.awakened = !!record?.awakened && record.geodes.length === 3;
    session.clears = 0;
    scoring.showResults = false;
    controls.setAuto(false);
    const stream = streams(seed);
    session.code = planetCode(seed);
    session.world = worldDef(session.code);
    session.sunlit=session.code===session.first;
    landscape.palette(session.sunlit);
    daylight.syncTime();
    // File URLs and embedded previews can disallow history updates.
    try { history.replaceState(null, '', '#' + session.code); } catch { }
    session.flags = 0;
    session.surveyed = false;
    session.surveyMotif = null;
    session.geodeOrder=record?.geodes.slice() ?? [];
    session.journey = record?.journey?.slice() ?? [];
    session.lastNote = record?.lastNote ?? null;
    session.surveyUnlockCount = 0;
    session.pupFound = false;
    clearTimeout(scoring.boardTimer);
    clearTimeout(scoring.toastTimer);
    session.celebrate = session.geodeCelebrate = 0;
    scoring.boardTimer = null;
    scoring.planetNumber = level;
    if (level === 1) {
      scoring.runScore = scoring.longestChain = scoring.aliensEaten = 0;
      scoring.startingBest = scoring.bestScore;
    }
    basics.$('scoreHud').hidden = session.gameMode !== 'bloom';
    scoring.drawScore();
    document.querySelectorAll('.points').forEach(tag => tag.remove());

    basics.$('planetTitle').textContent = session.gameMode === 'bloom' ? `Planet ${level}` : (session.world.name || 'Maze Planet');
    basics.$('toast').classList.remove('on');
    controls.resetSteering();
    tracks.resetTracks();
    if (terrain) { terrain.removeFromParent(); terrain.geometry.dispose(); }
    if (props) minerals.releaseProps(props);
    planet.genMaze(false, stream);
    landscape.lastRegion = null;
    atmosphere.reset(daylight.dark(), stream('sky'), stream('weather'));
    eruption.reset(stream('eruption'));
    terrain = landscape.buildTerrain(); landscape.world.add(terrain);
    props = minerals.buildProps(stream); landscape.world.add(props);
    landscape.setBloom(false);
    fauna.seedWildlife(stream('wildlife'));
    shaders.terrainUniforms.uPoolDir.value.copy(planet.poolDir);
    shaders.terrainUniforms.uVolcDir.value.copy(planet.volcDir);

    eruption.volcano.position.copy(planet.volcDir).multiplyScalar(basics.R + planet.volcH(planet.volcDir));
    eruption.volcano.quaternion.setFromUnitVectors(basics.up, planet.volcDir);

    landscape.poolMesh.position.copy(planet.poolDir).multiplyScalar(basics.R - 0.16);
    landscape.poolMesh.quaternion.setFromUnitVectors(basics.up, planet.poolDir);

    const spawn = stream('spawn');
    do session.cur = Math.floor(spawn() * planet.cells.length); while (planet.blocked.has(session.cur));
    scoring.startCell = session.cur;
    session.grove.place(session.cur,stream('grove'));
    session.to = -1; session.t = 0; session.orbitYaw = 0; session.orbitPitch = 0; session.orbitIdle = 0;
    session.chaseYaw = 0; session.chasePitch = 0.88; session.chaseDist = 4.75; session.chasePanX = 0; session.chasePanY = 0;
    scoring.geodePowerTimer = 0; scoring.invulnTimer = 0; scoring.hitShake = 0; scoring.lives = 3;
    beacon.flag.visible = true;
    newGoal();
    gems.spawnGeodes(stream('geodes'));
    dust.spawnPellets();
    pursuit.spawnEnemies(stream('enemies'));
    hud.updateFlagsBadge();
    const p = planet.cells[session.cur].dir;
    stone.place(p, planet.heightAt(p,0));
    session.temple.place(scoring.startCell);
    session.trail.place(seed,session.cur);
    sound.AudioEngine.tune(seed);
    if (record) {
      session.flags = record.flags;
      session.clears = record.clears;
      session.surveyed = !!record.surveyed;
      session.surveyMotif = Array.isArray(record.surveyMotif) ? record.surveyMotif.slice() : null;
      session.pupFound = !!record.pupFound;
      for (const index of record.geodes) {
        const gem = gems.geodes[index];
        gem.collected = true;
        gem.wrap.visible = false;
      }
      gems.geodesCollected = record.geodes.length;
      gems.syncGeodeRewards();
      gems.seepage.rebuild(gems.geodes, session.gameMode === 'exploration', session.world.rule);
      hud.updateFlagsBadge();
      // Legacy checkpoint goals moved every time a flag was reached. Keep this seed's exit.
    }
    session.memory.reset(record?.visited ?? [session.cur]);
    returnToStone(record?.cell === session.goal ? session.temple.approachCell : record?.cell, false);
    session.memory.mark(session.cur);
    session.crystal.sync();
    session.reveal=0;
    beacon.flag.visible=session.hasStaff;
    hud.updateFlagsBadge();
    session.checkpoint();
    if(session.rippleTrial && seed===0xb59505a1)
      scoring.showToast(basics.reduce?'Reduced motion · Tap Try ripple to opt in':'Tap Ping and watch the paths',2800);
    else if (session.hasStaff && session.world.toast) scoring.showToast(session.world.toast, 2400);
  }

  function returnToStone(cell = scoring.startCell, save = true) {
    controls.setAuto(false);
    controls.resetSteering();
    beacon.resetPing();
    session.firefly.reset();
    session.vault.reset();
    session.crystal.cancelPickup();
    session.temple?.cancelImmediate?.();
    controls.snapCamera = true;
    session.cur = cell;
    session.trail.reset();
    game.alien.resetGait();
    session.to = -1;
    session.t = session.orbitYaw = session.orbitPitch = session.orbitIdle = 0;
    session.chaseYaw = 0; session.chasePitch = 0.88; session.chasePanX = 0; session.chasePanY = 0;
    session.queue = session.gameMode === 'bloom' ? [] : planet.route(session.cur, session.goal);
    const n = planet.cells[session.cur].dir, any = [...planet.cells[session.cur].open][0];
    fwd.copy(planet.cells[any].dir).sub(n).projectOnPlane(n).normalize();
    camPos.copy(n).multiplyScalar(session.camDist);
    camUp.copy(fwd);
    controls.syncStone();
    if (save) session.checkpoint();
  }

  function switchMode(active, silent = false, tierOverride = null) {
    if (session.temple.active || (active && !session.hasStaff)) return;
    if (active === (session.gameMode === 'bloom')) return;
    if (active) {
      if (scoring.boardTimer !== null) {
        clearTimeout(scoring.boardTimer);
        newGoal(session.goal);
      }
      savedChase = session.chase;
      const maxUnlocked = typeof session.maxBloomTier === 'function' ? session.maxBloomTier() : Math.min(5, session.clears + 1);
      const chosenTier = tierOverride !== null
        ? Math.max(1, Math.min(maxUnlocked, tierOverride))
        : Math.min(5, session.clears + 1);
      scoring.planetNumber = chosenTier;
      scoring.runScore = scoring.longestChain = scoring.aliensEaten = 0;
      scoring.startingBest = scoring.bestScore;
      scoring.drawScore();
    }
    if (active) session.checkpoint(scoring.startCell);
    session.gameMode = active ? 'bloom' : 'exploration';
    eruption.clearFront();
    tracks.resetTracks();
    landscape.setBloom(active);
    controls.setCamera(active, !active && savedChase);
    returnToStone(scoring.startCell, false);
    session.celebrate = session.geodeCelebrate = 0;
    scoring.geodePowerTimer = scoring.invulnTimer = scoring.hitShake = 0;
    scoring.lives = 3;
    beacon.flag.visible = !active;

    basics.$('scoreHud').hidden = !active;
    basics.$('bAuto').hidden = basics.$('bDrive').hidden = basics.$('bAutoBar').hidden = active;
    basics.$('planetTitle').textContent = active ? 'The Bloom · ' + scoring.planetNumber : (session.world?.name || 'Maze Planet');
    document.querySelectorAll('.points').forEach(tag => tag.remove());
    const stream = streams(session.seed);
    gems.switchGeodes(active, stream('geodes'));
    dust.spawnPellets();
    pursuit.spawnEnemies(stream('enemies'));
    hud.updateFlagsBadge();
    if (!active) session.checkpoint();
    if (silent) return;
    stone.pulse(active);
    sound.AudioEngine.playStone(active);
    scoring.showToast(active ? 'Collect ' + scoring.dustTarget() + ' dust · ' + pursuit.enemies.length + ' aliens' : 'Resonance Stone · Exploration', 1700);
  }

  function newGoal() {
    scoring.boardTimer = null;
    session.goal = planet.farthest(scoring.startCell);
    const p = planet.cells[session.goal].dir;
    beacon.flag.position.copy(p).multiplyScalar(planet.heightAt(p, 0));
    beacon.flag.quaternion.setFromUnitVectors(basics.up, p);
    session.queue = planet.route(session.cur, session.goal);
  }

  Object.assign(session, { fwd, camUp, camPos, look, pos, nrm, newMaze, returnToStone, switchMode, newGoal });
}
