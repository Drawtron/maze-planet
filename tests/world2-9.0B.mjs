import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { compile } from '../build.mjs';

// 9.0B Verification: Curated World 2 (Mist Veil) unlocked in Observatory after World 1 survey,
// volcanic-front vapour condensation rule on World 2, cross-planet Bloom tier unlock + tierBests,
// and independent offline round-trip persistence.
const save = JSON.parse(readFileSync('MP1-FB46C2A7-Two-Geodes.json', 'utf8'));
Object.assign(save.player, { staff: true, first: save.active, sound: false, night: false });
save.planets[save.active].geodes = [0, 1, 2];
save.planets[save.active].clears = 2;
delete save.planets[save.active].surveyed;
delete save.planets[save.active].surveyMotif;

const testHTML = await compile(true);
const folder = 'artifacts/world2-9.0B';
mkdirSync(folder, { recursive: true });
const args = ['--enable-gpu', '--use-angle=d3d11'];
const browser = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'msedge', args }));

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html', body: testHTML }));
  await p.addInitScript(data => {
    if (!localStorage.getItem('mazePlanet.progress')) {
      localStorage.setItem('mazePlanet.progress', JSON.stringify(data));
    }
  }, save);
  await p.goto('http://localhost/#' + save.active);
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  await p.evaluate(() => qa.resetWalk());

  // Complete World 1 survey -> Observatory unlocks with uncharted Mist Veil (World 2)
  await p.evaluate(() => qa.reachFlag());
  await p.click('#bObs');
  assert.equal(await p.isVisible('#observatory'), false, 'First visit requires the stairs');
  await p.evaluate(() => {
    const temple = qa.temple();
    qa.poseAt(temple.approachCell, temple.cell);
    temple.beginAscent();
    qa.step(0.05, 122);
  });
  await p.waitForSelector('#observatory[open]');

  const nodesBefore = await p.evaluate(() => qa.observatory().nodes);
  const w2Node = nodesBefore.find(n => n.code === 'MP1-7A3E4C91');
  assert.ok(w2Node, 'Curated World 2 (MP1-7A3E4C91) must appear in Observatory after first survey');
  assert.equal(w2Node.uncharted, true, 'World 2 should initially be marked uncharted');
  assert.equal(w2Node.rule, 'vapour', 'World 2 must use vapour clue rule');

  // Select World 2 and travel to it
  await p.evaluate(() => qa.observatory().select('MP1-7A3E4C91'));
  const visitLabel = await p.textContent('#obsVisit');
  assert.ok(visitLabel.includes('Mist Veil'), 'Visit button should invite charting Mist Veil');
  await p.click('#obsVisit');
  await p.evaluate(() => qa.step(1 / 60, 4));

  const w2Start = await p.evaluate(() => qa.world());
  assert.equal(w2Start.code, 'MP1-7A3E4C91');
  assert.equal(w2Start.name, 'Mist Veil');
  assert.equal(w2Start.rule, 'vapour');
  assert.equal(w2Start.seepState.condensation, 0, 'Vapour condensation starts dormant before front');
  assert.equal(w2Start.maxBloomTier, 3, '2 clears on World 1 should unlock Bloom Tier 3 on World 2');

  // Trigger volcanic eruption and step until front arrives -> vapour condenses along seams
  await p.evaluate(() => qa.eruption());
  let peakCondensation = 0;
  for (let i = 0; i < 60; i++) {
    await p.evaluate(() => qa.step(0.05, 5));
    const st = await p.evaluate(() => qa.world().seepState);
    if (st.condensation > peakCondensation) peakCondensation = st.condensation;
  }
  assert.ok(peakCondensation > 0.5, `Expected volcanic front to condense vapour seams (got ${peakCondensation})`);

  // Select unlocked Tier 3 in Pause and launch Bloom on World 2 directly at Tier 3
  await p.click('#bMenu');
  await p.waitForSelector('#pause[open]');
  assert.equal(await p.isVisible('#bloomTierRow'), true, 'Bloom tier selector should appear when tier > 1 unlocked');
  await p.selectOption('#bloomTier', '3');
  await p.click('#pauseMode'); // Enters Bloom from stone
  await p.evaluate(() => qa.step(1 / 60, 4));
  const bloomWorld = await p.evaluate(() => qa.world());
  assert.equal(bloomWorld.tier, 3, 'Player should be able to start World 2 Bloom directly at unlocked Tier 3');

  // Leave Bloom, collect 1 geode on World 2, and reload offline to confirm independent progress
  await p.click('#bMode');
  await p.evaluate(() => { qa.step(1 / 60, 2); qa.collectGeode(0); });
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForFunction(() => window.__mazeBooted && window.qa && !document.body.classList.contains('seeking'));
  const w2Reload = await p.evaluate(() => ({ survey: qa.survey(), world: qa.world() }));
  assert.equal(w2Reload.world.code, 'MP1-7A3E4C91');
  assert.equal(w2Reload.survey.geodes, 1, 'World 2 geode progress must persist offline');
  assert.equal(w2Reload.survey.surveyed, false, 'World 2 must remain independent of World 1 survey');

  // Return to World 1 via Observatory and verify World 1 survey is still intact
  await p.click('#bObs');
  await p.waitForSelector('#observatory[open]');
  await p.evaluate(code => qa.observatory().select(code), save.active);
  await p.click('#obsVisit');
  await p.evaluate(() => qa.step(1 / 60, 4));
  const w1Back = await p.evaluate(() => qa.survey());
  assert.equal(w1Back.surveyed, true, 'World 1 survey must remain intact after World 2 round trip');
  assert.equal(w1Back.geodes, 3);
  assert.deepEqual(errors, [], 'Zero page errors expected');

  const summary = {
    world2Code: 'MP1-7A3E4C91',
    world2Name: w2Start.name,
    rule: w2Start.rule,
    peakCondensation,
    unlockedBloomTierOnWorld2: bloomWorld.tier,
    world2GeodesAfterOfflineReload: w2Reload.survey.geodes,
    world1SurveyPreserved: w1Back.surveyed
  };
  writeFileSync(`${folder}/summary.json`, JSON.stringify(summary, null, 2));
  console.log('9.0B World 2 PASSED:', JSON.stringify(summary));
  await ctx.close();
} finally {
  await browser.close();
}
