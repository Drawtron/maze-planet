import * as THREE from 'three';

import { freshSeed, parseCode } from './seed.js';

export function initControls({ controls, basics, sound, planet, graphics, beacon, scoring, dust, session, observatory }) {
  // ---------- input, drag-to-orbit & pinch-to-zoom ----------
  const keys = new Set();
  controls.previousCell = -1;
  controls.requested = null;
  controls.running = false;
  let queuedButton = null, pendingWalk = null, pendingCells = 0;
  function takeWalkTurn(normal) {
    const pending = pendingWalk; pendingWalk = null;
    return pending?.projectOnPlane(normal).normalize() || null;
  }
  // A queued turn that had no exit at this cell waits for the next junction, for two cells at most.
  function keepWalkTurn(dir) {
    if (pendingWalk || ++pendingCells > 2) { pendingCells = 0; return; }
    pendingWalk = dir;
  }
  function clearTurn() {
    controls.requested = null;
    pendingWalk = null;
    queuedButton?.classList.remove('queued');
    queuedButton = null;
  }
  controls.arcade = false;
  controls.snapCamera = false;
  controls.arcadeZoom = 1;
  // Standard gamepad button indices. Keep analog input separate from keyboard holds.
  const pausePanel = basics.$('pause');
  const resultsPanel = basics.$('results');
  const entryPanel = basics.$('entry'), journeyPanel = basics.$('newJourney');
  const entryStatus = basics.$('entryStatus');
  const enterButton = basics.$('enterMaze');
  let activating = false;

  function finishEntry() {
    entryPanel.close();
    clearTurn();
    keys.clear();
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
    syncControls();
  }
  function showEntry() {
    // Test harnesses exercise the game independently of browser permission.
    if (!__BENCHMARK__) entryPanel.showModal();
  }
  enterButton.onclick = async () => {
    if (activating || !entryPanel.open) return;
    activating = true;
    entryStatus.textContent = 'Listening for the planet…';
    let ok = false;
    try { ok = await sound.AudioEngine.activateFromGesture(); }
    catch (_) { /* Keep the entry dialog open and explain the fallback. */ }
    activating = false;
    if (!entryPanel.open) return;
    if (ok) finishEntry();
    else entryStatus.textContent = 'Audio needs a click or tap in this browser. Try again, or continue without sound.';
  };
  basics.$('enterMuted').onclick = () => {
    sound.AudioEngine.setEnabled(false);
    finishEntry();
  };
  entryPanel.oncancel = event => {
    event.preventDefault();
    entryStatus.textContent = 'Choose Enter the Maze or Continue without sound.';
  };

  function cancelJourney() {
    journeyPanel.close();
    basics.$('bNew').focus();
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
  }
  journeyPanel.oncancel = event => { event.preventDefault(); cancelJourney(); };
  basics.$('stayJourney').onclick = cancelJourney;
  basics.$('startJourney').onclick = () => {
    journeyPanel.close();
    sound.AudioEngine.init();
    togglePause();
    chosenBloomTier = null;
    session.newMaze(1, observatory.freshWorld(), null);
  };

  controls.controllerIndex = null;
  controls.controllerDirection = null;
  controls.previousButtons = 0;
  let usingController = false, gamepadAvailable = typeof navigator.getGamepads === 'function';
  let waitForNeutral = false;

  let lastLabel;
  let chosenBloomTier = null;
  function syncBloomTier() {
    const row = basics.$('bloomTierRow'), sel = basics.$('bloomTier');
    if (!row || !sel) return;
    const maxTier = typeof session.maxBloomTier === 'function' ? session.maxBloomTier() : 1;
    row.hidden = !session.hasStaff || maxTier <= 1;
    if (row.hidden) return;
    const defaultTier = Math.min(5, session.clears + 1);
    const current = chosenBloomTier !== null ? Math.min(maxTier, Math.max(1, chosenBloomTier)) : defaultTier;
    sel.replaceChildren();
    for (let t = 1; t <= maxTier; t++) {
      const best = scoring.tierBests?.[String(t)];
      sel.add(new Option(`Tier ${t}` + (best ? ` · Best ${scoring.formatScore(best)}` : ''), String(t)));
    }
    sel.value = String(current);
  }
  basics.$('bloomTier')?.addEventListener('change', e => {
    chosenBloomTier = Number(e.target.value) || null;
  });
  function syncStone() {
    const label = session.gameMode === 'bloom' ? 'Leave Bloom' :
      session.cur === scoring.startCell && session.to < 0 ? 'The Bloom' : 'To stone';
    if (lastLabel === label) return;
    lastLabel = label;
    basics.$('bMode').textContent = basics.$('pauseMode').textContent = label;
    basics.$('bMode').hidden=session.rippleTrial;
  }

  function syncControls() {
    const isArcade = session.gameMode === 'bloom';
    syncStone();
    basics.$('bNew').textContent = 'New journey';
    basics.$('pad').classList.toggle('on', !session.auto && !usingController);
    basics.$('padStatus').textContent = controls.controllerIndex !== null ? 'Controller connected' :
      gamepadAvailable ? 'Press a button on a standard gamepad to connect' : 'Gamepad input unavailable in this browser';
    if (!session.hasStaff) {
      basics.$('hint').textContent=sound.AudioEngine.isEnabled()?'Follow the tone   /   Hold ↑ to walk':'Find the glow   /   Hold ↑ to walk';
      basics.$('guide').textContent='Use the arrows, WASD or the stick to follow the glow. Turn back at dead ends. On the ridge, hold forward.';
      return;
    }
    const movement = isArcade ? 'Tap to steer · Turn early to queue' : 'Hold to walk · Tap early to turn';
    basics.$('hint').textContent = usingController
      ? 'Left stick Walk · Right stick Look · A Ping · Start Pause'
      : movement + ' · Arrows / WASD · P Ping · C Camera · Esc Pause';
    basics.$('guide').textContent = controls.controllerIndex !== null
      ? 'Left stick or D-pad to steer. Right stick to look, R3 to recenter, A to ping or select, Y to cycle cameras, Start to pause, B to go back. Bumpers zoom. Tap early to turn at the next junction.'
      : 'Arrows or WASD to steer. C for camera, P for ping, T for lighting, M for sound and Esc to pause. Left-drag to orbit from any angle, right-drag (or Shift+drag) to pan framing, scroll to zoom, double-click to recenter.' +
        (isArcade ? ' Tap before an intersection to queue a turn.' : '');
    if(!isArcade){
      if(basics.isMobile && !usingController) basics.$('guide').textContent='Hold an arrow to walk. Slide between arrows or tap early to turn at the next junction. Drag the scene to look around.';
      basics.$('guide').textContent += ' Gather three geodes. Ping at a fork. Turquoise sparks lead toward geodes, gold leads to the Observatory. Catch pink fireflies for four fast steps. A caught firefly also lights a shortcut. Follow the pink arc with Vault, V or gamepad X. Vaulting spends any remaining speed.';
    }
  }

  function setControllerInput(active) {
    if (usingController === active) return;
    if (!active && controls.controllerDirection) {
      controls.controllerDirection = null;
      waitForNeutral = true;
    }
    usingController = active;
    syncControls();
  }

  function togglePause() {
    if (entryPanel.open || journeyPanel.open || resultsPanel.open || (!pausePanel.open && session.celebrate > 0)) return;
    releasePad();
    keys.clear();
    clearTurn();
    document.querySelectorAll('#pad .held').forEach(button => button.classList.remove('held'));
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
    if (pausePanel.open) pausePanel.close();
    else {
      syncControls();
      syncBloomTier();
      codeInput.value = session.code;
      session.showSaves();
      sound.AudioEngine.showLocation();
      codeNote.textContent = loadHint;
      pausePanel.showModal();
    }
  }

  const codeInput = basics.$('planetCode'), codeNote = basics.$('seedNote');
  const loadHint = 'Load resumes saved planets. Codes share geography only.';
  codeInput.onfocus = () => codeInput.select();
  codeInput.oninput = () => { codeNote.textContent = loadHint; };
  basics.$('copyCode').onclick = async () => {
    codeInput.value = session.code;
    try {
      await navigator.clipboard.writeText(session.code);
      codeNote.textContent = 'Current planet code copied.';
    } catch {
      codeInput.focus();
      codeInput.select();
      codeNote.textContent = 'Select Copy on your device to copy the code.';
    }
  };
  basics.$('planetForm').onsubmit = event => {
    event.preventDefault();
    const seed = parseCode(codeInput.value);
    if (seed === null) {
      codeNote.textContent = 'Use MP1 followed by a dash and 8 hex digits (0�9, A�F).';
      codeInput.focus();
      return;
    }
    togglePause();
    session.newMaze(1, seed);
  };

  basics.$('bMenu').onclick = basics.$('resume').onclick = togglePause;
  pausePanel.oncancel = event => { event.preventDefault(); togglePause(); };
  basics.$('pauseMode').onclick = () => { togglePause(); basics.$('bMode').click(); };
  addEventListener('pointerdown', () => {
    setControllerInput(false);
    if (!entryPanel.open) sound.AudioEngine.init();
  }, true);

  function padDirection(x, y, buttons, previous) {
    if (buttons & (1 << 12)) return 'up';
    if (buttons & (1 << 13)) return 'down';
    if (buttons & (1 << 14)) return 'left';
    if (buttons & (1 << 15)) return 'right';
    const ax = Math.abs(x), ay = Math.abs(y);
    if (Math.max(ax, ay) < (previous ? 0.32 : 0.55)) return null;
    // Keep the current axis near diagonals so minor thumb motion cannot queue a turn.
    const horizontal = previous === 'left' || previous === 'right';
    if (ax > ay + (previous ? (horizontal ? -0.14 : 0.14) : 0)) return x < 0 ? 'left' : 'right';
    return y < 0 ? 'up' : 'down';
  }

  function moveMenuFocus(panel, direction) {
    const buttons = [...panel.querySelectorAll('button:not([hidden]):not(:disabled),summary')].filter(b=>b.getClientRects().length);
    const active = buttons.includes(document.activeElement) ? document.activeElement : buttons[0];
    if (!active) return;
    const origin = active.getBoundingClientRect();
    const horizontal = direction === 'left' || direction === 'right';
    const sign = direction === 'up' || direction === 'left' ? -1 : 1;
    let best = null, shortest = Infinity;
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      const dx = box.left + box.width / 2 - origin.left - origin.width / 2;
      const dy = box.top + box.height / 2 - origin.top - origin.height / 2;
      const advance = sign * (horizontal ? dx : dy);
      if (advance <= 1 || (horizontal && Math.abs(dy) > 1)) continue;
      const distance = advance + Math.abs(horizontal ? dy : dx) * 0.4;
      if (distance < shortest) { shortest = distance; best = button; }
    }
    if (!best && panel === resultsPanel) best = buttons.find(button => button !== active);
    if (best) best.focus();
  }

  function controllerLost() {
    const wasPlaying = usingController && !entryPanel.open && !journeyPanel.open && !pausePanel.open && !resultsPanel.open;
    controls.controllerIndex = controls.controllerDirection = null;
    controls.previousButtons = 0;
    usingController = false;
    waitForNeutral = true;
    if (wasPlaying) {
      clearTurn();
      togglePause();
    }
    syncControls();
  }

  function pollGamepad(dt) {
    if (!gamepadAvailable || document.hidden || !document.hasFocus()) return;
    let pads;
    try { pads = navigator.getGamepads(); }
    catch {
      gamepadAvailable = false;
      controllerLost();
      return;
    }
    let pad = controls.controllerIndex === null ? null : pads[controls.controllerIndex];
    if (controls.controllerIndex !== null && (!pad || !pad.connected)) {
      controllerLost();
      return;
    }
    if (!pad) {
      for (const candidate of pads) {
        if (candidate?.connected && candidate.mapping === 'standard') { pad = candidate; break; }
      }
      if (!pad) return;
      controls.controllerIndex = pad.index;
      waitForNeutral = false;
      syncControls();
    }
    let buttons = 0;
    for (let i = 0; i < Math.min(16, pad.buttons.length); i++) {
      if (pad.buttons[i].pressed) buttons |= 1 << i;
    }
    const pressed = buttons & ~controls.previousButtons;
    controls.previousButtons = buttons;
    const direction = padDirection(pad.axes[0] || 0, pad.axes[1] || 0, buttons, controls.controllerDirection);
    const lookX=stickLook(pad.axes[2] || 0), lookY=stickLook(pad.axes[3] || 0);
    if (waitForNeutral) {
      if (!buttons && !direction && !lookX && !lookY) waitForNeutral = false;
      return;
    }
    const changed = direction && direction !== controls.controllerDirection;
    controls.controllerDirection = direction;
    if (pressed || changed || lookX || lookY) {
      setControllerInput(true);
      if (!entryPanel.open) sound.AudioEngine.init();
    }
    const frontPanel = entryPanel.open ? entryPanel : journeyPanel.open ? journeyPanel : null;
    if (frontPanel) {
      if (frontPanel === journeyPanel && (pressed & (2 | (1 << 9)))) cancelJourney();
      else if (pressed & 1) {
        const focused = document.activeElement;
        if (frontPanel.contains(focused) && focused.matches('button')) focused.click();
      } else if (changed) moveMenuFocus(frontPanel, direction);
      return;
    }
    if (observatory.panel?.open) {
      if (pressed & 2) observatory.close();
      else if (pressed & 1) basics.$('obsVisit').click();
      return;
    }
    const panel = resultsPanel.open ? resultsPanel : pausePanel.open ? pausePanel : null;
    if (panel) {
      if (pressed & 2) {
        if (panel === resultsPanel) basics.$('backToMaze').click();
        else togglePause();
      } else if (panel === pausePanel && (pressed & (1 << 9))) togglePause();
      else if (pressed & 1) {
        const focused = document.activeElement;
        if (panel.contains(focused) && focused.matches('button,summary')) focused.click();
      } else if (changed) moveMenuFocus(panel, direction);
      return;
    }
    if (pressed & (1 << 9)) { togglePause(); return; }
    if (changed) steer(direction, true);
    if (pressed & 4) session.vault.launch();
    if (pressed & 1) beacon.triggerPing();
    if (pressed & (1 << 3)) cycleCamera();
    if (!session.temple?.active) {
      if (lookX || lookY) gamepadLook(lookX,lookY,dt);
      if (pressed & (1 << 11)) recenterLook();
      const zoom = (buttons >> 4 & 1) - (buttons >> 5 & 1);
      if (zoom) zoomBy(zoom * (session.chase ? 6 : 12) * dt);
    }
  }

  function resetSteering() {
    scoring.resetChains();
    dust.pickupAge = 1;
    dust.mouthGlow.visible = false;
    for (const mote of dust.dustTrail) mote.visible = false;
    scoring.pursuitTime = 0;
    scoring.trail.length = 0;
    releasePad();
    keys.clear();
    controls.backStep=-1;
    controls.previousCell = -1;
    clearTurn();
    controls.running = false;
    controls.snapCamera = session.gameMode === 'bloom';
    document.querySelectorAll('#pad .held').forEach(button => button.classList.remove('held'));
  }
  controls.press=0;
  function steer(direction, fromController = false) {
    controls.press++;
    if (!fromController) keys.add(direction);
    if (session.auto) setAuto(false);
    if (session.gameMode !== 'bloom') {
      // One deliberately queued direction, consumed at the next cell only.
      const b = graphics.camera.matrixWorld.elements;
      const vertical = direction === 'up' || direction === 'down';
      const wanted = vertical ? basics.V(b[4]-b[8],b[5]-b[9],b[6]-b[10]) : basics.V(b[0],b[1],b[2]);
      if (direction === 'left' || direction === 'down') wanted.negate();
      // A stick or a thumb slides back to forward after an early turn; keep the turn.
      const ahead = session.to >= 0 && wanted.clone().projectOnPlane(session.nrm).normalize().dot(session.fwd) > 0.7;
      if (pendingWalk && ahead) return;
      pendingWalk = wanted; pendingCells = 0;
      return;
    }
    // Store the tap in the camera frame at press time, even if released before arrival.
    clearTurn();
    queuedButton = document.querySelector('#pad [data-d="' + direction + '"]');
    queuedButton.classList.add('queued');
    const basis = graphics.camera.matrixWorld.elements;
    const vertical = direction === 'up' || direction === 'down';
    controls.requested = vertical ? basics.V(basis[4]-basis[8], basis[5]-basis[9], basis[6]-basis[10])
                         : basics.V(basis[0], basis[1], basis[2]);
    if (direction === 'left' || direction === 'down') controls.requested.negate();
    controls.requested.projectOnPlane(planet.cells[session.cur].dir).normalize();
  }
  const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (entryPanel.open || journeyPanel.open) return;
    sound.AudioEngine.init();
    setControllerInput(false);
    if (!window.__mazeBooted || resultsPanel.open) return;
    if (observatory.panel?.open) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) togglePause();
      return;
    }
    if (pausePanel.open) return;
    if (KM[e.code]) { if (!e.repeat) steer(KM[e.code]); e.preventDefault(); }
    else if (e.repeat) return;
    else if (__BENCHMARK__ && e.code === 'Space') { if (session.gameMode === 'exploration') setAuto(!session.auto); e.preventDefault(); }
    else if (e.code === 'KeyC') cycleCamera();
    else if (e.code === 'KeyV') session.vault.launch();
    else if (e.code === 'KeyP') beacon.triggerPing();
    else if (e.code === 'KeyT') basics.$('bTime').click();
    else if (e.code === 'KeyM') basics.$('bSound').click();

  });
  addEventListener('keyup', e => { if (KM[e.code]) keys.delete(KM[e.code]); });
  addEventListener('blur', () => {
    releasePad();
    keys.clear();
    clearTurn();
    controls.controllerDirection = null;
    if (controls.controllerIndex !== null) {
      waitForNeutral = true;
      if (usingController && !entryPanel.open && !journeyPanel.open && !pausePanel.open && !resultsPanel.open) togglePause();
    }
  });

  // Capture one thumb and follow its direction even across the gaps in the pad.
  const padButtons=[...document.querySelectorAll('#pad button')];
  let thumb=null, held=null;
  function hold(button){
    if(held===button)return;
    if(held){ keys.delete(held.dataset.d); held.classList.remove('held'); }
    held=button;
    if(held){steer(held.dataset.d);held.classList.add('held');}
  }
  function releasePad(){hold(null);thumb=null;}
  for(const b of padButtons){
    b.addEventListener('pointerdown',e=>{
      if(thumb!==null)return;
      sound.AudioEngine.init();e.preventDefault();
      thumb=e.pointerId;b.setPointerCapture(thumb);hold(b);
    });
    b.addEventListener('pointermove',e=>{
      if(e.pointerId!==thumb || session.gameMode!=='exploration')return;
      const rect=basics.$('pad').getBoundingClientRect();
      const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      if(Math.hypot(x,y)<16)return hold(null);
      if(Math.abs(Math.abs(x)-Math.abs(y))<5)return;
      const dir=Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up');
      hold(padButtons.find(button=>button.dataset.d===dir));
    });
    for(const event of ['pointercancel','lostpointercapture','pointerup'])
      b.addEventListener(event,e=>{if(e.pointerId===thumb){releasePad();if(event!=='pointerup')clearTurn();}});
  }

  function setAuto(v) {
    if (v && (!__BENCHMARK__ || !session.hasStaff)) return;
    session.auto = v;
    basics.$('bAuto').setAttribute('aria-pressed', v);
    basics.$('bDrive').setAttribute('aria-pressed', !v);
    basics.$('bAutoBar')?.setAttribute('aria-pressed', v);
    syncControls();
    if (v) session.queue = [];
  }
  function cycleCamera() {
    if (!session.hasStaff) return;
    if (session.gameMode === 'exploration') setCamera(false, !session.chase);
    else setCamera(!controls.arcade && !session.chase, controls.arcade);
  }
  function setCamera(useArcade, useChase) {
    controls.arcade = useArcade;
    session.chase = useChase;
    if (!useChase) { session.chaseYaw = 0; session.chasePitch = 0.88; session.chasePanX = 0; session.chasePanY = 0; }
    basics.$('bCam').textContent = controls.arcade ? 'Arcade cam' : session.chase ? 'Chase cam' : 'Planet cam';
    const s = session.chase ? 6.5 : controls.arcade ? 11 : 16;
    Object.assign(graphics.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s });
    graphics.sun.shadow.camera.updateProjectionMatrix();
  }
  basics.$('bAuto').onclick = () => { sound.AudioEngine.init(); setAuto(true); };
  basics.$('bDrive').onclick = () => { sound.AudioEngine.init(); setAuto(false); };
  basics.$('bAutoBar').onclick = () => {
    sound.AudioEngine.init();
    const next = !session.auto;
    setAuto(next);
    scoring.showToast(next ? 'Autopilot on' : 'Manual walk', 1300);
  };
  basics.$('bCam').onclick = () => { sound.AudioEngine.init(); cycleCamera(); };
  basics.$('bPing').onclick = beacon.triggerPing;
  if(session.rippleTrial){
    const compare=basics.$('comparePing');
    compare.hidden=false;
    compare.textContent=basics.reduce?'Try ripple':'Try quiet';
    beacon.toggleRipple(!basics.reduce);
    compare.onclick=()=>{
      beacon.toggleRipple(!beacon.rippling);
      compare.textContent=beacon.rippling?'Try quiet':'Try ripple';
      beacon.triggerPing();
    };
  }
  basics.$('bSound').onclick = () => { sound.AudioEngine.setEnabled(!sound.AudioEngine.isEnabled()); syncControls(); };
  basics.$('bMode').onclick = () => {
    if (!session.hasStaff || session.temple.active) return;
    sound.AudioEngine.init();
    if (session.gameMode === 'bloom') session.switchMode(false);
    else if (session.cur !== scoring.startCell || session.to >= 0) {
      session.returnToStone();
      session.stone.pulse(false);
      sound.AudioEngine.playStone(false);
      scoring.showToast('Resonance Stone · Choose The Bloom to begin', 2200);
    } else session.switchMode(true, false, chosenBloomTier);
    syncStone();
  };
  basics.$('bNew').onclick = () => {
    if (!pausePanel.open || journeyPanel.open) return;
    journeyPanel.showModal();
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
  };
  basics.$('retry').onclick = () => {
    basics.$('results').close();
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
    chosenBloomTier = null;
    session.switchMode(true);
  };
  basics.$('backToMaze').onclick = () => {
    basics.$('results').close();
    controls.controllerDirection = null;
    waitForNeutral = controls.controllerIndex !== null;
    syncControls();
  };
  basics.$('results').oncancel = event => {
    event.preventDefault();
    basics.$('backToMaze').click();
  };

  function stickLook(value) {
    const a=Math.abs(value);
    return a<=0.2?0:Math.sign(value)*Math.min(1,(a-0.2)/0.8)**1.5;
  }
  function gamepadLook(x,y,dt) {
    if (session.chase && !controls.arcade) {
      session.chaseYaw -= x * dt * 2.25;
      session.chasePitch = THREE.MathUtils.clamp(session.chasePitch + y * dt * 1.6, 0.08, 1.48);
    } else if (!controls.arcade) {
      session.orbitYaw -= x * dt * 1.6;
      session.orbitPitch = THREE.MathUtils.clamp(session.orbitPitch+y*dt*1.4,-1.05,1.05);
      session.orbitIdle=3.2;
    }
  }
  function recenterLook() {
    if(session.chase){session.chaseYaw=0;session.chasePitch=0.88;session.chasePanX=0;session.chasePanY=0;}
    else {session.orbitYaw=0;session.orbitPitch=0;session.orbitIdle=0;}
  }
  const cvs = graphics.renderer.domElement;
  cvs.addEventListener('contextmenu', e => e.preventDefault());
  cvs.addEventListener('dblclick', () => {
    if (session.chase && !controls.arcade) {
      session.chaseYaw = 0;
      session.chasePitch = 0.88;
      session.chaseDist = 4.75;
      session.chasePanX = 0;
      session.chasePanY = 0;
    }
  });
  function zoomBy(delta) {
    if (controls.arcade) controls.arcadeZoom = THREE.MathUtils.clamp(controls.arcadeZoom + delta / 20, 0.72, 1.55);
    else if (session.chase) session.chaseDist = THREE.MathUtils.clamp(session.chaseDist + delta * 0.16, 2.0, 14.0);
    else session.camDist = THREE.MathUtils.clamp(session.camDist + delta, 20, 70);
  }
  cvs.addEventListener('wheel', e => { zoomBy(e.deltaY * 0.02); e.preventDefault(); }, { passive: false });

  const activePtrs = new Map();
  let lastPinch = 0, dragPrev = null;
  cvs.addEventListener('pointerdown', e => {
    sound.AudioEngine.init();
    cvs.setPointerCapture(e.pointerId);
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 1) { dragPrev = { x: e.clientX, y: e.clientY }; cvs.classList.add('dragging'); }
    else if (activePtrs.size === 2) {
      const pts = [...activePtrs.values()];
      lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  cvs.addEventListener('pointermove', e => {
    if (!activePtrs.has(e.pointerId)) return;
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2) {
      const pts = [...activePtrs.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 0) zoomBy((lastPinch - dist) * 0.08);
      lastPinch = dist;
    } else if (session.chase && !controls.arcade && dragPrev) {
      const dx = e.clientX - dragPrev.x, dy = e.clientY - dragPrev.y;
      const panMode = (e.buttons & 2) || (e.buttons & 4) || e.shiftKey;
      if (panMode) {
        const scale = session.chaseDist * 0.0022;
        session.chasePanX = THREE.MathUtils.clamp(session.chasePanX - dx * scale, -3.5, 3.5);
        session.chasePanY = THREE.MathUtils.clamp(session.chasePanY + dy * scale, -1.6, 2.8);
      } else {
        session.chaseYaw -= dx * 0.0095;
        session.chasePitch = THREE.MathUtils.clamp(session.chasePitch + dy * 0.0075, 0.08, 1.48);
      }
      dragPrev = { x: e.clientX, y: e.clientY };
    } else if (!session.chase && !controls.arcade && dragPrev) {
      const dx = e.clientX - dragPrev.x, dy = e.clientY - dragPrev.y;
      session.orbitYaw -= dx * 0.0065;
      session.orbitPitch = Math.max(-1.05, Math.min(1.05, session.orbitPitch + dy * 0.0065));
      session.orbitIdle = 3.2;
      dragPrev = { x: e.clientX, y: e.clientY };
    }
  });
  const endPtr = e => {
    activePtrs.delete(e.pointerId);
    if (activePtrs.size < 2) lastPinch = 0;
    if (activePtrs.size === 0) { dragPrev = null; cvs.classList.remove('dragging'); }
  };
  cvs.addEventListener('pointerup', endPtr);
  cvs.addEventListener('pointercancel', endPtr);

  Object.assign(controls, { keys, clearTurn, takeWalkTurn, keepWalkTurn, pausePanel, resultsPanel, entryPanel, journeyPanel, showEntry, syncControls, pollGamepad, syncStone, setCamera, setAuto, resetSteering, activePtrs });
}
