import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// Task 1 & 2 Verification:
// - Low-ground contour puddle screenshot
// - Close-up hand-on-cane contact + staff tip clearance across a walking stride
// - Frame-by-frame BOTH feet vs actual stair tread tops during all 6 steps + side-profile screenshot
// - GAME.md Take B: Walking past the Observatory never steals control or clips
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: false, night: false });
save.planets[save.active].geodes = [0, 1, 2];
save.planets[save.active].surveyed = true;
save.planets[save.active].surveyMotif = [0, 4, 5, 0];

const testHTML = await compile(true);
const folder = 'artifacts/contact-check';
mkdirSync(folder, { recursive: true });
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

  // 1. Low-ground puddle view + walking stride staff tip & palm contact
  await p.click('#bCam'); // Chase cam
  let minTipClear = Infinity, maxTipClear = -Infinity, maxPalmDist = 0;
  await p.evaluate(() => qa.setKey('up', true));
  for (let i = 0; i < 60; i++) {
    await p.evaluate(() => qa.step(1 / 60, 1));
    const c = await p.evaluate(() => qa.contacts());
    minTipClear = Math.min(minTipClear, c.staffTipClearance);
    maxTipClear = Math.max(maxTipClear, c.staffTipClearance);
    maxPalmDist = Math.max(maxPalmDist, c.palmToStaff);
  }
  await p.evaluate(() => qa.clearKeys());
  await p.screenshot({ path: `${folder}/01-lowground-puddle.png` });

  // 2. Tight close-up of 3-finger hand gripping slender cane
  await p.evaluate(() => { qa.setChaseAngle(-0.95, 0.28, 1.55); qa.step(1 / 60, 8); });
  await p.screenshot({ path: `${folder}/02-hand-cane-closeup.png` });

  // 3. Take B (Walk Past Observatory): start at approachCell, walk AWAY along another open exit
  const tInfo = await p.evaluate(() => qa.temple());
  await p.evaluate(([a, c]) => { qa.poseAt(a, c); qa.step(1 / 60, 5); }, [tInfo.approachCell, tInfo.cell]);
  await p.evaluate(() => { qa.setKey('down', true); qa.step(1 / 60, 30); qa.clearKeys(); qa.step(1 / 60, 5); });
  const afterWalkPast = await p.evaluate(() => qa.temple());
  assert.equal(afterWalkPast.state, 'idle', 'Take B: Walking past Observatory must NOT trigger ascent');

  // 4. Take A (Ascend Observatory): sample BOTH feet vs stair tread tops every 3 frames across the 3.0s climb
  await p.evaluate(([a, c]) => { qa.poseAt(a, c); qa.step(1 / 60, 4); qa.temple().beginAscent(); }, [tInfo.approachCell, tInfo.cell]);
  let minLeftClear = Infinity, minRightClear = Infinity;
  let worstFrame = 0;
  for (let f = 0; f < 180; f += 3) {
    await p.evaluate(() => qa.step(1 / 60, 3));
    const c = await p.evaluate(() => qa.contacts());
    if (c.leftFootClear < minLeftClear) { minLeftClear = c.leftFootClear; worstFrame = f; }
    if (c.rightFootClear < minRightClear) { minRightClear = c.rightFootClear; worstFrame = f; }
    if (f === 78) {
      await p.screenshot({ path: `${folder}/03-stairs-midclimb.png` });
    }
  }

  assert.deepEqual(errors, [], 'Zero page errors expected');
  const report = {
    staffTipClearanceRange: [minTipClear, maxTipClear],
    maxPalmToStaffDist: maxPalmDist,
    walkPastState: afterWalkPast.state,
    stairFootClearanceMin: { left: minLeftClear, right: minRightClear, worstFrame }
  };
  writeFileSync(`${folder}/summary.json`, JSON.stringify(report, null, 2));
  console.log('Contact & Clipping Audit:', JSON.stringify(report));
} finally {
  await browser.close();
}
