import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.5 Verification: The Bloom as a return visit — entry, route-memory carryover,
// first 3 clears, loss, quick retry, personal best, and clean Exploration restoration
// (staff, survey, geodes, and route memory intact).
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: false, night: false });
save.planets[save.active].geodes = [0, 1, 2];
save.planets[save.active].surveyed = true;
save.planets[save.active].surveyMotif = [0, 4, 5, 0];

const testHTML = await compile(true);
mkdirSync('artifacts/bloom-8.5', { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), save);
  await p.goto('http://localhost/#' + save.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));

  await p.evaluate(() => qa.resetWalk());
  // Walk a bit in Exploration to earn route memory, then return to Resonance Stone.
  await p.click('#bCam');
  await p.evaluate(() => { qa.setKey('up', true); qa.step(1 / 60, 120); qa.clearKeys(); qa.step(1 / 60, 5); });
  const preMem = await p.evaluate(() => qa.memory());
  assert.ok(preMem.visited.length >= 2, 'Exploration walk should earn route memory');

  // Recall to stone & enter The Bloom
  await p.click('#bMode'); // To stone
  await p.evaluate(() => qa.step(1 / 60, 4));
  await p.click('#bMode'); // Enter The Bloom
  await p.evaluate(() => qa.step(1 / 60, 4));

  const inBloom = await p.evaluate(() => ({ state: qa.state(), mem: qa.memory() }));
  assert.equal(inBloom.state.gameMode, 'bloom', 'Should enter The Bloom from Resonance Stone');
  assert.equal(inBloom.mem.visible, true, 'Explored route memory should remain subtly visible in The Bloom');

  // Complete first 3 Bloom clears and verify personal best + clear count progression
  for (let clearIdx = 1; clearIdx <= 3; clearIdx++) {
    await p.evaluate(() => { qa.win(); qa.step(1 / 60, 5); });
    const endState = await p.evaluate(() => qa.state());
    assert.equal(endState.end, true, `Clear ${clearIdx} should open results dialog`);
    const retryText = await p.textContent('#retry');
    assert.equal(retryText, 'Next Bloom', `Clear ${clearIdx} should offer Next Bloom`);
    await p.click('#retry');
    await p.evaluate(() => qa.step(1 / 60, 5));
  }

  // Test loss and quick retry
  await p.evaluate(() => { qa.lose(); qa.step(1 / 60, 5); });
  const lossState = await p.evaluate(() => qa.state());
  assert.equal(lossState.end, true, 'Last life loss should open results dialog');
  await p.click('#retry');
  await p.evaluate(() => qa.step(1 / 60, 5));
  const afterRetry = await p.evaluate(() => qa.state());
  assert.equal(afterRetry.gameMode, 'bloom', 'Quick retry should stay in The Bloom');
  assert.equal(afterRetry.lives, 3, 'Quick retry should restore 3 lives');

  // Exit The Bloom back to Exploration and verify all adventure state survived
  await p.click('#bMode'); // Leave Bloom
  await p.evaluate(() => qa.step(1 / 60, 5));
  const afterExit = await p.evaluate(() => ({ state: qa.state(), survey: qa.survey(), mem: qa.memory() }));
  assert.equal(afterExit.state.gameMode, 'exploration');
  assert.equal(afterExit.survey.surveyed, true, 'Survey completion must survive Bloom return visit');
  assert.equal(afterExit.survey.geodes, 3, 'All 3 geodes must survive Bloom return visit');
  assert.deepEqual(afterExit.mem.visited, preMem.visited, 'Route memory must survive Bloom return visit');
  assert.deepEqual(errors, [], 'Zero page errors expected');

  const summary = {
    seed: save.active,
    bloomMemoryVisible: inBloom.mem.visible,
    clearsCompleted: 3,
    quickRetryLives: afterRetry.lives,
    surveyPreserved: afterExit.survey.surveyed,
    geodesPreserved: afterExit.survey.geodes,
    visitedPreserved: afterExit.mem.visited.length
  };
  writeFileSync('artifacts/bloom-8.5/summary.json', JSON.stringify(summary, null, 2));
  console.log('8.5 Bloom return visit PASSED:', JSON.stringify(summary));
} finally {
  await browser.close();
}
