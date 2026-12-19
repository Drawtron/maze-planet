import { parseCode } from './seed.js';
import { planetMusic } from './music.js';
import { CURATED_WORLDS, WORLD_2_CODE, worldDef } from './worlds.js';

// 9.0A / 9.0B Observatory: unlocked on first completed survey.
// Displays a star chart of visited/surveyed worlds plus uncharted curated worlds,
// shows Bloom mastery rings, replays saved planet motifs, and travels cleanly between worlds.
export function initObservatory({ observatory, basics, session, sound, controls, scoring, planet, hud }) {
  const $ = basics.$;
  const dialog = $('observatory');
  const canvas = $('obsChart');
  const codeEl = $('obsCode');
  const statusEl = $('obsStatus');
  const tuningEl = $('obsTuning');
  const ruleEl = $('obsRule');
  const motifEl = $('obsMotif');
  const playBtn = $('obsPlay');
  const visitBtn = $('obsVisit');
  const closeBtn = $('obsClose');
  const barBtn = $('bObs');
  const pauseBtn = $('pauseObs');

  let nodes = [];
  let selectedCode = null;

  function isUnlocked() {
    return !!session.surveyed || (typeof session.hasSurveyedAny === 'function' && session.hasSurveyedAny());
  }

  function needsVisit() {
    return !session.observatoryVisited && session.temple?.cell >= 0;
  }

  function syncUnlock() {
    const openable = isUnlocked();
    for (const button of [barBtn, pauseBtn]) {
      if (button) button.textContent = needsVisit() ? 'Find stairs' : '★ Observatory';
    }
    if (barBtn) {
      barBtn.hidden = !openable;
      const records = typeof session.allPlanets === 'function' ? session.allPlanets() : {};
      const w2Surveyed = !!records[WORLD_2_CODE]?.surveyed;
      barBtn.classList.toggle('ready', openable && !!session.surveyed && !w2Surveyed);
    }
    if (pauseBtn) pauseBtn.hidden = !openable;
  }

  function buildNodes() {
    const records = typeof session.allPlanets === 'function' ? session.allPlanets() : {};
    const entries = Object.entries(records).map(([code, row]) => ({ code, row, uncharted: false }));
    if (!entries.length && session.code) {
      entries.push({
        code: session.code,
        uncharted: false,
        row: {
          flags: session.flags,
          clears: session.clears,
          geodes: [],
          surveyed: !!session.surveyed,
          surveyMotif: session.surveyMotif,
          pupFound: !!session.pupFound
        }
      });
    }
    // Surface uncharted curated worlds once Observatory is unlocked
    if (isUnlocked()) {
      for (const cw of CURATED_WORLDS) {
        if (!entries.some(e => e.code === cw.code)) {
          entries.push({
            code: cw.code,
            uncharted: true,
            row: { flags: 0, clears: 0, geodes: [], surveyed: false, surveyMotif: null, pupFound: false }
          });
        }
      }
    }
    const W = 360, H = 180;
    nodes = entries.map(({ code, row, uncharted }, idx) => {
      const seed = parseCode(code) ?? idx;
      const def = worldDef(code);
      // Deterministic orbital placement on the star chart from seed
      const t = entries.length === 1 ? 0.5 : (idx + 0.5) / entries.length;
      const x = 48 + t * (W - 96);
      const y = 44 + ((seed >>> 4) % 92);
      return { code, seed, row, def, uncharted, x, y };
    });
    if (!selectedCode || !nodes.some(n => n.code === selectedCode)) {
      selectedCode = session.code || nodes[0]?.code || null;
    }
  }

  function drawChart() {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 360, H = 180;
    if (canvas.width !== W * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep-space nebula backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 10, W * 0.5, H * 0.5, W * 0.7);
    bg.addColorStop(0, '#181036');
    bg.addColorStop(1, '#05040d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle background starfield
    ctx.fillStyle = 'rgba(210, 228, 255, 0.45)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 89 + 17) % W;
      const sy = (i * 53 + 29) % H;
      const sr = i % 5 === 0 ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle constellation links between visited worlds
    if (nodes.length > 1) {
      ctx.strokeStyle = 'rgba(126, 242, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      nodes.forEach((n, i) => {
        if (i === 0) ctx.moveTo(n.x, n.y);
        else ctx.lineTo(n.x, n.y);
      });
      ctx.stroke();
    }

    // Ancient brass telescope reticle & eyepiece vignette
    ctx.save();
    ctx.strokeStyle = 'rgba(216, 168, 82, 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.5, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 86, H * 0.5); ctx.lineTo(W * 0.5 - 66, H * 0.5);
    ctx.moveTo(W * 0.5 + 66, H * 0.5); ctx.lineTo(W * 0.5 + 86, H * 0.5);
    ctx.moveTo(W * 0.5, H * 0.5 - 84); ctx.lineTo(W * 0.5, H * 0.5 - 66);
    ctx.moveTo(W * 0.5, H * 0.5 + 66); ctx.lineTo(W * 0.5, H * 0.5 + 84);
    ctx.stroke();
    ctx.restore();

    // World nodes
    for (const n of nodes) {
      const surveyed = !!n.row.surveyed;
      const selected = n.code === selectedCode;
      const clears = Math.min(5, n.row.clears || 0);
      if (surveyed) {
        const halo = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, 20);
        halo.addColorStop(0, 'rgba(110, 245, 255, 0.65)');
        halo.addColorStop(0.6, 'rgba(186, 120, 255, 0.22)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 20, 0, Math.PI * 2);
        ctx.fill();
      } else if (n.uncharted) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(255, 214, 112, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 11.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (clears > 0) {
        // Bloom mastery arc proportional to cleared tiers (1-5)
        ctx.strokeStyle = '#ff6ad5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 10.5, -Math.PI / 2, -Math.PI / 2 + (clears / 5) * Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(n.x, n.y, surveyed ? 7.5 : (n.uncharted ? 6 : 5.5), 0, Math.PI * 2);
      ctx.fillStyle = surveyed ? '#7ef2ff' : (n.uncharted ? '#ffd670' : '#8577a6');
      ctx.fill();

      if (selected) {
        ctx.strokeStyle = '#ffd670';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 14.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = n.uncharted ? '#ffe7a3' : 'rgba(240, 245, 255, 0.86)';
      ctx.font = '600 10px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = n.def.name
        ? (surveyed ? '★ ' : '✦ ') + n.def.name
        : (surveyed ? '★ ' : '') + n.code.slice(4);
      ctx.fillText(label, n.x, n.y + 24);
    }
  }

  function renderDetails() {
    const node = nodes.find(n => n.code === selectedCode) || nodes[0];
    if (!node) return;
    const { code, seed, row, def, uncharted } = node;
    const surveyed = !!row.surveyed;
    const music = planetMusic(seed);
    const motif = Array.isArray(row.surveyMotif) && row.surveyMotif.length ? row.surveyMotif : music.motif;

    codeEl.textContent = def.name ? `${def.name} · ${code}` : code;
    const pupTag = code === session.first ? (row.pupFound ? ' · Pup reunited' : ' · Pup waiting') : '';
    statusEl.textContent = uncharted
      ? '✦ Uncharted world · New clue rule'
      : surveyed
        ? `★ Surveyed · ${row.clears || 0}/5 Blooms${pupTag}`
        : `Unfinished · ${(row.geodes?.length || 0)}/3 geodes${pupTag}`;
    tuningEl.textContent = `${music.key} ${music.scale} · ${music.bpm} BPM`;
    if (ruleEl) ruleEl.textContent = def.summary;

    motifEl.replaceChildren();
    motif.forEach(deg => {
      const bar = document.createElement('span');
      const h = 24 + ((deg % 8) + 8) % 8 * 8;
      bar.style.height = h + '%';
      bar.title = 'Degree ' + deg;
      motifEl.appendChild(bar);
    });

    visitBtn.textContent = code === session.code
      ? 'Return to surface'
      : uncharted
        ? `Chart ${def.name || 'world'}`
        : 'Travel to world';
  }

  function open(atTelescope = false) {
    if (!isUnlocked()) return;
    if (controls.pausePanel.open) controls.pausePanel.close();
    if (needsVisit() && !atTelescope) {
      const steps = planet.route(session.cur, session.temple.approachCell).length;
      scoring.showToast(session.gameMode === 'bloom' ? 'Return to Exploration to climb the Observatory stairs'
        : steps ? 'Stairs near the Resonance Stone · ' + steps + ' steps away' : 'Walk toward the stairs to ascend', 3200);
      return;
    }
    if (atTelescope && !session.observatoryVisited) {
      session.observatoryVisited = true;
      session.checkpoint();
      syncUnlock();
      hud.updateFlagsBadge();
    }
    buildNodes();
    drawChart();
    renderDetails();
    dialog.showModal();
  }

  function close() {
    sound.AudioEngine.stopPreview();
    if (dialog.open) dialog.close();
    session.temple?.leave?.();
  }

  if (canvas) {
    canvas.addEventListener('click', e => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (360 / rect.width);
      const y = (e.clientY - rect.top) * (180 / rect.height);
      let best = null, bestD = 28;
      for (const n of nodes) {
        const d = Math.hypot(n.x - x, n.y - y);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best) {
        selectedCode = best.code;
        drawChart();
        renderDetails();
      }
    });
  }

  playBtn?.addEventListener('click', () => {
    const node = nodes.find(n => n.code === selectedCode);
    if (!node) return;
    sound.AudioEngine.init();
    const motif = Array.isArray(node.row.surveyMotif) && node.row.surveyMotif.length
      ? node.row.surveyMotif
      : planetMusic(node.seed).motif;
    sound.AudioEngine.playSurveyResolution(motif, node.seed);
  });

  visitBtn?.addEventListener('click', () => {
    const node = nodes.find(n => n.code === selectedCode);
    close();
    if (!node) return;
    if (node.code !== session.code) {
      session.newMaze(1, node.seed);
    }
  });

  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  closeBtn?.addEventListener('click', close);
  barBtn?.addEventListener('click', () => { sound.AudioEngine.init(); open(); });
  pauseBtn?.addEventListener('click', () => { sound.AudioEngine.init(); open(); });

  Object.assign(observatory, {
    panel: dialog,
    open,
    close,
    syncUnlock,
    isUnlocked,
    select: code => {
      if (!nodes.some(n => n.code === code)) buildNodes();
      if (nodes.some(n => n.code === code)) {
        selectedCode = code;
        drawChart();
        renderDetails();
      }
    },
    nodes: () => nodes.map(n => ({ code: n.code, name: n.def.name, rule: n.def.rule, uncharted: n.uncharted, surveyed: !!n.row.surveyed, clears: n.row.clears || 0, pupFound: !!n.row.pupFound, motif: n.row.surveyMotif ?? null }))
  });
}
