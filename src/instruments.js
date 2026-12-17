// Presets describe harmonics, timing in seconds and an optional FM or unison layer.
// The same bank plays live gestures, scheduled game replies and offline renders.
export const instruments = {
  glass: {name:'Glass', base:5, partials:[1,0.16,0.025], attack:0.007, tail:1.85,
    fm:[3.51,0.72,0.16], level:0.099},
  wood: {name:'Wood', base:0, partials:[1,0.12,0.34,0,0.06], attack:0.003, tail:0.51,
    fm:[2.76,1.55,0.026], level:0.155},
  tide: {name:'Tide', base:0, partials:[1,0.46,0.2,0.13,0.046], attack:0.15, tail:2.7,
    cents:8, level:0.11},
  basalt: {name:'Basalt', base:-5, partials:[1,0.54,0.31,0.08,0.075], attack:0.012, tail:1.28,
    fm:[1,0.92,0.11], level:0.18}
};

// Reserved for the staff. Keep it out of the player's four-voice keyboard.
const reed={partials:[1,0.19,0.31,0.062,0.043],attack:0.087,tail:1.9,cents:4};

export function createBank(ctx) {
  const waves = new Map(), voices = new Set();
  function release(v) {
    const now = ctx.currentTime;
    v.gate.gain.setTargetAtTime(0, now, 0.006);
    for (const source of v.sources) source.stop(now+0.035);
    voices.delete(v);
  }
  function cancel(target) {
    for (const v of voices) if (!target || v.target === target) release(v);
  }
  function play(id, target, hz, time, level, length, pan=0, attackTime) {
    const preset = id==='staff' ? reed : instruments[id];
    if (!waves.has(id)) {
      const spectrum = Float32Array.of(0, ...preset.partials);
      waves.set(id, ctx.createPeriodicWave(new Float32Array(spectrum.length), spectrum));
    }
    if (voices.size >= 24) release(voices.values().next().value);
    const osc = ctx.createOscillator(), gate = ctx.createGain(), env = ctx.createGain();
    const voice = {target,gate,sources:[osc]};
    voices.add(voice);
    osc.setPeriodicWave(waves.get(id));
    osc.frequency.value = hz;
    osc.connect(env);
    if (preset.fm) {
      const [ratio,index,decay] = preset.fm;
      const mod = ctx.createOscillator(), amount = ctx.createGain();
      mod.frequency.value = hz*ratio;
      amount.gain.setValueAtTime(hz*ratio*index,time);
      amount.gain.setTargetAtTime(0,time,decay);
      mod.connect(amount).connect(osc.frequency);
      voice.sources.push(mod);
    } else if (preset.cents) {
      const twin = ctx.createOscillator();
      twin.setPeriodicWave(waves.get(id));
      twin.frequency.value = hz;
      twin.detune.value = preset.cents;
      twin.connect(env);
      voice.sources.push(twin);
      level *= 0.58;
    }
    const end = time+length, attack = Math.min(length*0.25,attackTime ?? preset.attack);
    env.gain.setValueAtTime(0,time);
    env.gain.linearRampToValueAtTime(level,time+attack);
    if (preset.cents) env.gain.linearRampToValueAtTime(level*0.7,time+length*0.39);
    env.gain.exponentialRampToValueAtTime(0.0001,end);
    env.connect(gate);
    if (pan && ctx.createStereoPanner) {
      const side = ctx.createStereoPanner();
      side.pan.value = pan;
      gate.connect(side).connect(target);
    } else gate.connect(target);
    osc.onended = () => { voices.delete(voice); gate.disconnect(); };
    for (const source of voice.sources) {
      source.start(time);
      source.stop(end+0.01);
    }
  }
  return {play,cancel};
}
