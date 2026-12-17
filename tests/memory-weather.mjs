import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.2 Verification: durable route memory (separate from footprints, legacy-save safe),
// hidden unvisited pickups in orbit view, and distance-derived volcanic front order.
const legacySave = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(legacySave.player, { staff: true, first: legacySave.active, sound: false, night: false });
// Ensure legacy save has NO visited field to verify backwards-compatible decoding.
delete legacySave.planets[legacySave.active].visited;
legacySave.planets[legacySave.active].geodes = [];

const testHTML = await compile(true);
mkdirSync('artifacts/weather-8.2', { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), legacySave);
  await p.goto('http://localhost/#' + legacySave.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));

  await p.evaluate(() => qa.resetWalk());
  await p.evaluate(() => qa.step(1 / 60, 5));

  // 1. In Orbit view, unvisited geodes should stay hidden; route memory starts with start cell.
  const initMem = await p.evaluate(() => qa.memory());
  assert.ok(initMem.visited.length === 1, 'Legacy save should initialize route memory with start cell');
  assert.ok(initMem.hiddenGeodes >= 2, 'Unvisited pickups should stay hidden from orbit view');

  // 2. Walk in Chase cam to build route memory, then verify it persists in localStorage.
  await p.click('#bCam');
  await p.evaluate(() => { qa.setKey('up', true); qa.step(1 / 60, 140); qa.clearKeys(); qa.step(1 / 60, 10); });
  const afterWalk = await p.evaluate(() => qa.memory());
  assert.ok(afterWalk.visited.length >= 2, 'Walking should add explored cells to durable route memory');
  assert.ok(afterWalk.edges >= 1, 'Explored edges should render faint route-memory traces');
  const savedVisited = await p.evaluate(() => JSON.parse(localStorage.getItem('mazePlanet.progress')).planets['MP1-FB46C2A7'].visited);
  assert.ok(Array.isArray(savedVisited) && savedVisited.length >= 2, 'Route memory should persist per world');

  // 3. Trigger volcanic eruption and step through flash -> delayed rumble -> moving fog front -> clear.
  await p.evaluate(() => { qa.eruption(); qa.step(1 / 60, 1); });
  const fStart = await p.evaluate(() => qa.front());
  assert.equal(fStart.active, true, 'Volcanic front should activate on eruption');
  assert.ok(fStart.rumbleAt > 0 && fStart.frontAt > fStart.rumbleAt, 'Arrival times must derive from distance: flash < rumble < front');

  // Step until front peaks in Chase cam
  let peakFog = 0;
  for (let i = 0; i < 420; i++) {
    await p.evaluate(() => qa.step(0.05, 1));
    const f = await p.evaluate(() => qa.front());
    if (f.fogDensity > peakFog) peakFog = f.fogDensity;
    if (!f.active) break;
  }
  const fEnd = await p.evaluate(() => qa.front());
  const eventOrder = fEnd.log.map(([name]) => name);
  assert.deepEqual(eventOrder, ['flash', 'rumble', 'front', 'clear'], 'Volcanic event must follow flash -> rumble -> front -> clear');
  assert.ok(peakFog > 0.02, 'Passing front must visibly thicken chase mist');
  assert.equal(fEnd.density, 0, 'Front density must recover to 0 after passing');

  // 4. Switching to Bloom must clear any active front and remove fog immediately.
  await p.evaluate(() => { qa.eruption(); qa.step(0.05, 2); });
  await p.click('#bMode'); // To stone
  await p.evaluate(() => qa.step(0.05, 2));
  await p.click('#bMode'); // Enter Bloom
  await p.evaluate(() => qa.step(0.05, 2));
  const bloomFront = await p.evaluate(() => qa.front());
  assert.equal(bloomFront.active, false, 'Entering Bloom must clear obsolete volcanic front');
  assert.equal(bloomFront.fogDensity, 0, 'Bloom danger cues must never be obscured by exploration fog');

  assert.deepEqual(errors, [], 'Zero page errors expected');
  const summary = {
    seed: legacySave.active,
    visitedCount: afterWalk.visited.length,
    memoryEdges: afterWalk.edges,
    hiddenGeodesInOrbit: initMem.hiddenGeodes,
    frontOrder: eventOrder,
    peakFog: Number(peakFog.toFixed(4)),
    bloomCleared: !bloomFront.active && bloomFront.fogDensity === 0
  };
  writeFileSync('artifacts/weather-8.2/summary.json', JSON.stringify(summary, null, 2));
  console.log('8.2 memory & weather PASSED:', JSON.stringify(summary));
} finally {
  await browser.close();
}
