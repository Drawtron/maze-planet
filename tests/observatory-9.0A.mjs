import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 9.0A Verification: Observatory unlocks on first completed survey, renders star chart
// & motif signature, replays planet song, returns cleanly to world, and survives offline reload.
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: true, night: false });
save.planets[save.active].geodes = [0, 1, 2];
delete save.planets[save.active].surveyed;
delete save.planets[save.active].surveyMotif;

const testHTML = await compile(true);
const folder = 'artifacts/observatory-9.0A';
mkdirSync(folder, { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  // --- Session 1: Complete first survey, open Observatory, replay motif, return ---
  const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx1.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), save);
  await p.goto('http://localhost/#' + save.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  await p.evaluate(() => qa.resetWalk());

  // Before first survey, Observatory button must stay hidden
  assert.equal(await p.isVisible('#bObs'), false, 'Observatory must stay locked before first survey');

  // Reach flag holding all 3 geodes -> unlocks Observatory
  await p.evaluate(() => qa.reachFlag());
  assert.equal(await p.isVisible('#bObs'), true, 'Observatory must unlock immediately on first survey');

  // Open Observatory, verify code/status/motif bars, replay planet song, screenshot
  await p.click('#bObs');
  assert.equal(await p.isVisible('#observatory'), false, 'First visit requires the stairs');
  await p.evaluate(() => {
    const temple = qa.temple();
    qa.poseAt(temple.approachCell, temple.cell);
    temple.beginAscent();
    qa.step(0.05, 122);
  });
  await p.waitForSelector('#observatory[open]');
  const obsCode = await p.textContent('#obsCode');
  const obsStatus = await p.textContent('#obsStatus');
  const motifBars = await p.locator('#obsMotif span').count();
  assert.equal(obsCode, save.active);
  assert.ok(obsStatus.includes('Surveyed'), 'Observatory must visually show completion');
  assert.ok(motifBars >= 3, 'Observatory must render planet motif signature');
  await p.click('#obsPlay');
  await p.screenshot({ path: `${folder}/observatory.png` });

  // Return to surface
  await p.click('#obsVisit');
  assert.equal(await p.locator('#observatory[open]').count(), 0, 'Return to surface must close Observatory');

  // Export persisted save from localStorage (simulating close browser + offline resume)
  const persistedRaw = await p.evaluate(() => localStorage.getItem('mazePlanet.progress'));
  assert.deepEqual(errors, [], 'Zero page errors in Session 1');
  await ctx1.close();

  // --- Session 2: Fresh offline context resuming from persisted save ---
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx2.setOffline(true);
  const p2 = await ctx2.newPage();
  const errors2 = [];
  p2.on('pageerror', e => errors2.push(e.message));
  await p2.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p2.addInitScript(raw => localStorage.setItem('mazePlanet.progress', raw), persistedRaw);
  await p2.goto('http://localhost/#' + save.active);
  await p2.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));

  assert.equal(await p2.isVisible('#bObs'), true, 'Observatory must remain unlocked after offline reload');
  await p2.click('#bObs');
  await p2.waitForSelector('#observatory[open]');
  const status2 = await p2.textContent('#obsStatus');
  assert.ok(status2.includes('Surveyed'), 'Survey state must survive offline close & resume');
  assert.deepEqual(errors2, [], 'Zero page errors in Session 2');
  await ctx2.close();

  const summary = {
    seed: save.active,
    unlockedOnSurvey: true,
    obsCode,
    obsStatus,
    motifBars,
    survivedOfflineReload: true
  };
  writeFileSync(`${folder}/summary.json`, JSON.stringify(summary, null, 2));
  console.log('9.0A Observatory PASSED:', JSON.stringify(summary));
} finally {
  await browser.close();
}
