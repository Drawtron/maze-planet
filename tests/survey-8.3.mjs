import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.3 Verification Matrix:
// 0/2/3 geode Ping progression, early flag, first survey completion, repeat flag (no duplicate),
// Bloom detour preservation, reload persistence, and legacy 3-geode save completion at next flag.
const baseSave = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(baseSave.player, { staff: true, first: baseSave.active, sound: false, night: false });

const testHTML = await compile(true);
mkdirSync('artifacts/survey-8.3', { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  // --- Scenario A: 0 -> 2 -> 3 geodes, early flag, survey completion, repeat flag, Bloom detour, reload ---
  const saveA = structuredClone(baseSave);
  saveA.planets[saveA.active].geodes = [];
  saveA.planets[saveA.active].flags = 0;
  delete saveA.planets[saveA.active].surveyed;
  delete saveA.planets[saveA.active].surveyMotif;

  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctxA.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => {
    if (!localStorage.getItem('mazePlanet.progress')) {
      localStorage.setItem('mazePlanet.progress', JSON.stringify(data));
    }
  }, saveA);
  await p.goto('http://localhost/#' + saveA.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  await p.evaluate(() => qa.resetWalk());

  // 0 geodes: Ping does NOT clear mist; early flag does NOT survey
  await p.click('#bCam'); // Chase cam
  await p.click('#bPing');
  const s0 = await p.evaluate(() => qa.survey());
  assert.equal(s0.mistClear, 0, '0-geode Ping should not open mist');
  assert.equal(s0.pingDuration, 2.8, '0-geode Ping duration should be 2.8s');
  await p.evaluate(() => qa.reachFlag());
  const early0 = await p.evaluate(() => qa.survey());
  assert.equal(early0.surveyed, false, 'Flag reached with 0 geodes must not complete survey');
  assert.equal(early0.flags, 1);

  // 2 geodes: Ping opens mist; early flag still does NOT survey
  await p.evaluate(() => { qa.collectGeode(0); qa.collectGeode(1); });
  await p.click('#bPing');
  const s2 = await p.evaluate(() => qa.survey());
  assert.equal(s2.geodes, 2);
  assert.ok(s2.mistClear > 0.8, '2-geode Ping must briefly open the mist');
  assert.equal(s2.pingDuration, 4.8, '2-geode Ping duration should be 4.8s');
  await p.evaluate(() => qa.reachFlag());
  const early2 = await p.evaluate(() => qa.survey());
  assert.equal(early2.surveyed, false, 'Flag reached with 2 geodes must not complete survey');

  // 3 geodes: Ping grants sustained bearing (+2.2s); flag completes survey ONCE
  await p.evaluate(() => qa.collectGeode(2));
  await p.click('#bPing');
  const s3 = await p.evaluate(() => qa.survey());
  assert.equal(s3.geodes, 3);
  assert.equal(s3.pingDuration, 8.0, '3-geode Ping should sustain bearing (2.8 + 3.0 + 2.2 = 8.0s)');
  await p.evaluate(() => qa.reachFlag());
  const done1 = await p.evaluate(() => qa.survey());
  assert.equal(done1.surveyed, true, 'Reaching flag with 3 geodes must complete survey');
  assert.equal(done1.unlockCount, 1, 'Survey unlock must fire exactly once');
  assert.ok(Array.isArray(done1.surveyMotif) && done1.surveyMotif.length >= 3, 'Survey motif must be recorded');
  assert.ok(done1.badge.includes('Surveyed'), 'Visible completion state must appear in HUD badge');

  // Repeat flag after survey must NOT duplicate unlock
  await p.evaluate(() => qa.reachFlag());
  const done2 = await p.evaluate(() => qa.survey());
  assert.equal(done2.surveyed, true);
  assert.equal(done2.unlockCount, 1, 'Repeat flag must not duplicate survey unlock');
  assert.equal(done2.flags, done1.flags + 1);

  // Bloom detour must preserve survey, motif, and all 3 geodes
  await p.click('#bMode'); // To stone
  await p.evaluate(() => qa.step(1 / 60, 2));
  await p.click('#bMode'); // Enter Bloom
  await p.evaluate(() => qa.step(1 / 60, 4));
  await p.click('#bMode'); // Leave Bloom
  await p.evaluate(() => qa.step(1 / 60, 2));
  const afterBloom = await p.evaluate(() => qa.survey());
  assert.equal(afterBloom.surveyed, true, 'Bloom detour must preserve survey completion');
  assert.equal(afterBloom.geodes, 3, 'Bloom detour must preserve all 3 geodes');
  assert.deepEqual(afterBloom.surveyMotif, done1.surveyMotif, 'Bloom detour must preserve survey motif');

  // Reload persistence
  await p.reload();
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  const afterReload = await p.evaluate(() => qa.survey());
  assert.equal(afterReload.surveyed, true, 'Survey completion must persist across reload');
  assert.equal(afterReload.geodes, 3);
  assert.deepEqual(afterReload.surveyMotif, done1.surveyMotif, 'Survey motif must persist across reload');
  assert.deepEqual(errors, [], 'Zero page errors in Scenario A');
  await ctxA.close();

  // --- Scenario B: Legacy 3-geode save without surveyed field completes at next flag ---
  const legacy3 = structuredClone(baseSave);
  legacy3.planets[legacy3.active].geodes = [0, 1, 2];
  legacy3.planets[legacy3.active].flags = 2;
  delete legacy3.planets[legacy3.active].surveyed;
  delete legacy3.planets[legacy3.active].surveyMotif;

  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const pB = await ctxB.newPage();
  const errorsB = [];
  pB.on('pageerror', e => errorsB.push(e.message));
  await pB.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await pB.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), legacy3);
  await pB.goto('http://localhost/#' + legacy3.active);
  await pB.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  await pB.evaluate(() => qa.resetWalk());

  const legBefore = await pB.evaluate(() => qa.survey());
  assert.equal(legBefore.geodes, 3, 'Legacy 3-geode save should restore all 3 geodes');
  assert.equal(legBefore.surveyed, false, 'Legacy 3-geode save should not assume prior survey');
  await pB.evaluate(() => qa.reachFlag());
  const legAfter = await pB.evaluate(() => qa.survey());
  assert.equal(legAfter.surveyed, true, 'Legacy 3-geode player must complete survey at next flag');
  assert.equal(legAfter.unlockCount, 1);
  assert.deepEqual(errorsB, [], 'Zero page errors in Scenario B');
  await ctxB.close();

  const summary = {
    seed: baseSave.active,
    pingDurations: [s0.pingDuration, s2.pingDuration, s3.pingDuration],
    mistClearAt2Geodes: s2.mistClear,
    surveyMotif: done1.surveyMotif,
    unlockCountAfterRepeatFlag: done2.unlockCount,
    preservedAfterBloom: afterBloom.surveyed && afterBloom.geodes === 3,
    preservedAfterReload: afterReload.surveyed,
    legacy3GeodeCompletedAtNextFlag: legAfter.surveyed
  };
  writeFileSync('artifacts/survey-8.3/summary.json', JSON.stringify(summary, null, 2));
  console.log('8.3 survey matrix PASSED:', JSON.stringify(summary));
} finally {
  await browser.close();
}
