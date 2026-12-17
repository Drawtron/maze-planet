import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 8.0C Repeatable reference walk: two independent runs on MP1-FB46C2A7-Two-Geodes.json
// using a fixed-step test clock, seeded eruption/weather streams, and timestamped inputs.
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: true, night: false });

const testHTML = await compile(true);
const dt = 1 / 60;

async function launchBrowser() {
  const args = ['--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'];
  return chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));
}

async function runWalk(browser, label) {
  const folder = `artifacts/walk-${label}`;
  mkdirSync(folder, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => localStorage.setItem('mazePlanet.progress', JSON.stringify(data)), save);
  await p.goto('http://localhost/#' + save.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));

  // Engage deterministic test clock and start from exact t = 0 with zero live-rAF drift.
  await p.evaluate(() => qa.resetWalk());

  // Switch to Chase cam and settle camera for the fork view.
  await p.click('#bCam');
  await p.evaluate(d => qa.step(d, 40), dt);
  await p.screenshot({ path: `${folder}/01-fork.png` });

  // Walk forward with timestamped input to reach pool/terrain contact.
  await p.evaluate(d => {
    qa.setKey('up', true);
    qa.step(d, 150);
  }, dt);
  await p.screenshot({ path: `${folder}/02-pool.png` });

  // Stop and wait for staff reply window.
  await p.evaluate(d => {
    qa.clearKeys();
    qa.step(d, 90);
  }, dt);
  await p.screenshot({ path: `${folder}/03-reply.png` });

  // Reverse turn along the path.
  await p.evaluate(d => {
    qa.setKey('down', true);
    qa.step(d, 95);
    qa.clearKeys();
    qa.step(d, 20);
  }, dt);
  await p.screenshot({ path: `${folder}/04-reverse.png` });

  // High view of the same scene from above (Planet cam).
  await p.click('#bCam');
  await p.evaluate(d => qa.step(d, 45), dt);
  await p.screenshot({ path: `${folder}/05-above.png` });

  const beforePause = await p.evaluate(() => qa.walkLog());

  // Pause & dropped-frame guard: pause must freeze simTime; a huge dt on resume must clamp to 0.05s.
  await p.click('#bMenu');
  await p.evaluate(() => qa.step(5.0, 3));
  const duringPause = await p.evaluate(() => qa.walkLog());
  assert.equal(duringPause.simTime, beforePause.simTime, 'Pause must freeze simulation time');
  assert.equal(duringPause.hits.length, beforePause.hits.length, 'Pause must not emit terrain cues');

  await p.click('#resume');
  await p.evaluate(() => qa.step(5.0, 1));
  const afterSpike = await p.evaluate(() => qa.walkLog());
  assert.ok(afterSpike.simTime - beforePause.simTime <= 0.051, 'Dropped frame dt must clamp to <= 0.05s');

  assert.deepEqual(errors, [], 'Zero page errors expected');
  await context.close();
  return beforePause;
}

const browser = await launchBrowser();
try {
  const run1 = await runWalk(browser, 'run1');
  const run2 = await runWalk(browser, 'run2');

  // Compare route, terrain hits (kind, degree, simTime), and seeded eruption/sky timers.
  assert.deepEqual(run1.route, run2.route, 'Two runs must follow the exact same cell route');
  const normHits = h => h.map(([kind, degree, simTime]) => [kind, degree, simTime]);
  assert.deepEqual(normHits(run1.hits), normHits(run2.hits), 'Two runs must produce identical terrain event order & sim timestamps');
  assert.equal(run1.eruptCountdown, run2.eruptCountdown, 'Seeded eruption timer must match across runs');
  assert.equal(run1.skyDelay, run2.skyDelay, 'Seeded sky event timer must match across runs');

  const summary = {
    seed: save.active,
    routeLength: run1.route.length,
    route: run1.route,
    hits: normHits(run1.hits),
    eruptCountdown: run1.eruptCountdown,
    skyDelay: run1.skyDelay,
    simTime: run1.simTime,
    match: true
  };
  writeFileSync('artifacts/walk-repeat.json', JSON.stringify(summary, null, 2));
  console.log('8.0C repeatable walk PASSED:', JSON.stringify(summary));
} finally {
  await browser.close();
}
