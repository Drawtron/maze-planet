import {staffListener,staffLights} from './staff.js';
import {dubMixer} from './dub.js';
import {streams} from './seed.js';

// A score is data. The event generator has no dependency on Three.js or Web Audio.
export function arrangement(seed) {
  const random = streams(seed)('ambient-v1');
  const pick = a => a[Math.floor(random()*a.length)];
  return {
    chords: pick([[0,-2,1,-1],[0,1,-2,0],[0,-1,-2,1],[0,2,1,-2]]),
    bells: pick([13,17,19]),
    taps: pick([19,23,29]),
    pan: random()<0.5 ? -1 : 1,
    colour: pick([2,4,6]),
    seed
  };
}

// One step is an eighth note. A chord spans two bars. Short rests make room
// for the player's own phrases. Seed each section independently for seeking.
function harmony(plan,step) {
  const cycle = Math.floor(step/128), barPair=Math.floor(step%128/16);
  const dice = streams(plan.seed)('variation/'+cycle+'/'+barPair);
  const shift = cycle===0 ? 0 : Math.floor(dice()*4);
  return {root:plan.chords[(barPair+shift)%4],dice};
}

export function eventsAt(plan, score, step, chord=harmony(plan,step)) {
  const out = [];
  const cycle = Math.floor(step/128), local = step%128;
  const barPair = Math.floor(local/16), phase = local%16;
  const {root,dice}=chord;
  const add = (voice,degree,gain,beats,pan,offset=0) =>
    out.push({voice,degree,gain,beats,pan:pan*plan.pan,offset});
  if (local>=118) return out;
  if (phase===0 && barPair!==7) {
    add('tide',root,0.068,12,-0.28);
    add('tide',root+3,0.042,10,0.32,0.12);
    if (barPair>0 && dice()>0.28) add('tide',root+plan.colour,0.024,8,0.12,0.24);
    if (barPair%2===0) add('basalt',root-5,0.072,6,0,0.05);
  }
  // The first phrase quotes Ping. Later phrases leave holes and change register.
  const bell = step%plan.bells;
  const index = score.steps.indexOf(bell-2);
  if (index>=0 && (step<plan.bells || (barPair!==5 && dice() > [0.1,0.48,0.25,0.52][index]))) {
    const octave = (Math.floor(step/plan.bells)+cycle)%3===1 ? 0 : 5;
    add('glass',score.motif[index]+octave,0.05-index*0.006,3.6,[-0.42,0.22,0.48,-0.12][index]);
  }
  if (barPair>=1 && barPair<=5) {
    const k = step%plan.taps;
    if (k===1 || k===7 || (k===10 && dice()>0.35))
      add('wood',root+(k===7?3:5),k===1?0.04:0.029,0.85,k===7?-0.48:0.33);
  }
  if (barPair===7 && phase===0) add('glass',5,0.034,4,0);
  return out;
}

export function createUndersong(ctx, bank, destination, score, plan, origin, noise, fx) {
  const period=score.beat/2;
  let walking=false,dub=null, downbeat=0, quietUntil=-Infinity;
  let mix=null, next=0, due=0, previous=-1;
  // Eight slots keep the last bar of contacts. A new touch replaces the
  // older echo on that subdivision. No extra clock or persistent save data.
  const staff=staffListener();
  const lights=staffLights();
  function cancelReply(){
    lights.clear();
    quietUntil=-Infinity;
    if(mix)bank.cancel(mix.staff);
  }
  function hush() {
    walking=false;
    staff.clear();
    cancelReply();
  }
  const path = Array(8).fill(null);
  function motion(moving) {
    if(!mix || dub || walking===moving)return;
    walking=moving;
    if(moving)cancelReply();
    staff.motion(moving,next+(ctx.currentTime-due)/period);
  }
  function remember(kind, degree) {
    if (!mix || dub) return;
    const step = next + Math.round((ctx.currentTime-due)/period);
    cancelReply();
    staff.listen(step,degree);
    path[(step+8)%8] = {step, kind, degree};
  }
  function stop() {
    hush();
    path.fill(null);
    if (!mix) return;
    const now=ctx.currentTime;
    dub?.stop();
    dub=null;
    mix.output.gain.setTargetAtTime(0,now,0.035);
    bank.cancel(mix.input);
    mix.rack?.dispose();
    // Re-enter on the current chord after a pause, without replaying missed beats.
    next -= next%16;
    mix=null;
  }
  function update(level, bloom=null) {
    if (!level) { stop(); return; }
    const now=ctx.currentTime;
    if (!mix) {
      const input=ctx.createGain(),output=ctx.createGain(),rack=fx?.create(output);
      output.connect(destination);
      input.connect(rack?.input??output);
      mix={input,output,rack};
      mix.staff=ctx.createGain();
      mix.staff.connect(mix.input);
      mix.output.gain.value=level;
      previous=level;
      due=origin+Math.ceil((now+0.045-origin)/period)*period;
    } else if (level!==previous) {
      mix.output.gain.setTargetAtTime(level,now,0.09);
      previous=level;
    }
    if (due<now-0.025) {
      const missed=Math.ceil((now-due)/period);
      if (missed>=2) hush();
      next+=missed;
      due+=missed*period;
    }
    if (bloom && !dub) {
      hush();
      path.fill(null);
      downbeat=next+(next%2);
      dub=dubMixer(ctx,bank,mix.output,score,plan.seed,noise,mix.rack?.input);
      mix.input.gain.setTargetAtTime(0.53,now,score.beat);
    } else if (!bloom && dub) {
      dub.stop();
      dub=null;
      mix.input.gain.setTargetAtTime(1,now,score.beat*0.65);
    }
    while (due<=now+0.19) {
      const chord=harmony(plan,next);
      if(dub && next>=downbeat) dub.play(next-downbeat,chord.root,bloom,Math.max(now,due));
      const note=path[next%8];
      const age=note && next-note.step;
      const echo=age===8 || age===16;
      const reply=!dub && staff.take(next);
      if (reply) {
        const start=Math.max(now,due);
        const home=reply.home;
        lights.add(start,reply.degree,score.beat*(home?1.45:0.82));
        quietUntil=next+(home?4:3);
        bank.play('staff',mix.staff,score.hz(reply.degree),start,
          home?0.115:0.138,score.beat*(home?2.8:1.13),0.07);
      }
      const answering=next<quietUntil;
      if (echo) {
        const ore=note.kind==='ore';
        const gain=(answering?0.13:1)*(ore?0.059:0.077)*(age===8?1:0.48);
        bank.play(ore?'glass':'wood',mix.input,score.hz(note.degree+(ore?5:0)),
          Math.max(now,due),gain,score.beat*(ore?1.8:0.82),age===8?-0.32:0.32);
      }
      if (age>=16) path[next%8]=null;
      for (const e of eventsAt(plan,score,next,chord)) {
        if ((answering || echo) && (e.voice==='wood' || e.voice==='glass')) continue;
        if (dub && (e.voice==='wood' || e.voice==='basalt')) continue;
        bank.play(e.voice,mix.input,score.hz(e.degree),Math.max(now,due)+e.offset*score.beat,
          e.gain,e.beats*score.beat,e.pan,e.voice==='tide' ? score.beat*1.65 : undefined);
      }
      next++;
      due+=period;
    }
  }
  return {update,stop,motion,remember,hush,light:lights.at};
}
