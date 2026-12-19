import assert from 'node:assert/strict';
import {initSound} from '../src/sound.js';
import {initObservatory} from '../src/observatory.js';
import {bindCapture} from '../src/capture.js';
import {planetMusic} from '../src/music.js';

const el = () => ({
  style:{}, classList:{toggle(){}}, addEventListener(key, fn){this[key]=fn},
  replaceChildren(){}, appendChild(){}, showModal(){this.open=true}, close(){this.open=false}
});
globalThis.document = {createElement:el, addEventListener(){}};
const sound = {}, tuning = {};
initSound({sound, basics:{$:id => id==='tuning' ? tuning : null}});
const engine = sound.AudioEngine;
const seed = 0xfb46c2a7, mist = 0x7a3e4c91;
engine.tune(seed);
const song = engine.surveyPhrase([0,4,7]);
assert.deepEqual(song,[planetMusic(seed).motif[0],0,4,7,0]);
assert.notDeepEqual(song,engine.surveyPhrase([7,4,0]));
assert.equal(engine.surveyPhrase([3]).length,5);

const elements = {}, $ = id => id==='obsChart' ? null : (elements[id] ??= el());
let saves=0, preview;
const session = {code:'MP1-FB46C2A7', seed, temple:{cell:8, approachCell:7},
  checkpoint(){saves++}, newMaze(_,next){this.seed=next;engine.tune(next)}};
const observatory = {};
initObservatory({observatory, session, basics:{$}, controls:{pausePanel:el()},
  scoring:{showToast(){}}, planet:{route:()=>[7]}, hud:{updateFlagsBadge(){}},
  sound:{AudioEngine:{init(){},stopPreview(){},playSurveyResolution(notes,world){preview={notes,world}}}}});
observatory.open(true);
assert.equal(saves,0);
session.surveyed=true;
observatory.syncUnlock();
$('bObs').click();
$('pauseObs').click();
assert.ok(!$('observatory').open);
observatory.open(true);
assert.equal(saves,1);
assert.equal(session.observatoryVisited,true);
observatory.close();
$('bObs').click();
assert.ok($('observatory').open);
observatory.select('MP1-7A3E4C91');
$('obsPlay').click();
assert.deepEqual(preview,{notes:planetMusic(mist).motif,world:mist});
$('obsVisit').click();
assert.equal(session.seed,mist);
assert.ok(tuning.textContent.startsWith(planetMusic(mist).key+' '));

const tap={connect(){},disconnect(){}}, button=el(), link=el();
const mix={context:{sampleRate:48000,createScriptProcessor:()=>tap},connect(){},disconnect(){}};
bindCapture(button,link,el(),()=>mix);
button.onclick();
tap.onaudioprocess({inputBuffer:{getChannelData:i=>i?[0.5,1]:[-1,0]}});
button.onclick();
const wav=await (await fetch(link.href)).arrayBuffer();
assert.equal(new DataView(wav).getUint32(24,true),48000);
assert.deepEqual([...new Int16Array(wav,44)],[-32767,16384,0,32767]);
URL.revokeObjectURL(link.href);
console.log('Journey, Observatory access, immediate travel and stereo WAV passed');

// Restore a real old save, checkpoint the new fields, then reopen the mirror.
import {readFileSync} from 'node:fs';
import {initBasics} from '../src/basics.js';
import {initFields} from '../src/fields.js';
import {initPlanet} from '../src/planet.js';
import {initSaves} from '../src/saves.js';
globalThis.matchMedia=()=>({matches:false});
globalThis.location={search:'',hash:''};
let raw=readFileSync('MP1-FB46C2A7-Two-Geodes.json','utf8');
globalThis.localStorage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
const game={basics:{},fields:{},planet:{},session:{seed},sound,daylight:{syncTime(){},dark:()=>0},
  scoring:{bestScore:0,tierBests:{}},gems:{geodes:[{collected:true},{collected:true},{}]}};
initBasics(game); initFields(game); initPlanet(game);
game.basics.$=$;
await initSaves(game);
assert.deepEqual(game.session.savedPlanet(seed).geodes,[0,1]);
Object.assign(game.session,{code:session.code,gameMode:'exploration',cur:348,goal:63,flags:0,clears:0,
  journey:[0,3],lastNote:8,memory:{exportList:()=>[348]},observatoryVisited:true});
game.session.checkpoint();
game.session={seed};
await initSaves(game);
assert.deepEqual(game.session.savedPlanet(seed).journey,[0,3]);
assert.equal(game.session.savedPlanet(seed).lastNote,8);
assert.equal(game.session.observatoryVisited,true);
console.log('Legacy save and new checkpoint reload passed');
