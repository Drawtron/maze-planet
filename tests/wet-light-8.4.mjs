import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.4 Verification: wet corridor shoreline/Fresnel, staff living light spill,
// and forward/reverse framing on the proven MP1-FB46C2A7 wet-pool route.
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: true, night: false });

const testHTML = await compile(true);
const folder = 'artifacts/wet-light-8.4';
mkdirSync(folder, { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', e => { console.error('PAGEERR:', e.message); errors.push(e.message); });
  p.on('console', m => { if (m.type() === 'error') console.error('CON:', m.text()); });
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), save);
  await p.goto('http://localhost/#' + save.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'), null, { timeout: 10000 }).catch(async e => {
    console.error('STATE:', await p.evaluate(() => ({ booted: window.__mazeBooted, qa: !!window.qa, seeking: document.body.classList.contains('seeking'), err: document.getElementById('err').textContent })));
    throw e;
  });

  await p.evaluate(() => qa.resetWalk());
  await p.click('#bCam'); // Chase cam
  await p.evaluate(() => qa.step(1 / 60, 25));

  // Walk into the first wet pool and capture forward grazing view during splash/ripple
  await p.evaluate(() => { qa.setKey('up', true); qa.step(1 / 60, 80); });
  await p.screenshot({ path: `${folder}/01-wet-forward.png` });

  // Continue to second pool, stop, and capture reverse view
  await p.evaluate(() => { qa.step(1 / 60, 65); qa.clearKeys(); qa.step(1 / 60, 40); });
  await p.evaluate(() => { qa.setKey('down', true); qa.step(1 / 60, 55); qa.clearKeys(); qa.step(1 / 60, 15); });
  await p.screenshot({ path: `${folder}/02-wet-reverse.png` });

  // Night mode with Ping so staff crystal & stone spill are captured clearly
  await p.keyboard.press('t');
  await p.click('#bPing');
  await p.evaluate(() => qa.step(1 / 60, 20));
  await p.screenshot({ path: `${folder}/03-night-spill.png` });

  const log = await p.evaluate(() => qa.walkLog());
  assert.ok(log.hits.some(h => h[0] === 'water'), 'Expected at least one wet pool contact');
  assert.deepEqual(errors, [], 'Zero page errors expected');
  writeFileSync(`${folder}/summary.json`, JSON.stringify({ seed: save.active, hits: log.hits.length, route: log.route }, null, 2));
  console.log('8.4 wet corridor & living light PASSED:', JSON.stringify({ hits: log.hits.length, route: log.route }));
} finally {
  await browser.close();
}
