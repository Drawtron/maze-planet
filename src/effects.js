import {streams} from './seed.js';

// Original Web Audio graph. Profiles are [drive, sweep, short echo, tape loop, plate].
export const profiles={Orbit:[24,28,26,28,54],Dub:[68,74,82,27,23],Drift:[29,46,36,75,80]};
export const names=['Drive','Sweep','Echo','Loop','Plate'];
export function validFx(f){
  return f && (f.auto===undefined || typeof f.auto==='boolean') && typeof f.dry==='boolean' && Array.isArray(f.mix) && f.mix.length===5 &&
    f.mix.every(v=>Number.isInteger(v)&&v>=0&&v<=100);
}

// A dense, decorrelated stereo impulse with a soft onset, a bright early
// splash and a darker late tail. Synthesized once per planet and sample rate.
function plateImpulse(ctx,seed){
  const random=streams(seed)('plate-v1'), rate=ctx.sampleRate;
  const seconds=2.8+random()*1.7;
  const ir=ctx.createBuffer(2,Math.ceil(seconds*rate),rate);
  for(let ch=0;ch<2;ch++){
    let low=0,energy=0;
    const samples=ir.getChannelData(ch);
    for(let i=Math.round(rate*0.019);i<samples.length;i++){
      const t=i/rate-0.019, u=t/seconds, white=random()*2-1;
      low+=(white-low)*0.29;
      const v=(low+white*0.48*Math.exp(-10*u))*Math.min(1,t*55)*Math.exp(-6.6*u);
      samples[i]=v;energy+=v*v;
    }
    const normalize=0.78/Math.sqrt(energy);
    for(let i=0;i<samples.length;i++)samples[i]*=normalize;
  }
  return ir;
}

export function effects(ctx,beat,seed){
  const racks=new Set();
  let impulse, state={dry:false,mix:[...profiles.Orbit]}, heat=0;
  const curve=Float32Array.from({length:4097},(_,i)=>Math.tanh(14*(i/2048-1))/10.8);
  const wave=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate), data=wave.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.sin(2*Math.PI*i/data.length);
  function create(destination){
    const gain=(v=1)=>{const g=ctx.createGain();g.gain.value=v;return g};
    const filter=(type,hz,q=0.4)=>{
      const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;return f;
    };
    const sources=[],cycles=[];
    function drift(param,rate,amount){
      const src=ctx.createBufferSource(),depth=gain(amount);
      src.buffer=wave;src.loop=true;src.playbackRate.value=rate;
      src.connect(depth).connect(param);src.start(ctx.currentTime);sources.push(src);
      return depth.gain;
    }
    function pan(node,x,out){
      if(!ctx.createStereoPanner){node.connect(out);return}
      const p=ctx.createStereoPanner();p.pan.value=x;node.connect(p).connect(out);
    }
    const input=gain(),output=gain(),direct=gain(),processed=gain(),clean=gain(),warm=gain();
    output.connect(destination);
    input.connect(direct).connect(output);
    processed.connect(output);
    const tape=ctx.createWaveShaper();tape.curve=curve;tape.oversample='2x';
    const tone=filter('lowpass',16000);
    input.connect(tape).connect(warm).connect(tone);
    input.connect(clean).connect(tone);
    tone.connect(processed);
    const motion=drift(tone.detune,1/(beat*8),0);
    const sends=filter('highpass',175), short=gain(), long=gain(), reverb=gain();
    tone.connect(sends);short.connect(processed);long.connect(processed);reverb.connect(processed);
    const plate=ctx.createConvolver();
    impulse??=plateImpulse(ctx,seed);
    plate.normalize=false;plate.buffer=impulse;
    const air=filter('lowpass',6200);
    sends.connect(air).connect(plate).connect(reverb);
    // The dotted-eighth send wanders slightly. A second pass returns on
    // the other side. Only the attenuated, band-limited return recirculates.
    function head(source,beats,hz,side,amount,target,rate){
      const delay=ctx.createDelay(beats*beat+0.05), shade=filter('lowpass',hz,0);
      delay.delayTime.value=beat*beats;
      source.connect(delay).connect(shade);
      const tap=gain(amount);shade.connect(tap);pan(tap,side,target);
      drift(delay.delayTime,rate,0.0017);
      return shade;
    }
    const echoFeed=gain();sends.connect(echoFeed);
    const a=head(echoFeed,0.75,3150,-0.74,0.85,short,0.24);
    const b=head(a,0.75,2250,0.77,0.62,short,0.17);
    const spin=gain();b.connect(spin).connect(echoFeed);
    const loopIn=gain();sends.connect(loopIn);
    const c=head(loopIn,3,2350,0.55,0.65,long,0.105);
    const d=head(c,1,1720,-0.62,0.8,long,0.081);
    const memory=gain();d.connect(memory).connect(loopIn);
    cycles.push(spin,memory);
    short.connect(gain(0.31)).connect(air);
    long.connect(gain(0.37)).connect(air);
    let initial=true, glide=0.028;
    function set(p,x){
      if(initial)p.value=x;
      else p.setTargetAtTime(x,ctx.currentTime,glide);
    }
    function adjust(travel=false){
      glide=travel?0.18:0.028;
      const [drive,sweep,echo,loop,space]=state.mix.map(n=>n/100);
      set(direct.gain,state.dry?1:0);set(processed.gain,state.dry?0:0.94);
      set(clean.gain,1-drive);set(warm.gain,drive);
      set(tone.frequency,Math.min(17200,ctx.sampleRate*0.45)*Math.pow(0.059,sweep));
      set(tone.Q,0.1+sweep*6);
      set(motion,sweep*(1000+heat*460));
      set(short.gain,echo);set(long.gain,loop);set(reverb.gain,space*0.94);
      set(spin.gain,0.17+echo*0.48);set(memory.gain,0.22+loop*0.47);
      initial=false;
    }
    const rack={input,output,adjust,dispose(){
      racks.delete(rack);
      for(const s of sources)s.stop();
      for(const node of cycles)node.disconnect();
      input.disconnect();output.disconnect();
    }};
    racks.add(rack);adjust();return rack;
  }
  return {create,configure(f,travel=false){state=f;for(const rack of racks)rack.adjust(travel)},
    climate(value){
      const next=Math.min(1,Math.round(value*10)/10);
      if(heat===next)return;
      heat=next;for(const rack of racks)rack.adjust(true);
    }};
}
