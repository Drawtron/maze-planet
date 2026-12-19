export function initHud({ hud, basics, gems, scoring, session }) {
  function updateGeodesBadge() {
    const tgt = session.gameMode === 'bloom' ? 4 : 3;
    basics.$('geodeCount').textContent = `${gems.geodesCollected}/${tgt}`;
  }
  function updateFlagsBadge() {
    const el = basics.$('flagsBadge');
    if (session.surveyed) {
      el.textContent = !session.observatoryVisited ? '★ Surveyed · Climb the Observatory stairs'
        : session.sunlit && !session.pupFound
        ? '★ Surveyed · Observatory ready'
        : '★ Surveyed · Observatory';
    } else {
      el.textContent = `Flags: ${session.flags}`;
    }
    el.classList.toggle('on', session.gameMode === 'exploration' && (session.flags > 0 || session.surveyed));
  }
  function updateBloomBadges() {
    const isP = session.gameMode === 'bloom';
    basics.$('dustCount').textContent = scoring.pelletsCollected + '/' + scoring.dustTarget();
    basics.$('dustDial').style.setProperty('--progress', 100 * scoring.pelletsCollected / Math.max(1, scoring.dustTarget()) + '%');
    basics.$('pelletsBadge').classList.toggle('on', isP);
    basics.$('lifeIcons').setAttribute('aria-label', scoring.lives + (scoring.lives === 1 ? ' life' : ' lives'));
    [...basics.$('lifeIcons').children].forEach((icon, i) => icon.classList.toggle('lost', i >= scoring.lives));
    basics.$('livesBadge').classList.toggle('on', isP);
  }

  Object.assign(hud, { updateGeodesBadge, updateFlagsBadge, updateBloomBadges });
}
