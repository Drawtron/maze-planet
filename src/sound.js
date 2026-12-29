import { bindCapture } from './capture.js';
import {strideClock} from './stride.js';
import {localMix} from './acoustics.js';
import {effects,profiles,names} from './effects.js';
import {arrangement, createUndersong} from './undersong.js';
import {staffLights} from './staff.js';
import {createBank, instruments} from './instruments.js';
import {planetMusic, nextPulse} from './music.js';

export function initSound({ sound, basics }) {
  // ---------- procedural Web Audio soundscape ----------
  const AudioEngine = (() => {
    let ceiling, ctx = null, master = null, noiseBuf = null;
    let windGain = null, windFilter = null, volcGain = null;
    let stepChoirIn = null, stepWet = null, stepWetTarget = null, stepCount = 0;
    let enabled = true, started = false;

    let fx, live, preview, settings={auto:true,dry:false,mix:[...profiles.Orbit]};
    function stage(){
      if (!live) live=fx.create(bus);
      return live.input;
    }
    let locationMix=null;
    function current(){
      return settings.auto && locationMix?{...settings,mix:localMix(settings.mix,locationMix)}:settings;
    }
    function terrain(place){
      if(locationMix && ['mist','heat','canyon'].every(k=>locationMix[k]===place[k]))return;
      locationMix=place;
      if(settings.auto)fx?.configure(current(),true);
      if(windFilter && ctx && ctx.state==='running'){
        const c=Math.max(0,Math.min(1,place.canyon||0));
        windFilter.frequency.setTargetAtTime(185-c*58,ctx.currentTime,0.22);
        windFilter.Q.setTargetAtTime(3.2+c*1.4,ctx.currentTime,0.22);
      }
    }
    function showLocation(){
      const row=basics.$('terrainFx');
      if(!row)return;
      row.hidden=!settings.auto || settings.dry || !locationMix;
      if(row.hidden)return;
      for(const meter of row.querySelectorAll('meter')){
        const n=locationMix[meter.dataset.field];
        meter.value=n;
        meter.nextElementSibling.textContent=Math.round(n*100)+'%';
      }
      const values=current().mix;
      basics.$('fx').querySelectorAll('input').forEach((el,i)=>{
        el.value=values[i];el.nextElementSibling.textContent=values[i];
      });
    }
    const strides=strideClock();
    let percussion=null;
    function stopStride(){
      strides.reset();
      if(percussion){
        bank.cancel(percussion);
        percussion.disconnect();
        percussion=null;
      }
    }
    function answerStep(now,accent){
      if(!settings.auto || settings.dry || !volume || bloomState || document.hidden)return;
      const pulse=strides.hit(now);
      if(!pulse)return;
      if(!percussion){
        percussion=ctx.createGain();
        percussion.connect(stage());
      }
      const {period,step,delay}=pulse;
      const side=accent?-0.42:0.42;
      const degree=step%2?score.motif[step>>1]:-5;
      const level=0.050*volume/100;
      const echo=current().mix[2]/100;
      // Each strike has a finite, softer stereo repeat. No feedback clock runs at rest.
      ring(percussion,degree,now,level,period*0.62,side,'wood');
      ring(percussion,degree,now+delay,level*(0.44+0.42*echo),period*0.40,-side,'wood');
    }
    function configure(f){
      if(!f.auto || f.dry)stopStride();
      settings=f.auto?{...f,mix:[...(bloomState?profiles.Dub:profiles.Orbit)]}:f;
      f=settings;
      fx?.configure(current());
      const panel=basics.$('fx');
      if(!panel)return;
      const preset=Object.keys(profiles).find(k=>profiles[k].every((n,i)=>n===f.mix[i]));
      for(const b of panel.querySelectorAll('button[data-preset]')){
        const active=b.dataset.preset===(f.dry?'Dry':f.auto?'Auto':preset);
        b.setAttribute('aria-pressed',active);
      }
      panel.querySelectorAll('input').forEach((el,i)=>{
        el.value=f.mix[i];el.nextElementSibling.textContent=f.mix[i];
      });
      showLocation();
      basics.$('fxState').textContent=f.dry?'Bypassed':f.auto?'Auto · '+preset:preset??'Custom';
    }
    let bank, audition, ambient, plan = arrangement(0), volume = 65;
    const slider = basics.$('musicLevel');
    function setVolume(value) {
      volume = value;
      if (slider) {
        slider.value = String(value);
        basics.$('musicValue').textContent = value ? value + '%' : 'Off';
      }
      if (!volume) {
        stopStride();
        ambient?.stop();
        if(pulseTimer!==null) clearInterval(pulseTimer);
        pulseTimer=null;
      }
    }
    if (slider) slider.oninput = () => setVolume(slider.valueAsNumber);
    let seeking=false, nextCall=0, callBus, wakeTime=-10;
    const signals=staffLights();
    function glow(){
      if(!enabled || !ctx || ctx.state!=='running')return null;
      const now=ctx.currentTime;
      const cue=ambient?.light(now) ?? signals.at(now);
      if(!cue)return null;
      const age=now-cue.time;
      return {phase:age/cue.duration,attack:Math.min(1,age/0.046),degree:cue.degree};
    }
    function setSeeking(value) {
      signals.clear();
      seeking=value;
      nextCall=0;
      if (callBus) bank.cancel(callBus);
      if (value) quiet();
    }
    function call(near,pan,elapsed=0) {
      if (!seeking || !enabled || !started || ctx.state!=='running' || document.hidden) return;
      const now=ctx.currentTime;
      if(now<nextCall)return;
      nextCall=now+1.85-0.85*near-(elapsed>90?0.35:0);
      ring(callBus,5,now,0.028+near*0.052,1.35+near*0.5,Math.max(-1,Math.min(1,pan)),'staff');
    }
    function brace(level,length) {
      if(seeking && enabled && started && ctx.state==='running' && !document.hidden)
        ring(callBus,5,ctx.currentTime,level,length,0,'staff');
    }
    function dogCue(kind,pan=0,occ=0) {
      if (!enabled || !started || ctx.state!=='running' || document.hidden) return;
      const now=ctx.currentTime;
      const clOcc=Math.max(0,Math.min(1,Number.isFinite(occ)?occ:0));
      const clPan=Math.max(-1,Math.min(1,Number.isFinite(pan)?pan:0));
      const atten=1-clOcc*0.48;
      let target=callBus;
      if(clOcc>0.04){
        const lp=ctx.createBiquadFilter();
        lp.type='lowpass';
        lp.frequency.setValueAtTime(Math.max(850,7600-clOcc*6650),now);
        lp.Q.value=0.7;
        lp.connect(callBus);
        target=lp;
      }
      if(kind==='tag'){
        ring(target,13,now,0.027*atten,0.24,clPan);
        ring(target,15,now+0.063,0.016*atten,0.29,clPan);
        return;
      }
      // A short voiced yip. The far call is softer and loses its high partials.
      const far=kind==='far';
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.type=far?'sine':'triangle';
      o.frequency.setValueAtTime(430,now);
      o.frequency.exponentialRampToValueAtTime(820,now+0.045);
      o.frequency.exponentialRampToValueAtTime(305,now+0.19);
      g.gain.setValueAtTime(0,now);
      g.gain.linearRampToValueAtTime((far?0.018:0.059)*atten,now+0.022);
      g.gain.exponentialRampToValueAtTime(0.0001,now+0.21);
      o.connect(g).connect(target);o.start(now);o.stop(now+0.23);
    }
    function awaken() {
      if (!started || !enabled) return;
      wakeTime=ctx.currentTime;
      origin=wakeTime;
      ambient=createUndersong(ctx,bank,bus,score,plan,origin,noiseBuf,fx);
      [5,6,8,10].forEach((d,i)=>ring(stage(),d,wakeTime+i*score.beat/3,0.078,1.8,0,i===3?'glass':'staff'));
    }
    let pulseTimer=null, bloomState=null;
    function quiet() {
      signals.clear();
      stopStride();
      if (pulseTimer!==null) clearInterval(pulseTimer);
      pulseTimer=null;
      ambient?.stop();
      live?.dispose();live=null;
      stepWetTarget=null;
      if (seeking && callBus) bank.cancel(callBus);
    }
    function advanceMusic() {
      if (!volume) return;
      if (seeking || !enabled || document.hidden) { quiet(); return; }
      if (ctx.state==='running') ambient.update(volume/100*Math.min(1,0.06+0.48*(ctx.currentTime-wakeTime)),bloomState);
    }
    let score = planetMusic(0), origin = 0, bus, reply, lastPing = -Infinity;
    function fade(node) {
      if (!node) return;
      node.gain.setTargetAtTime(0, ctx.currentTime, 0.018);
    }
    function resetMusic() {
      quiet();
      stopPreview();
      bank.cancel();
      fade(bus);
      bus = ctx.createGain();
      bus.connect(master);
      callBus=ctx.createGain();
      callBus.connect(bus);
      audition = ctx.createGain();
      fx=effects(ctx,score.beat,plan.seed);
      fx.configure(current());
      origin = ctx.currentTime;
      ambient = createUndersong(ctx,bank,bus,score,plan,origin,noiseBuf,fx);
      reply = null;
      lastPing = -Infinity;
    }
    function tune(seed) {
      locationMix=null;
      score = planetMusic(seed);
      plan = arrangement(seed);
      basics.$('tuning').textContent = score.key + ' ' + score.scale + ' · ' + score.bpm + ' BPM';
      if (started) resetMusic();
      if (basics.$('keys')) drawKeys();
    }
    const pitch = degree => score.hz(degree);
    const grid = time => nextPulse(time, origin, score.beat);
    // Keep the dry contact immediate. Only the answering voice waits for a pulse.
    function ring(target, degree, time, level, length, pan=0, id='glass', hz=score.hz) {
      if(id==='staff' && level>0)signals.add(time,degree,Math.min(0.76,length));
      bank.play(id,target,hz(degree),time,level,length,pan);
    }
    let repeatTimer=null,nextPhrase=0;
    const repeat=basics.$('repeatFx');
    function phrase(id,time){
      const v=instruments[id];
      score.motif.forEach((d,i)=>ring(audition,v.base+d,time+score.steps[i]*score.beat/2,
        v.level,v.tail,[-0.18,0.14,-0.08,0][i],id));
    }
    function stopRepeat(){
      if(repeatTimer!==null)clearInterval(repeatTimer);
      repeatTimer=null;
      repeat?.setAttribute('aria-pressed','false');
      if(repeat)repeat.textContent='Repeat';
    }
    if(repeat)repeat.onclick=()=>{
      if(repeatTimer!==null){stopPreview();return}
      if(!enabled || seeking)return;
      perform(basics.$('voice').value);
      if(!started)return;
      repeat.setAttribute('aria-pressed','true');
      repeat.textContent='Stop';
      repeatTimer=setInterval(()=>{
        if(ctx.state!=='running')return;
        const now=ctx.currentTime, bar=score.beat*4;
        if(nextPhrase<now-0.05)nextPhrase+=Math.ceil((now-nextPhrase)/bar)*bar;
        if(nextPhrase<now+0.16){
          phrase(basics.$('voice').value,Math.max(now,nextPhrase));
          nextPhrase+=bar;
        }
      },55);
    };
    function perform(id, degree=null) {
      if (seeking || !enabled || !Object.hasOwn(instruments,id)) return;
      init();
      if (!started) return;
      if(!preview){
        preview=fx.create(bus);
        audition.connect(preview.input);
      }
      const v = instruments[id], now = ctx.currentTime;
      if (degree === null) {
        bank.cancel(audition);
        phrase(id,now);
        nextPhrase=now+4*score.beat;
      } else {
        ring(audition,v.base+degree,now,v.level,v.tail,0,id);
      }
    }
    function drawKeys() {
      const names = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
      const pads = basics.$('keys');
      pads.replaceChildren();
      for (let d=0; d<=5; d++) {
        const pad = document.createElement('button');
        const midi = Math.round(69+12*Math.log2(pitch(d)/440));
        pad.textContent = names[midi%12];
        pad.setAttribute('aria-label',pad.textContent + (d===5 ? ' high' : ''));
        const strike = () => perform(basics.$('voice').value,d);
        pad.onpointerdown = e => { if (e.button===0) strike(); };
        pad.onclick = e => { if (!e.detail) strike(); };
        pads.append(pad);
      }
    }
    function stopPreview(){
      stopRepeat();
      if(!audition)return;
      bank.cancel(audition);
      audition.disconnect();
      preview?.dispose();preview=null;
    }
    const panel=basics.$('fx');
    if(panel){
      names.forEach((name,i)=>{
        const label=document.createElement('label');
        label.innerHTML=name+'<input type="range" min="0" max="100" aria-label="'+name+'"><output></output>';
        const input=label.querySelector('input');
        input.oninput=()=>{
          const mix=current().mix.slice();mix[i]=input.valueAsNumber;
          configure({dry:false,mix});
        };
        panel.append(label);
      });
      for(const button of panel.querySelectorAll('button[data-preset]')){
        button.onclick=()=>{
          const preset=button.dataset.preset;
          if(repeatTimer===null)stopPreview();
          if(preset==='Auto')configure({auto:true,dry:false,mix:profiles.Orbit});
          else if(preset==='Dry')configure({...settings,dry:!settings.dry});
          else configure({dry:false,mix:[...profiles[preset]]});
          if(!enabled || repeatTimer!==null)return;
          perform(basics.$('voice').value);
        };
      }
      configure(settings);
    }
    const voice = basics.$('voice');
    if (voice) {
      for (const [id,v] of Object.entries(instruments)) voice.add(new Option(v.name,id));
      const stop = stopPreview;
      voice.onchange = ()=>{if(repeatTimer===null)stop()};
      basics.$('listen').onclick = () => perform(voice.value);
      basics.$('pause').addEventListener('close',stop);
      basics.$('instruments').ontoggle = e => { if (!e.target.open) stop(); else showLocation() };
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && started) resetMusic();
    });

    bindCapture(basics.$('captureMix'), basics.$('mixFile'), basics.$('pause'), () => {
      if (!enabled) return null;
      init();
      return started ? ceiling : null;
    });

    function init() {
      if (started) {
        if (ctx && ['suspended','interrupted'].includes(ctx.state)) ctx.resume().catch(()=>{});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC();
        bank = createBank(ctx);
        master = ctx.createGain();
        master.gain.value = enabled ? 0.85 : 0;
        // Leave quiet material linear. Only crowded peaks approach the soft ceiling.
        ceiling=ctx.createWaveShaper();
        ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
          const v=i/2048-1, a=Math.abs(v);
          return a<0.64?v:Math.sign(v)*(0.64+0.32*Math.tanh((a-0.64)/0.32));
        });
        master.connect(ceiling).connect(ctx.destination);

        const len = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

        const windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;
        windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 185;
        windFilter.Q.value = 3.2;
        windGain = ctx.createGain();
        windGain.gain.value = seeking ? 0.018 : 0.045;
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);
        windSrc.start();

        const volcSrc = ctx.createBufferSource();
        volcSrc.buffer = noiseBuf;
        volcSrc.loop = true;
        const volcFilter = ctx.createBiquadFilter();
        volcFilter.type = 'lowpass';
        volcFilter.frequency.value = 72;
        volcGain = ctx.createGain();
        volcGain.gain.value = seeking ? 0 : 0.01;
        volcSrc.connect(volcFilter);
        volcFilter.connect(volcGain);
        volcGain.connect(master);
        volcSrc.start();

        // Persistent slow-rolling filter + flanger bus so footsteps breathe as their own choir voice
        stepChoirIn = ctx.createGain();
        stepChoirIn.gain.value = 1;

        const stepRoll = ctx.createBiquadFilter();
        stepRoll.type = 'peaking';
        stepRoll.frequency.value = 1150;
        stepRoll.Q.value = 2.2;
        stepRoll.gain.value = 6.5;

        const rollLfo = ctx.createOscillator();
        const rollDepth = ctx.createGain();
        rollLfo.type = 'sine';
        rollLfo.frequency.value = 0.079; // ~12.6s slow-rolling spectral sweep
        rollDepth.gain.value = 780;      // sweeps ~370 Hz <-> ~1930 Hz
        rollLfo.connect(rollDepth).connect(stepRoll.frequency);
        rollLfo.start();

        const flDelay = ctx.createDelay(0.05);
        flDelay.delayTime.value = 0.0058;
        const flLfo = ctx.createOscillator();
        const flDepth = ctx.createGain();
        flLfo.type = 'sine';
        flLfo.frequency.value = 0.137;   // ~7.3s incommensurate flanger sweep
        flDepth.gain.value = 0.0036;     // sweeps ~2.2ms <-> ~9.4ms
        flLfo.connect(flDepth).connect(flDelay.delayTime);
        flLfo.start();

        const flTone = ctx.createBiquadFilter();
        flTone.type = 'lowpass';
        flTone.frequency.value = 2600;
        const flFb = ctx.createGain();
        flFb.gain.value = 0.46;

        const stepDry = ctx.createGain(); stepDry.gain.value = 0.56;
        const stepFlange = ctx.createGain(); stepFlange.gain.value = 0.52;
        const stepMix = ctx.createGain(); stepMix.gain.value = 0.72;
        stepWet = ctx.createGain(); stepWet.gain.value = 0.34;
        stepWetTarget = null;

        stepChoirIn.connect(stepRoll);
        stepRoll.connect(stepDry).connect(stepMix);
        stepRoll.connect(flDelay);
        flDelay.connect(flTone);
        flTone.connect(flFb).connect(flDelay);
        flTone.connect(stepFlange).connect(stepMix);

        stepMix.connect(master);
        stepMix.connect(stepWet);

        resetMusic();
        started = true;
        if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
      } catch (_) {}
    }

    // The input gesture starts/resumes Web Audio synchronously; check its real
    // state afterwards instead of claiming that an enabled toggle means sound.
    function activationState() {
      if (!enabled) return 'muted';
      return started && ctx?.state === 'running' ? 'running' : 'unavailable';
    }
    async function activateFromGesture() {
      setEnabled(true);
      if (activationState() === 'running') return true;
      if (!started || !ctx) return false;
      // Autoplay-denied resume promises can remain pending. Never trap entry.
      try {
        await Promise.race([ctx.resume(), new Promise(resolve => setTimeout(resolve, 1000))]);
      } catch (_) {}
      return activationState() === 'running';
    }
    function setEnabled(v) {
      enabled = v;
      if (voice) {
        basics.$('instruments').classList.toggle('muted',!v);
        basics.$('listen').disabled = !v;
        if(repeat)repeat.disabled=!v;
      }
      if (!v && started) resetMusic();
      basics.$('bSound').setAttribute('aria-pressed', v);
      basics.$('bSound').textContent = v ? 'Sound' : 'Muted';
      if (master && ctx) master.gain.setTargetAtTime(v ? 0.85 : 0, ctx.currentTime, 0.06);
      if (v) init();
    }

    // Option A — Tactile mineral foley: short grounded heel thud + staggered mineral grit grains
    // with a gentle send to stage() so footsteps live in the same canyon/mist space as the world.
    const surfaces = {
      mud:    { thud: 62,  band: 620,  q: 1.8, tail: 0.085, grit: 0.055, body: 0.075 },
      dust:   { thud: 74,  band: 1550, q: 1.4, tail: 0.078, grit: 0.068, body: 0.052 },
      ice:    { thud: 92,  band: 3500, q: 2.8, tail: 0.072, grit: 0.064, body: 0.036 },
      basalt: { thud: 68,  band: 1120, q: 2.1, tail: 0.062, grit: 0.060, body: 0.068 }
    };
    function playFootstep(surface = 'dust', accent = true) {
      if (!enabled || !started || ctx.state !== 'running') return;
      if (seeking) {
        ring(bus,-3,ctx.currentTime,0.022,0.11,0,'wood');
        return;
      }
      const now = ctx.currentTime, mat = surfaces[surface] || surfaces.dust;
      answerStep(now,accent);
      const gCue = glow();
      const gLevel = gCue ? Math.max(0, Math.min(1, gCue.attack * (1 - gCue.phase))) : 0;
      const duck = 1 - gLevel * 0.48;
      const force = 0.58 * duck * (accent ? 1 : 0.76) * (0.92 + Math.random() * 0.16);

      // Keep the slow-rolling flanged footstep bus feeding the active canyon/mist stage()
      if (stepWet) {
        const stg = stage();
        if (live !== stepWetTarget) {
          try { stepWet.disconnect(); } catch (_) {}
          stepWet.connect(stg);
          stepWetTarget = live;
        }
      }

      // Soft damped heel thud stays clean & grounded (bypasses flanger to preserve low-end weight)
      const thudOsc = ctx.createOscillator(), thudGain = ctx.createGain();
      const thudHz = mat.thud * (0.94 + Math.random() * 0.12);
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(thudHz * 1.45, now);
      thudOsc.frequency.exponentialRampToValueAtTime(Math.max(32, thudHz * 0.65), now + 0.042);
      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.linearRampToValueAtTime(force * mat.body, now + 0.006);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
      thudOsc.connect(thudGain).connect(bus);
      thudOsc.start(now); thudOsc.stop(now + 0.058);

      // 3 micro-grains of bandpass mineral grit routed through the slow-rolling filter + flanger choir
      const choirTarget = stepChoirIn || bus;
      const grains = [
        { offset: 0.0,   scale: 1.0,  freqMul: 0.88, dur: mat.tail * 0.58 },
        { offset: 0.016, scale: 0.68, freqMul: 1.18, dur: mat.tail * 0.62 },
        { offset: 0.034, scale: 0.42, freqMul: 1.02, dur: mat.tail * 0.55 }
      ];
      for (const gr of grains) {
        const t0 = now + gr.offset;
        const src = ctx.createBufferSource();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        src.buffer = noiseBuf;
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(mat.band * gr.freqMul * (0.9 + Math.random() * 0.2), t0);
        bp.Q.value = mat.q;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(force * mat.grit * gr.scale, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + gr.dur);
        src.connect(bp).connect(g).connect(choirTarget);
        src.start(t0, Math.random() * 1.6, gr.dur + 0.008);
      }

      // Soft planet-tuned breathy choir overtone through the flanger so strides sing inside the Undersong
      const motif = score.motif;
      const deg = motif[stepCount++ % motif.length] + (accent ? 5 : 0);
      const choirHz = Math.max(180, Math.min(2600, score.hz(deg)));
      if (Number.isFinite(choirHz)) {
        const bSrc = ctx.createBufferSource();
        const bBp = ctx.createBiquadFilter();
        const bG = ctx.createGain();
        bSrc.buffer = noiseBuf;
        bBp.type = 'bandpass';
        bBp.frequency.setValueAtTime(choirHz, now);
        bBp.Q.value = 14;
        bG.gain.setValueAtTime(0.0001, now);
        bG.gain.linearRampToValueAtTime(force * 0.034, now + 0.014);
        bG.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);
        bSrc.connect(bBp).connect(bG).connect(choirTarget);
        bSrc.start(now, Math.random() * 1.6, 0.155);
      }
    }

    // Quiet, unpitched wingbeats and leaf brushes follow the camera's stereo field.
    function rustle(pan,distance,wings){
      if(!enabled||!started||!volume||ctx?.state!=='running'||!noiseBuf)return;
      const now=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      const env=ctx.createGain(),side=ctx.createStereoPanner?.() ?? ctx.createGain();
      src.buffer=noiseBuf;
      if(side.pan)side.pan.value=Math.max(-.92,Math.min(.92,pan));
      filter.type='bandpass';filter.Q.value=wings?2.4:.94;
      filter.frequency.setValueAtTime(wings?3250:1800,now);
      filter.frequency.exponentialRampToValueAtTime(wings?1650:810,now+.24);
      env.gain.setValueAtTime(0,now);
      for(let i=0;i<(wings?3:1);i++){
        const t=now+i*.068;
        env.gain.linearRampToValueAtTime((wings ? .058 : .034)/(1+distance+i*.55),t+.011);
        env.gain.exponentialRampToValueAtTime(.0001,t+(wings ? .064 : .22));
      }
      src.connect(filter).connect(env).connect(side).connect(stage());
      src.start(now,0,.27);
    }

    function playTerrain(kind,degree,bloom=false) {
      if (!enabled || !started || ctx.state!=='running') return;
      const now=ctx.currentTime, response=grid(now+0.09);
      if (!bloom && volume) ambient.remember(kind,degree);
      const level=bloom ? 0.54 : 1;
      if(kind==='water')strides.reset();
      if (kind==='ore') {
        ring(stage(),degree,now,0.084*level,score.beat*2.8,-0.42,'glass');
        ring(stage(),degree+5,now+0.048,0.041*level,score.beat*2.1,0.42,'glass');
        ring(stage(),0,response,0.072*level,score.beat*3.1,0,'tide');
        return;
      }
      // A filtered burst breaks the surface, followed by a pitched bubble.
      const spray=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), env=ctx.createGain();
      spray.buffer=noiseBuf;
      filter.type='bandpass';
      filter.Q.value=0.82;
      filter.frequency.setValueAtTime(3200,now);
      filter.frequency.exponentialRampToValueAtTime(610,now+0.18);
      env.gain.setValueAtTime(0,now);
      env.gain.linearRampToValueAtTime(0.12*level,now+0.007);
      env.gain.exponentialRampToValueAtTime(0.0001,now+0.24);
      spray.connect(filter).connect(env).connect(bus);
      spray.start(now,Math.random(),0.25);
      const drop=ctx.createOscillator(), shape=ctx.createGain(), hz=pitch(degree+5);
      drop.frequency.setValueAtTime(hz*0.53,now);
      drop.frequency.exponentialRampToValueAtTime(hz,now+0.042);
      shape.gain.setValueAtTime(0,now);
      shape.gain.linearRampToValueAtTime(0.098*level,now+0.009);
      shape.gain.exponentialRampToValueAtTime(0.0001,now+0.33);
      drop.connect(shape).connect(stage());
      drop.start(now); drop.stop(now+0.34);
      ring(stage(),degree,now+0.024,0.075*level,0.55,-0.15,'wood');
      ring(stage(),degree+5,response,0.035*level,score.beat*1.6,0.29,'glass');
    }

    function playSonarPing(answers=null,bounce=0) {
      if (!enabled || !started || !ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      if (now - lastPing < 0.16) return;
      lastPing = now;
      ambient.hush();
      if (reply) bank.cancel(reply);
      reply = ctx.createGain();
      reply.connect(stage());
      if(answers){
        ring(reply,score.motif[0],now,0.054,0.24,0,'wood');
        if(bounce)ring(reply,score.motif[0]-5,now+bounce,0.033,0.36,0,'wood');
        for(const {delay,pan,near,home} of answers){
          const degree=home?0:score.motif[pan < -0.3 ? 1 : pan > 0.3 ? 3 : 2];
          ring(reply,degree+5,now+delay,0.043+near*0.032,0.88+near*0.55,pan,'staff');
        }
        return;
      }
      ring(reply, 8, now, 0.105, 0.85);
      ring(reply, 3, now, 0.069, 0.32, 0, "wood");
      const start = grid(now + 0.17);
      score.motif.forEach((degree, i) => {
        const time = start + score.steps[i] * score.beat / 2;
        const pan = [-0.36,0.28,-0.15,0][i];
        ring(reply, degree + 5, time, 0.069 - i*0.009, score.beat*2.3, pan);

        ring(reply, degree, time + score.beat*0.75, 0.021, score.beat*2, -pan, "tide");
      });
    }

    function playEruptionRumble() {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(110, now);
      flt.frequency.exponentialRampToValueAtTime(42, now + 2.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      src.connect(flt); flt.connect(g); g.connect(master);
      src.start(now, 0, 2.25);
    }

    function playBeaconChime(bonus = false) {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const notes = bonus ? [5,7,8,10,12,13] : [5,7,8,10];
      notes.forEach((d,i) => ring(stage(),d,now+i*score.beat/8,0.081,0.91,0,'glass'));
    }

    function playStone(opening) {
      if (!enabled || !started) return;
      ambient.hush();
      const now = ctx.currentTime;
      if (reply) bank.cancel(reply);
      if (opening) {
        // 8.5 Carry the planet motif into a rhythmic pickup entering The Bloom.
        const motif = score.motif.length >= 3 ? score.motif : [0, 3, 5, 8];
        ring(stage(), -5, now, 0.14, score.beat * 1.6, 0, 'basalt');
        motif.forEach((deg, i) => {
          const t0 = now + i * (score.beat * 0.25);
          ring(stage(), deg + 5, t0, 0.082, score.beat * 0.85, (i - 1.5) * 0.18, i % 2 === 0 ? 'wood' : 'staff');
        });
        ring(stage(), -5, now + score.beat, 0.15, score.beat * 2.2, 0, 'basalt');
        ring(stage(), motif[0] + 10, now + score.beat, 0.074, score.beat * 1.8, 0, 'glass');
      } else {
        const chord = [10, 8, 5, 3, 0];
        ring(stage(), 5, now, 0.096, 0.59, 0, 'wood');
        ring(stage(), -5, grid(now + 0.12), 0.138, score.beat * 3, 0, 'basalt');
        chord.forEach((degree, i) => ring(stage(), degree, now + i * score.beat / 8,
          0.061, score.beat * 3.5, (i - 2) * 0.18, 'tide'));
      }
    }

    function playGeodeChime(journey) {
      if (!enabled || !started) return;
      const now = ctx.currentTime;
      [5,8,9,10,13].forEach((d,i) => ring(stage(),d,now+i*score.beat/12,
        0.068,0.72+i*0.11,(i-2)*0.13,'glass'));
      const echo = journey?.length ? journey : score.motif;
      echo.forEach((d,i) => ring(stage(),d+5,now+score.beat*0.25+i*score.beat/6,
        0.036,score.beat*1.4,(i-1.5)*0.22,'staff'));
    }

    function playEnemyWake() {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      [3,6,8].forEach((d,i) => ring(bus,d,now+i*0.07,0.038,0.34,(i-1)*0.2,'staff'));
    }

    function playFrontResponse() {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const m = score.motif;
      [m[0], m[2] ?? m[1]].forEach((d, i) => ring(stage(), d, now + i * score.beat * 0.55, 0.044, score.beat * 2.2, (i ? 0.25 : -0.25), 'staff'));
    }

    function playLocalResonance(near = 0.5) {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const d = score.motif[0] ?? 5;
      ring(stage(), d + 5, now + 0.14, 0.036 + near * 0.04, score.beat * 1.8, 0, 'glass');
    }

    function seatGeode(degree, index) {
      if (!enabled || !started || ctx.state !== 'running') return;
      const t = ctx.currentTime, side = (index - 1) * 0.36;
      ring(stage(), degree, t, 0.07, 0.26, side, 'wood');
      ring(stage(), degree + 5, t + 0.08, 0.075, 2.05, side, 'glass');
    }

    function surveyPhrase(journey = []) {
      // Older partial saves have no notes for geodes already collected.
      return [score.motif[0], ...score.motif.slice(0, 3 - journey.length), ...journey, 0];
    }

    function playSurveyResolution(phrase = surveyPhrase(), seed) {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const tuning = seed === undefined ? score : planetMusic(seed);
      // Pause silences the surface rack every frame. Keep chart playback on the audition bus.
      let target;
      if (seed === undefined) target = stage();
      else {
        stopPreview();
        const chartFx = effects(ctx, tuning.beat, seed);
        chartFx.configure(current());
        preview = chartFx.create(bus);
        audition.connect(preview.input);
        target = audition;
      }
      const now = ctx.currentTime;
      ambient?.hush();
      phrase.forEach((d, i) => {
        const t0 = now + i * tuning.beat * 0.45;
        ring(target, d + 5, t0, 0.088, tuning.beat * 2.6, (i - (phrase.length - 1) / 2) * 0.2, i === phrase.length - 1 ? 'glass' : 'staff', tuning.hz);
        ring(target, d, t0 + tuning.beat * 0.2, 0.042, tuning.beat * 3.4, ((phrase.length - 1) / 2 - i) * 0.18, 'tide', tuning.hz);
      });
      ring(target, 5, now + phrase.length * tuning.beat * 0.45, 0.095, tuning.beat * 4.2, 0, 'glass', tuning.hz);
    }

    function playPellet(chain) {
      if (!enabled || !started) return;
      const now = ctx.currentTime;
      ring(bus,5+(chain-1)%8,now,0.086,0.21,0,'wood');
      if (chain % 3 === 0) {
        const when = grid(now + 0.04);
        ring(bus,score.motif[(chain/3-1)%4],when,0.058,score.beat*1.2,0,'wood');
        ring(bus,-5,when,0.108,score.beat*0.85,0,'basalt');
      }
    }

    function playEatAlien() {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      [3,5,8,10].map(pitch).forEach((freq, idx) => {
        const t0 = now + idx * score.beat / 16;
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        osc.connect(g); g.connect(bus);
        osc.start(t0); osc.stop(t0 + 0.18);
      });
    }

    function playLoseLife() {
      if (!enabled || !started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch(5), now);
      osc.frequency.exponentialRampToValueAtTime(pitch(-5), now + 0.48);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
      osc.connect(g); g.connect(bus);
      osc.start(now); osc.stop(now + 0.55);
    }

    let nextDangerCue = 0, nextOrbitalCue = 0, dangerStep = 0;
    function updateAmbience(volcProx, time, bloom=null, orbital=false) {
      if (!started || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (seeking) {
        windGain.gain.setTargetAtTime(0.018,now,0.1);
        volcGain.gain.setTargetAtTime(0,now,0.05);
        return;
      }
      if (volcGain) volcGain.gain.setTargetAtTime(0.012 + volcProx * 0.16, now, 0.15);
      fx.climate(settings.auto?Math.max(volcProx,bloom?.danger??0):0);
      const transition=!!bloomState!==!!bloom;
      bloomState=bloom;
      if(transition)stopStride();
      if(transition && settings.auto)configure(settings);
      // Keep the scheduling window filled between slow graphics frames.
      if (enabled && volume && !document.hidden && pulseTimer===null && !ctx.startRendering)
        pulseTimer=setInterval(advanceMusic,60);
      advanceMusic();
      if (volume && !document.hidden) {
        if (bloom?.danger > 0.45 && now >= nextDangerCue) {
          nextDangerCue = now + score.beat * 0.5;
          const deg = score.motif[dangerStep++ % score.motif.length];
          ring(stage(), deg + 5, now, 0.032 * bloom.danger, 0.22, (dangerStep % 2 ? -0.3 : 0.3), 'staff');
        } else if (orbital && !bloom && now >= nextOrbitalCue) {
          nextOrbitalCue = now + score.beat * 8;
          score.motif.slice(0, 3).forEach((deg, i) => {
            ring(stage(), deg, now + i * score.beat * 0.4, 0.022, score.beat * 4.5, (i - 1) * 0.35, 'tide');
          });
        }
      }
      if (windGain) windGain.gain.setTargetAtTime(0.038 + Math.sin(time * 0.45) * 0.014, now, 0.2);
    }

    const motion=moving=>ambient?.motion(moving);
    return { rustle, seatGeode, audioTime: () => ctx ? ctx.currentTime : 0, motion, terrain, showLocation, stopPreview, configure, settings:()=>settings, brace, dogCue, setSeeking, call, awaken, glow, init, activationState, activateFromGesture, tune, perform, quiet, setVolume, volume:()=>volume, playStone, setEnabled, isEnabled: () => enabled, playFootstep, playTerrain, playSonarPing, playEruptionRumble, playBeaconChime, playGeodeChime, playPellet, playEatAlien, playLoseLife, playEnemyWake, playFrontResponse, playLocalResonance, surveyPhrase, playSurveyResolution, updateAmbience };
  })();

  Object.assign(sound, { AudioEngine });
}
