import * as THREE from 'three';

export function initScoring({ scoring, basics, sound, graphics, pursuit, session, controls }) {
  // ---------- The Bloom: Mineral Dust Pellets & Enemy Aliens ----------
  scoring.startCell = 0;
  scoring.lives = 3;
  scoring.geodePowerTimer = 0;
  scoring.invulnTimer = 0;
  scoring.hitShake = 0;
  scoring.pelletsCollected = 0;
  scoring.pelletsTotal = 0;
  const planets = [
    { dust: 90, enemies: 2, speed: 2.10, scatter: 7 },
    { dust: 140, enemies: 3, speed: 2.20, scatter: 6 },
    { dust: 185, enemies: 3, speed: 2.32, scatter: 5 },
    { dust: 240, enemies: 4, speed: 2.40, scatter: 4 },
    { dust: Infinity, enemies: 5, speed: 2.48, scatter: 3 }
  ];
  scoring.planetNumber = 1;
  scoring.pursuitTime = 0;
  scoring.boardTimer = null;
  const difficulty = () => planets[Math.min(scoring.planetNumber, planets.length) - 1];
  const dustTarget = () => Math.min(scoring.pelletsTotal, difficulty().dust);
  const trail = [];

  const BEST_KEY = 'mazePlanet.arcade.best';
  const COMBO_WINDOW = 2.25;
  const POWER_SECONDS = 9;
  scoring.bestScore = 0;
  scoring.tierBests = {};
  try {
    const stored = Number(localStorage.getItem(BEST_KEY));
    if (Number.isSafeInteger(stored) && stored > 0) scoring.bestScore = stored;
  } catch { /* Private browsing can restrict storage. */ }
  scoring.runScore = 0;
  scoring.startingBest = scoring.bestScore;
  scoring.longestChain = 0;
  scoring.aliensEaten = 0;
  scoring.dustChain = 0;
  scoring.comboTime = 0;
  scoring.powerChain = 0;
  const formatScore = points => points.toLocaleString('en-CA');

  function drawScore() {
    basics.$('scoreValue').textContent = formatScore(scoring.runScore);
    basics.$('bestValue').textContent = 'Best ' + formatScore(scoring.bestScore);
  }

  function addPoints(points) {
    scoring.runScore += points;
    const tierKey = String(scoring.planetNumber);
    if (scoring.runScore > (scoring.tierBests[tierKey] || 0)) {
      scoring.tierBests[tierKey] = scoring.runScore;
    }
    if (scoring.runScore > scoring.bestScore) {
      scoring.bestScore = scoring.runScore;
      try { if(!session.previewIntro) localStorage.setItem(BEST_KEY, String(scoring.bestScore)); }
      catch { /* Keep the in-memory record for this session. */ }
    }
    drawScore();
  }

  function resetChains() {
    scoring.comboTime = scoring.dustChain = scoring.powerChain = 0;
    basics.$('comboMeter').hidden = basics.$('powerMeter').hidden = true;
    for (const enemy of pursuit.enemies) enemy.closeCall = false;
  }

  function collectDust() {
    scoring.dustChain++;
    scoring.comboTime = COMBO_WINDOW;
    scoring.longestChain = Math.max(scoring.longestChain, scoring.dustChain);
    const multiplier = Math.min(4, 1 + Math.floor(scoring.dustChain / 5));
    basics.$('comboLabel').textContent = `${multiplier}× · ${scoring.dustChain} dust`;
    basics.$('comboMeter').hidden = false;
    basics.$('comboFill').style.transform = 'scaleX(1)';
    addPoints(10 * multiplier);
    sound.AudioEngine.playPellet(scoring.dustChain);
    if (scoring.dustChain % 5 === 0) floatPoints(session.pos, `${multiplier}× · +${10 * multiplier}`);
  }

  function updateMeters(dt) {
    if (scoring.comboTime > 0) {
      scoring.comboTime = Math.max(0, scoring.comboTime - dt);
      basics.$('comboFill').style.transform = `scaleX(${scoring.comboTime / COMBO_WINDOW})`;
      if (!scoring.comboTime) {
        scoring.dustChain = 0;
        basics.$('comboMeter').hidden = true;
      }
    }
    basics.$('powerMeter').hidden = scoring.geodePowerTimer <= 0;
    if (scoring.geodePowerTimer > 0) {
      basics.$('powerFill').style.transform = `scaleX(${scoring.geodePowerTimer / POWER_SECONDS})`;
    }
  }

  function floatPoints(origin, label) {
    const screen = origin.clone().project(graphics.camera);
    if (Math.abs(screen.z) > 1) return;
    const tag = document.createElement('span');
    tag.className = 'points';
    tag.textContent = label;
    tag.style.left = THREE.MathUtils.clamp((screen.x + 1) * innerWidth / 2, 76, innerWidth - 76) + 'px';
    tag.style.top = Math.max(76, (1 - screen.y) * innerHeight / 2 - 40) + 'px';
    document.body.appendChild(tag);
    const animation = tag.animate([
      { opacity: 1, transform: 'translate(-50%,-100%)' },
      { opacity: 0, transform: basics.reduce ? 'translate(-50%,-100%)' : 'translate(-50%,-250%)' }
    ], { duration: 900, easing: 'ease-in' });
    animation.onfinish = () => tag.remove();
  }

  function trackNearMiss(enemy, distance, dt) {
    enemy.nearCooldown = Math.max(0, (enemy.nearCooldown || 0) - dt);
    if (enemy.state !== 'active' || scoring.geodePowerTimer > 0 || scoring.invulnTimer > 0 || enemy.nearCooldown > 0) {
      enemy.closeCall = false;
      return;
    }
    // Require a shared corridor endpoint to exclude passes through rock walls.
    const samePath = enemy.cur === session.cur || enemy.to === session.cur ||
      (session.to >= 0 && (enemy.cur === session.to || enemy.to === session.to));
    if (samePath && distance >= 0.88 && distance < 1.4) enemy.closeCall = true;
    if (enemy.closeCall && distance > 2.1) {
      enemy.closeCall = false;
      enemy.nearCooldown = 5;
      addPoints(50);
      floatPoints(session.pos, 'Near miss +50');
    }
  }

  scoring.toastTimer = null;
  function showToast(message, duration) {
    clearTimeout(scoring.toastTimer);
    basics.$('toast').textContent = message;
    basics.$('toast').classList.add('on');
    scoring.toastTimer = setTimeout(() => basics.$('toast').classList.remove('on'), duration);
  }

  function finishBoard(won) {
    clearTimeout(scoring.toastTimer);
    controls.running = false;
    resetChains();
    const bonus = won ? (scoring.lives === 3 ? 2500 : 1000) : 0;
    if (won) {
      addPoints(bonus);
      session.clears++;
    }
    basics.$('resultTitle').textContent = won ? 'Bloom cleared' :
      scoring.runScore > scoring.startingBest ? 'New personal best!' : 'Run complete';
    const tierBest = scoring.tierBests[String(scoring.planetNumber)] || scoring.runScore;
    basics.$('finalScore').textContent = formatScore(scoring.runScore);
    basics.$('finalBest').textContent = 'Best ' + formatScore(scoring.bestScore) + ' · Tier ' + scoring.planetNumber + ' best ' + formatScore(tierBest);
    basics.$('runStats').textContent = 'Bloom ' + scoring.planetNumber + ' · ' + scoring.pelletsCollected +
      ' dust · Longest streak ' + scoring.longestChain + ' · Aliens eaten ' + scoring.aliensEaten +
      (won ? ' · Bonus +' + formatScore(bonus) : '');
    basics.$('retry').textContent = won ? 'Next Bloom' : 'Try again';
    session.switchMode(false);
    clearTimeout(scoring.toastTimer);
    basics.$('toast').classList.remove('on');
    scoring.showResults = true;
  }

  Object.assign(scoring, { difficulty, dustTarget, trail, POWER_SECONDS, formatScore, drawScore, addPoints, resetChains, collectDust, updateMeters, floatPoints, trackNearMiss, showToast, finishBoard });
}
