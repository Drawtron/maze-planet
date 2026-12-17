import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.1 Verification: verify mineral drainage stains never cross impassable walls
// and capture two distinct geode forks (forward, reverse, and high view).
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: false, night: false });
// Inspect fresh uncollected geodes on MP1-FB46C2A7 so both Site 1 and Site 2 are active.
save.planets[save.active].geodes = [];

const testHTML = await compile(true);
const folder = 'artifacts/clues-8.1';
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
  const trails = await p.evaluate(() => qa.seep());
  assert.ok(trails.length >= 2, 'Expected at least 2 geode seepage trails');
  for (const tr of trails) {
    assert.ok(tr.chain.length >= 2, 'Each trail must span at least 1 open corridor edge');
    assert.equal(tr.allOpen, true, `Trail for geode ${tr.geodeIndex} must never cross an impassable wall`);
  }

  // Switch to Chase cam for site framing captures
  await p.click('#bCam');
  for (let i = 0; i < 2; i++) {
    const tr = trails[i];
    const forkCell = tr.chain.at(-1);
    const towardGeode = tr.chain.at(-2);
    // Forward approach: standing at fork looking toward the mineral stain / geode
    await p.evaluate(([c, l]) => { qa.poseAt(c, l); qa.step(1 / 60, 15); }, [forkCell, towardGeode]);
    await p.screenshot({ path: `${folder}/site${i + 1}-forward.png` });
    // Reverse approach: standing near geode looking back toward the fork
    await p.evaluate(([c, l]) => { qa.poseAt(c, l); qa.step(1 / 60, 15); }, [towardGeode, forkCell]);
    await p.screenshot({ path: `${folder}/site${i + 1}-reverse.png` });
  }

  // High planet view over Site 1
  await p.click('#bCam');
  await p.evaluate(([c, l]) => { qa.poseAt(c, l); qa.step(1 / 60, 35); }, [trails[0].chain.at(-1), trails[0].chain.at(-2)]);
  await p.screenshot({ path: `${folder}/site1-above.png` });

  assert.deepEqual(errors, [], 'Zero page errors expected');
  writeFileSync(`${folder}/summary.json`, JSON.stringify({ seed: save.active, trails }, null, 2));
  console.log('8.1 clues PASSED:', JSON.stringify(trails));
} finally {
  await browser.close();
}
