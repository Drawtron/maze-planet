import { streams } from './seed.js';

// Scale degrees wrap through octaves. All palettes share the tonic and fifth.
const scales = [
  ['Major pentatonic', [0,2,4,7,9]],
  ['Minor pentatonic', [0,3,5,7,10]],
  ['Suspended pentatonic', [0,2,5,7,10]],
  ['Hirajoshi', [0,2,3,7,8]]
];
const rhythms = [[0,2,3,6],[0,1,4,6],[0,3,5,6],[0,2,5,7]];

export function planetMusic(seed) {
  const random = streams(seed)('undersong-v1');
  const pick = a => a[Math.floor(random()*a.length)];
  const root = Math.floor(random()*12);
  const [scale, intervals] = pick(scales);
  const bpm = 68 + 2*Math.floor(random()*13);
  const motif = [pick([0,3]), pick([1,2,4]), pick([3,5]), 0];
  const steps = pick(rhythms);
  const tonic = 440 * 2 ** ((48+root-69)/12);
  const hz = degree => tonic * 2 ** (Math.floor(degree/5) + intervals[(degree%5+5)%5]/12);
  const key = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][root];
  return {key, scale, bpm, beat:60/bpm, motif, steps, hz};
}

// Schedule on the Web Audio timeline. No frame polling or wall-clock timers.
export function nextPulse(now, origin, beat, divisions = 2) {
  const period = beat / divisions;
  return origin + Math.ceil((now-origin)/period)*period;
}
