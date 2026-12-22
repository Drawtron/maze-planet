import { initSaves } from './saves.js';
import { attachProbe } from '../tests/probe.js';
import { initBasics } from './basics.js';
import { initSound } from './sound.js';
import { initFields } from './fields.js';
import { initPlanet } from './planet.js';
import { initGraphics } from './graphics.js';
import { initTextures } from './textures.js';
import { initShaders } from './shaders.js';
import { initLandscape } from './landscape.js';
import { initMinerals } from './minerals.js';
import { initFauna } from './fauna.js';
import { initBeacon } from './beacon.js';
import { initGems } from './gems.js';
import { initHud } from './hud.js';
import { initAlien } from './alien.js';
import { initScoring } from './scoring.js';
import { initDust } from './dust.js';
import { initPursuit } from './pursuit.js';
import { initTracks } from './tracks.js';
import { initWinds } from './winds.js';
import { initCosmos } from './cosmos.js';
import { initAtmosphere } from './atmosphere.js';
import { initEruption } from './eruption.js';
import { initSession } from './session.js';
import { initControls } from './controls.js';
import { initSteering } from './steering.js';
import { initView } from './view.js';
import { initDaylight } from './daylight.js';
import { initObservatory } from './observatory.js';
import { initLoop } from './loop.js';

// Reserve stable references for callbacks between systems. No frame runs until all are ready.
const game = {
  basics: {},
  sound: {},
  fields: {},
  planet: {},
  graphics: {},
  textures: {},
  shaders: {},
  landscape: {},
  minerals: {},
  fauna: {},
  beacon: {},
  gems: {},
  hud: {},
  alien: {},
  scoring: {},
  dust: {},
  pursuit: {},
  tracks: {},
  winds: {},
  cosmos: {},
  atmosphere: {},
  eruption: {},
  session: {},
  controls: {},
  steering: {},
  view: {},
  daylight: {},
  observatory: {},
  loop: {},
};
try {
  initBasics(game);
  initSound(game);
  initFields(game);
  initPlanet(game);
  initGraphics(game);
  initTextures(game);
  initShaders(game);
  initLandscape(game);
  initMinerals(game);
  initFauna(game);
  initBeacon(game);
  initGems(game);
  initHud(game);
  initAlien(game);
  initScoring(game);
  initDust(game);
  initPursuit(game);
  initTracks(game);
  initWinds(game);
  initCosmos(game);
  initAtmosphere(game);
  initEruption(game);
  initSession(game);
  initControls(game);
  initSteering(game);
  initView(game);
  initDaylight(game);
  initObservatory(game);
  initLoop(game);
  initSaves(game).then(() => {
    if (__BENCHMARK__) {
      document.body.classList.add('testing');
      game.basics.$('instruments').hidden=false;
      game.basics.$('captureMix').parentElement.hidden=false;
      attachProbe(game);
    }
    game.controls.setCamera(false,true);
    game.loop.start();
  }).catch(err => game.basics.showErr('Startup failed: ' + err.message));
} catch (err) {
  game.basics.showErr('Initialization error: ' + err.message);
}
