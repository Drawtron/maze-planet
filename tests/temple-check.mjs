import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// GAME.md Two-Take Verification for Observatory Temple, Puddles & Staff Stride
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: false, night: false });
save.planets[save.active].geodes = [0, 1, 2];
save.planets[save.active].surveyed = true;
save.planets[save.active].surveyMotif = [0, 4, 5, 0];

const testHTML = await compile(true);
const folder = 'artifacts/temple-check';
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

  // Switch to Chase cam and capture puddles + staff stride from spawn
  await p.click('#bCam');
  await p.evaluate(() => { qa.setKey('up', true); qa.step(1 / 60, 45); qa.clearKeys(); qa.step(1 / 60, 4); });
  await p.screenshot({ path: `${folder}/01-puddle-staff.png` });

  // Verify Observatory sits on a sealed dead-end cell (openDegree === 1)
  const tInfo = await p.evaluate(() => qa.temple());
  assert.equal(tInfo.openDegree, 1, `Observatory must sit on a dead-end cell (got degree ${tInfo.openDegree})`);

  // Pose at the foot of the Observatory stairs looking up toward the temple
  await p.evaluate(([a, c]) => { qa.poseAt(a, c); qa.step(1 / 60, 10); }, [tInfo.approachCell, tInfo.cell]);
  await p.screenshot({ path: `${folder}/02-temple-foot.png` });

  // Take A: Ascend the stairs solemnly -> capture mid-climb (peak knee lift), prayer, and telescope peer
  await p.evaluate(() => qa.temple().beginAscent());
  await p.evaluate(() => qa.step(1 / 60, 75)); // ~1.25s mid-step 3 peak knee lift
  const midClimb = await p.evaluate(() => qa.temple());
  assert.ok(midClimb.riderHeight > midClimb.baseHeight + 0.25, `Rider must rise above stairs mid-climb (${midClimb.riderHeight} vs ${midClimb.baseHeight})`);
  await p.screenshot({ path: `${folder}/03-temple-midclimb.png` });

  await p.evaluate(() => qa.step(1 / 60, 175)); // ~4.16s prayer posture on elevated deck
  const prayerSt = await p.evaluate(() => qa.temple());
  assert.ok(prayerSt.riderHeight > prayerSt.baseHeight + 0.70, `Rider must stand on elevated deck (${prayerSt.riderHeight} vs ${prayerSt.baseHeight})`);
  await p.screenshot({ path: `${folder}/04-temple-prayer.png` });

  await p.evaluate(() => qa.step(1 / 60, 95)); // ~5.33s telescope peer
  await p.screenshot({ path: `${folder}/05-temple-telescope.png` });

  assert.deepEqual(errors, [], 'Zero page errors expected');
  writeFileSync(`${folder}/summary.json`, JSON.stringify({ tInfo, midClimb, prayerSt }, null, 2));
  console.log('Temple & Puddle visual check PASSED:', JSON.stringify({ openDegree: tInfo.openDegree, baseH: tInfo.baseHeight, midH: midClimb.riderHeight, deckH: prayerSt.riderHeight }));
} finally {
  await browser.close();
}
