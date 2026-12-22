import {validFx} from './effects.js';
import {parseCode, planetCode, streams} from './seed.js';

const KEY = 'mazePlanet.progress';
const STORE = 'snapshots';
const natural = n => Number.isSafeInteger(n) && n >= 0;
const validCode = s => typeof s === 'string' && /^MP1-[0-9A-F]{8}$/.test(s);

// Keep a second copy of the last consistent snapshot in the same transaction.
async function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KEY, 1);
    const timer = setTimeout(reject, 2500);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onerror = req.onblocked = () => { clearTimeout(timer); reject(); };
    req.onsuccess = () => {
      clearTimeout(timer);
      const db = req.result;
      db.onversionchange = () => db.close();
      const tx = db.transaction(STORE);
      const store = tx.objectStore(STORE);
      const current = store.get('current'), previous = store.get('previous');
      tx.oncomplete = () => resolve({db, current:current.result, previous:previous.result});
      tx.onabort = reject;
    };
  });
}

export async function initSaves({session, basics, planet, gems, scoring, sound, daylight, controls}) {
  const $ = basics.$, status = $('saveStatus'), note = $('saveNote'), list = $('visited');
  const blank = () => ({version:1, revision:0, active:null, player:{best:0,sound:true,night:null}, planets:{}});
  // Validate against MP1's blocked poles without rebuilding or touching the live maze.
  function decode(raw) {
    const data = JSON.parse(raw);
    if (data?.version != null && data.version !== 1) throw Error('Unsupported save version.');
    if (data?.version !== 1) throw Error("Invalid save.");
    const {player, planets, active, revision} = data;
    if (!natural(revision) || !validCode(active) || !planets?.[active] || Array.isArray(planets) ||
        (player?.fx !== undefined && !validFx(player.fx)) ||
        (player?.first !== undefined && !validCode(player.first)) ||
        (player?.observatoryVisited !== undefined && typeof player.observatoryVisited !== 'boolean') ||
        (player?.staff !== undefined && typeof player.staff !== "boolean") ||
        (player?.music !== undefined && (!natural(player.music) || player.music > 100)) ||
        (player?.tierBests !== undefined && (typeof player.tierBests !== 'object' || player.tierBests === null || Array.isArray(player.tierBests) || !Object.entries(player.tierBests).every(([k, v]) => /^[1-5]$/.test(k) && natural(v)))) ||
        !natural(player?.best) || typeof player.sound !== 'boolean' ||
        !(player.night === null || typeof player.night === 'boolean')) throw Error('Invalid player data.');
    for (const [code, row] of Object.entries(planets)) {
      if (!validCode(code) || !natural(row?.flags) || !natural(row.clears) ||
          !Array.isArray(row.geodes) || row.geodes.length > 3 ||
          new Set(row.geodes).size !== row.geodes.length ||
          !row.geodes.every(i => natural(i) && i < 3) ||
          (row.visited !== undefined && (!Array.isArray(row.visited) || !row.visited.every(i => natural(i) && i < planet.cells.length))) ||
          (row.journey !== undefined && (!Array.isArray(row.journey) || row.journey.length > row.geodes.length || !row.journey.every(n => natural(n) && n <= 10))) ||
          (row.lastNote != null && (!natural(row.lastNote) || row.lastNote > 10)) ||
          (row.stage !== undefined && (!natural(row.stage) || row.stage < 1)) ||
          (row.awakened !== undefined && (typeof row.awakened !== 'boolean' || (row.awakened && row.geodes.length !== 3))) ||
          (row.surveyed !== undefined && typeof row.surveyed !== 'boolean') ||
          (row.pupFound !== undefined && typeof row.pupFound !== 'boolean') ||
          (row.surveyMotif !== undefined && row.surveyMotif !== null && (!Array.isArray(row.surveyMotif) || row.surveyMotif.length < 3 || row.surveyMotif.length > 6 || !row.surveyMotif.every(n => Number.isSafeInteger(n))))) throw Error('Invalid planet record.');
      const pole = Math.floor(streams(parseCode(code))('paths')() * planet.cells.length);
      const north = planet.cells[pole];
      const south = planet.cells.find(c => c.dir.dot(north.dir) < -0.999999);
      for (const i of [row.cell, row.goal]) {
        const c = planet.cells[i];
        if (!natural(i) || !c || c === north || c === south || north.nb.has(i) || south.nb.has(i))
          throw Error('Invalid planet position.');
      }
    }
    return data;
  }

  session.previewIntro=new URLSearchParams(location.search).get('intro')==='1';
  const {db, current, previous} = session.previewIntro ? {} : await openStore().catch(() => ({}));
  let mirror = null, local = true;
  try { if(!session.previewIntro) mirror = localStorage.getItem(KEY); } catch { local = false; }
  let locked = false, recovered = false;
  const candidates = [];
  for (const raw of [current, mirror, previous]) {
    if (raw == null) continue;
    try { candidates.push(decode(raw)); }
    catch (e) {
      if (e.message === 'Unsupported save version.' && raw !== previous) locked = true;
      recovered = true;
    }
  }
  let data = candidates.sort((a,b) => b.revision-a.revision)[0] ?? blank();
  if (!candidates.length && recovered) locked = true;
  let last = data.active ? JSON.stringify(data) : null;
  let available = !!db || local;
  function report(text, warn=false) {
    status.textContent = text;
    status.classList.toggle('warn', warn);
  }
  function saved() {
    if (session.previewIntro) return report('Intro replay. Progress is temporary.');
    if (locked) return report('Existing save protected. Export this session before leaving.',true);
    if (!available) return report('Storage unavailable. Export before leaving.',true);
    const count = Object.keys(data.planets).length;
    report(recovered ? 'Recovered from a backup. Export a fresh copy.' : 'Saved locally · ' +
      count + (count === 1 ? ' planet' : ' planets') + ' · Blooms cleared here ' + session.clears, recovered);
  }
  function persist() {
    if (session.previewIntro || locked) return saved();
    const raw = JSON.stringify(data);
    if (raw === last) return;
    data.revision++;
    const next = JSON.stringify(data), prior = last;
    // Synchronous mirror covers a tab closing before IndexedDB commits.
    if (local) {
      try {
        if (localStorage.getItem(KEY) !== mirror) {
          locked = true;
          return report('Another tab saved progress. Export here or reload.',true);
        }
        localStorage.setItem(KEY,next);
        mirror = next;
      } catch { local = false; }
    }
    last = next;
    available = local;
    if (!db) return saved();
    try {
      const tx = db.transaction(STORE,'readwrite'), store = tx.objectStore(STORE);
      if (prior) store.put(prior,'previous');
      store.put(next,'current');
      tx.oncomplete = () => { available = true; saved(); };
      tx.onabort = () => { available = local; saved(); };
    } catch { saved(); }
  }

  function checkpoint(cell=session.cur) {
    if (!session.code) return;
    data.active = session.code;
    if (session.gameMode === 'exploration') {
      data.planets[session.code] = {
        cell, goal:session.goal, flags:session.flags, clears:session.clears,
        geodes:gems.geodes.flatMap((g,i) => g.collected ? [i] : []),
        visited:session.memory.exportList(),
        stage:session.stage, awakened:!!session.awakened,
        surveyed:!!session.surveyed,
        journey:session.journey.slice(), lastNote:session.lastNote,
        surveyMotif:session.surveyMotif ?? null,
        pupFound:!!session.pupFound
      };
    }
    data.player = {observatoryVisited:!!session.observatoryVisited,fx:sound.AudioEngine.settings(),first:session.first,staff:session.hasStaff,best:scoring.bestScore,tierBests:{...scoring.tierBests},sound:sound.AudioEngine.isEnabled(), music:sound.AudioEngine.volume(), night:daylight.nightSet};
    persist();
  }
  function applyPlayer() {
    session.observatoryVisited=!!data.player.observatoryVisited;
    session.first=data.player.first ?? planetCode(session.seed);
    session.hasStaff=!!data.player.staff;
    scoring.bestScore = Math.max(scoring.bestScore,data.player.best);
    if (data.player.tierBests) {
      for (const [k, v] of Object.entries(data.player.tierBests)) {
        scoring.tierBests[k] = Math.max(scoring.tierBests[k] || 0, v);
      }
    }
    if (sound.AudioEngine.isEnabled() !== data.player.sound) sound.AudioEngine.setEnabled(data.player.sound);
    if(data.player.fx) sound.AudioEngine.configure(data.player.fx);
    sound.AudioEngine.setVolume(data.player.music ?? 65);
    daylight.nightSet = data.player.night;
    daylight.syncTime();
    daylight.nightMix = daylight.dark() ? 1 : 0;
  }
  function showSaves() {
    note.textContent = '';
    saved();
    list.replaceChildren();
    for (const [code,row] of Object.entries(data.planets).reverse()) {
      list.add(new Option((row.awakened ? '✦ ' : '') + code + ' · ' + row.geodes.length + '/3 geodes',code));
    }
    list.value = session.code;
  }
  Object.assign(session,{
    checkpoint,
    showSaves,
    savedPlanet:seed=>data.planets[planetCode(seed)],
    allPlanets:()=>data.planets,
    hasSurveyedAny:()=>Object.values(data.planets).some(r=>!!r.surveyed),
    maxBloomTier:()=>Math.min(5, Math.max(1, session.clears + 1, ...Object.values(data.planets).map(r=>(r.clears||0)+1)))
  });
  if (parseCode(location.hash.slice(1)) === null && data.active) session.seed = parseCode(data.active);
  applyPlayer();
  list.onchange = () => {
    $('resume').click();
    session.newMaze(1,parseCode(list.value));
  };
  $('exportSave').onclick = () => {
    checkpoint();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    link.download = 'Maze-Planet-' + session.code + '-save.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    note.textContent = 'Check Downloads for your save file.';
  };
  const file = $('saveFile');
  $('importSave').onclick = () => file.click();
  $('replayIntro').onclick = () => {
    const u = new URL(location.href);
    u.searchParams.set('intro', '1');
    location.href = u.toString();
  };
  file.onchange = async () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    let incoming;
    try {
      if (selected.size > 8*1024*1024) throw Error('File exceeds 8 MB.');
      incoming = decode(await selected.text());
    } catch {
      note.textContent = 'Invalid or incompatible save. Your progress is unchanged.';
      return;
    }
    if (!controls.pausePanel.open) return;
    if (!confirm('Resume ' + incoming.active + '? Imported planets replace matching records and settings. Other planets and your highest score stay.')) return;
    if (session.gameMode === 'bloom') session.switchMode(false,true);
    data.planets = {...data.planets,...incoming.planets};
    if (session.hasStaff) incoming.player.staff=true;
    incoming.player.first ??= incoming.active;
    data.player = incoming.player;
    applyPlayer();
    $('resume').click();
    session.newMaze(1,parseCode(incoming.active));
    scoring.showToast(locked || !available ? 'Imported for this session only' : 'Save imported',1800);
  };
  $('fx').addEventListener('change',()=>checkpoint());
  $('fx').addEventListener('click',e=>{if(e.target.matches('[data-preset]'))checkpoint()});
  $('musicLevel').addEventListener('change',()=>checkpoint());
  for (const id of ['bSound','bTime']) $(id).addEventListener('click',()=>checkpoint());
  if (locked || recovered || !available) setTimeout(()=>scoring.showToast(
    locked ? 'Save protected · Check Pause' : recovered ? 'Backup recovered' : 'Storage disabled · Export in Pause',4000),0);
}
