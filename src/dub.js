import {streams} from './seed.js';

// Eight subdivisions per bar. The first bar admits bass and kick, the next
// brings in the chord chops. A player's run determines the fills.
export function dubPattern(seed) {
  const pick = streams(seed)('dub-v1');
  return {
    bass: [[0,3,5],[0,2,5,7],[0,3,6],[0,2,4,7]][Math.floor(pick()*4)],
    swing: 0.026 + pick()*0.045,
    colour: pick()<0.5 ? 2 : 4,
    side: pick()<0.5 ? 1 : -1
  };
}

export function dubEvents(pattern, score, tick, root, state) {
  const phase=tick%8, bar=Math.floor(tick/8), notes=[];
  const {danger,chain,power}=state;
  const busy=chain>=5 || danger>0.46 || power;
  const lift=bar>0, space=bar%8===7 && phase>=4;
  if (space && !power) return notes;
  const add=(type,degree,gain,beats,pan=0)=>notes.push({type,degree,gain,beats,pan});
  if (phase===0 || phase===4 || (busy && phase===6) || (chain>=10 && phase===2))
    add('kick',0,phase===0?0.205:0.157,0.6);
  if (pattern.bass.includes(phase)) {
    const interval=phase===0 ? 0 : phase===7 ? -1 : (bar+phase)%2 ? 3 : 0;
    add('basalt',root-5+interval,phase===0?0.177:0.143,phase===0?1.85:1.15);
  }
  if (lift && (phase===3 || (phase===7 && bar%3!==0) || (busy && phase===1))) {
    const side=pattern.side*(phase===3?1:-1);
    for (const d of [0,pattern.colour,5])
      add('chop',root+d,0.066,0.41,side*0.21);
  }
  if (lift && phase===4) add('wood',root+5,0.071,0.41,-0.16);
  if ((lift && phase%2) || (danger>0.65 && phase===6))
    add('hat',0,(0.032+0.036*danger)*(phase===7?1.1:0.79),phase===7?0.27:0.115,0.23);
  if (power && phase%2===1)
    add('glass',5+score.motif[(phase-1)/2],0.061,0.94,phase<4?-0.43:0.43);
  return notes;
}

export function dubMixer(ctx,bank,destination,score,seed,noise,send) {
  const pattern=dubPattern(seed);
  const dry=ctx.createGain(), chords=ctx.createGain(),duck=ctx.createGain();
  const filter=ctx.createBiquadFilter();
  filter.type='lowpass';filter.Q.value=5.4;
  chords.connect(filter).connect(duck).connect(send??destination);
  dry.connect(destination);
  dry.gain.value=0;
  dry.gain.setTargetAtTime(1,ctx.currentTime,score.beat*0.42);
  function percussion(n,t) {
    const env=ctx.createGain(), end=t+n.beats*score.beat;
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(n.gain,t+0.004);
    env.gain.exponentialRampToValueAtTime(0.0001,end);
    env.connect(dry);
    if (n.type==='kick') {
      duck.gain.setValueAtTime(1,t);
      duck.gain.linearRampToValueAtTime(0.49,t+0.012);
      duck.gain.exponentialRampToValueAtTime(1,t+score.beat*0.45);
      const osc=ctx.createOscillator();
      osc.frequency.setValueAtTime(146,t);
      osc.frequency.exponentialRampToValueAtTime(52,t+0.065);
      osc.frequency.exponentialRampToValueAtTime(44,end);
      osc.connect(env);osc.start(t);osc.stop(end+0.005);
    } else {
      const src=ctx.createBufferSource(), hp=ctx.createBiquadFilter();
      hp.type='highpass';hp.frequency.value=6200;
      src.buffer=noise;
      src.connect(hp).connect(env);
      src.start(t,0.38,n.beats*score.beat);
    }
  }
  function play(tick,root,state,when) {
    const time=when+(tick%2 ? score.beat*pattern.swing : 0);
    const events=dubEvents(pattern,score,tick,root,state);
    if(events.some(n=>n.type==='chop')){
      const peak=1800+state.danger*1900+(state.power?2400:0);
      filter.frequency.setValueAtTime(550,time);
      filter.frequency.exponentialRampToValueAtTime(peak,time+0.023);
      filter.frequency.exponentialRampToValueAtTime(510,time+score.beat*0.39);
    }
    for(const n of events) {
      if(n.type==='kick'||n.type==='hat') percussion(n,time);
      else {
        const chop=n.type==='chop';
        bank.play(chop?'tide':n.type,chop?chords:dry,score.hz(n.degree),time,
          n.gain,score.beat*n.beats,n.pan,chop?0.012:undefined);
      }
    }
  }
  function stop() {
    dry.gain.setTargetAtTime(0,ctx.currentTime,0.105);
    duck.gain.setTargetAtTime(0,ctx.currentTime,0.05);
    bank.cancel(dry);
    bank.cancel(chords);
  }
  return {play,stop};
}
