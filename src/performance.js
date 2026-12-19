import {initMap} from './map.js';
import example from './example.json' with {type:'json'};
import {Transport,midi} from './score.js';
import {planetMusic} from './music.js';
import {voices} from './voices.js';
import {playhead} from './playhead.js';
import {bindCapture} from './capture.js';

const noop=()=>{};
export function initPerformance(game){
  const {session,sound,basics,graphics,controls,scoring}=game;
  const $=basics.$;
  const seed=0xfb46c2a7, score=planetMusic(seed);
  const pos=()=>session.pos.clone().addScaledVector(session.nrm,0.115).toArray();
  const clock=new Transport(score.beat,(e,when,loop)=>rack.play(e,when,loop,score.beat));
  let ctx, rack, master, draw=noop, armed=false, cue, outputs, frozen=false;
  const status=$('state'), keys=[...document.querySelectorAll('#staffKeys button')];
  const beats=[...document.querySelectorAll('#beats i')];
  const tip=msg=>scoring.showToast(msg,2500);
  $('keyInfo').textContent=score.key+' '+score.scale+'   /   '+score.bpm+' BPM';
  function init(){
    try { if(navigator.audioSession && navigator.audioSession.type!=='playback')navigator.audioSession.type='playback' } catch {}

    if(!ctx){
      ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
      master=ctx.createDynamicsCompressor();
      master.threshold.value=-13;master.ratio.value=4;
      master.connect(ctx.destination);
      if(ctx.createAnalyser){
        const meter=ctx.createAnalyser();
        meter.fftSize=2048;
        master.connect(meter);
        const wave=new Float32Array(meter.fftSize);
        let peak=0;
        setInterval(()=>{
          meter.getFloatTimeDomainData(wave);
          let level=0;
          for(const v of wave)level=Math.max(level,Math.abs(v));
          peak=Math.max(level,peak*.83);
          $('level').value=peak;
          $('outputState').textContent=ctx.state!=='running'?'Tap for sound':peak>.001?Math.round(20*Math.log10(peak))+' dBFS':'Audio ready';
        },90);
      }
      rack=voices(ctx,master);
      setInterval(()=>{if(!frozen)clock.tick(ctx.currentTime)},22);
    }
    if((ctx.state==='suspended'||ctx.state==='interrupted') && !frozen)ctx.resume().catch(()=>tip('Tap to enable audio'));
  }
  for(const event of ['touchend','pointerup','click'])addEventListener(event,()=>{
    if(ctx && ctx.state!=='running')init();
  },true);
  $('testAudio').onclick=()=>strike(2);
  function hit(degree,voice,velocity,length){
    if(!ctx||frozen)return;
    const now=ctx.currentTime;
    clock.tick(now);
    if(armed){clock.record(now,pos());armed=false}
    const note=Math.round(69+12*Math.log2(score.hz(degree)/440));
    clock.hit(now,{note,voice,velocity,length});
    cue={degree,time:now};
  }
  function strike(index){
    init();
    const degree=[5,6,7,8,9,10][index];
    hit(degree,'staff',96,1.18);
    keys[index].classList.add('struck');
    setTimeout(()=>keys[index].classList.remove('struck'),145);
  }
  keys.forEach((b,i)=>{
    b.onpointerdown=e=>{e.preventDefault();strike(i)};
    b.onclick=e=>{if(!e.detail)strike(i)};
  });
  let lastFrame='';
  function redraw(){
    const now=ctx?.currentTime||0;
    clock.sample(now,pos());
    draw(now);
    const mode=clock.mode, record=mode==='record', playing=mode==='play', empty=mode==='empty';
    const phase=clock.phase(now);
    const frame=[mode,armed,clock.muted,Math.floor(phase),clock.notes.length].join('/');
    if(lastFrame===frame)return;
    lastFrame=frame;
    status.textContent=armed?'Walk or play to start':record?'Recording':empty?'Ready':playing?(clock.muted?'Muted':'Looping'):'Stopped';
    $('rec').textContent=armed||record?'Cancel':empty?'Record':'Retake';
    $('rec').classList.toggle('hot',armed||record);
    $('run').textContent=empty?'Hear demo':playing?'Stop':'Play';
    $('silence').textContent=clock.muted?'Unmute':'Mute';
    $('run').disabled=record||armed;
    $('silence').disabled=$('saveMidi').disabled=$('saveTake').disabled=empty||record||armed;
    $('erase').disabled=empty&&!armed;
    beats.forEach((b,i)=>{
      b.className=(playing||record)&&i===Math.floor(phase)?'now':clock.notes.some(e=>Math.floor(e.t)===i)?'set':'';
    });
    $('counter').textContent=(record||playing?1+Math.floor(phase):0)+' / 8';
  }
  function quiet(){rack?.cancel(true)}
  $('rec').onclick=()=>{
    init();quiet();
    if(armed){armed=false;return}
    if(clock.mode==='record'){clock.clear();return}
    if(clock.notes.length)clock.mode='stop';
    armed=true;
  };
  $('run').onclick=()=>{
    init();quiet();
    if(clock.mode==='empty'){
      clock.notes=example.notes;clock.path=example.path;
      controls.setCamera(false,false);
      session.camDist=31;
      clock.play(ctx.currentTime);clock.tick(ctx.currentTime);
    }
    else if(clock.mode==='play')clock.mode='stop';
    else clock.play(ctx.currentTime);clock.tick(ctx.currentTime);
  };
  $('silence').onclick=()=>{clock.muted=!clock.muted;if(clock.muted)quiet()};
  $('erase').onclick=()=>{quiet();clock.clear();armed=false};
  $('switchView').onclick=()=>$('bCam').click();
  $('patch').onchange=()=>{
    init();
    const name=$('patch').value;
    if(!['terrain','glass','wood','tide','staff','basalt'].includes(name) && !outputs?.has(name)){
      $('patch').value='terrain';rack.select('terrain');tip('MIDI device unavailable');return;
    }
    rack.select(name,outputs?.get(name));
    $('patch').blur();
  };
  $('midiOut').onclick=async()=>{
    if(!navigator.requestMIDIAccess)return tip('Live MIDI unavailable here. Use Export MIDI.');
    try{
      const access=await navigator.requestMIDIAccess({sysex:false});
      outputs=access.outputs;
      access.onstatechange=()=>{
        const option=$('patch').selectedOptions[0];
        if(option?.dataset.device && outputs.get(option.value)?.state!=='connected'){
          $('patch').value='terrain';rack.select('terrain');tip('MIDI disconnected · Using internal sound');
        }
      };
      for(const item of [...$('patch').options])if(item.dataset.device)item.remove();
      for(const out of outputs.values()){
        const item=new Option('MIDI · '+out.name,out.id);
        item.dataset.device='1';$('patch').add(item);
      }
      $('patch').value='terrain';$('patch').onchange();
      tip(outputs.size?'Choose a MIDI output in the voice list':'No MIDI output found');
    }catch{tip('MIDI unavailable. Export the loop as a MIDI file.')}
  };
  function download(ext,bytes,type){
    const a=document.createElement('a');
    a.download='Maze-Planet-'+session.code+'.'+ext;
    a.href=URL.createObjectURL(new Blob([bytes],{type}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  $('saveMidi').onclick=()=>download('mid',midi(clock.notes,score.bpm),'audio/midi');
  $('saveTake').onclick=()=>download('json',JSON.stringify({version:1,seed,beats:8,bpm:score.bpm,notes:clock.notes,path:clock.path}),'application/json');
  $('loadTake').onclick=()=>$('takeFile').click();
  $('takeFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    try{
      if(file.size>512000)throw Error();
      const take=JSON.parse(await file.text());
      validate(take,seed,score.bpm);
      init();quiet();clock.clear();armed=false;
      clock.notes=take.notes;clock.path=take.path;lastFrame='';clock.play(ctx.currentTime);clock.tick(ctx.currentTime);
      tip('Loop loaded');
    }catch{tip('Choose a Playhead 01 take for this planet')}
  };
  const actions={KeyR:'rec',Space:'run',KeyM:'silence',KeyX:'erase'};
  addEventListener('keydown',e=>{
    if(e.target.matches?.('select,input')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'){$('tools').open=false;return}
    if(e.repeat)return;
    if(actions[e.code]){e.preventDefault();$(actions[e.code]).click()}
    if(/^Digit[1-6]$/.test(e.code))strike(+e.code[5]-1);
  });
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    frozen=document.hidden;
    if(frozen){rack.cancel();ctx.suspend()}else ctx.resume().catch(noop);
  });
  addEventListener('pagehide',()=>rack?.cancel());
  bindCapture($('captureMix'),$('mixFile'),{close(){tip('Capturing 30 seconds of internal audio')}},()=>{
    init();if(outputs?.has($('patch').value)){tip('Record external MIDI audio on its instrument');return null}
    return master;
  });
  Object.assign(sound,{AudioEngine:{
    time:()=>ctx?.currentTime||0, init, tune:noop, quiet:noop, motion:noop, terrain:noop, setSeeking:noop,
    isEnabled:()=>true, playEruptionRumble:noop, playFrontResponse:noop,
    playTerrain(kind,d){hit(d,kind==='water'?'tide':'glass',90,0.88)},
    playFootstep(kind,right){
      const a=session.cur,b=session.to<0?a:session.to;
      const root=score.motif[(Math.min(a,b)*7+Math.max(a,b))%4];
      hit(root+(right?2:0),kind==='basalt'?'basalt':'wood',right?59:78,0.44);
    },
    glow(){
      if(!cue)return null;
      const phase=(ctx.currentTime-cue.time)/0.46;
      return phase<1?{phase,degree:cue.degree,attack:1}:null;
    },
    updateAmbience:redraw
  }});
  return (map=false)=>{
    if(map)return initMap(game,seed,clock,redraw);
    Object.assign(session,{hasStaff:true,seed,first:'',checkpoint:noop,savedPlanet:noop,showSaves:noop});
    controls.setCamera(false,true);
    game.beacon.triggerPing=()=>strike(2);
    draw=playhead(graphics.scene,session,clock);
    game.loop.start();
  };
}

export function validate(take,seed,bpm){
  const {path,notes}=take;
  if(take.version!==1||take.seed!==seed||take.bpm!==bpm||take.beats!==8||
    !Array.isArray(path)||!path.length||path.length>260||
    !Array.isArray(notes)||!notes.length||notes.length>512)throw Error();
  for(let i=0;i<path.length;i++){
    const p=path[i];
    if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||p[0]>=8||
      (i?p[0]<=path[i-1][0]:p[0]!==0)||p.slice(1).some(n=>Math.abs(n)>20))throw Error();
  }
  for(let i=0;i<notes.length;i++){
    const e=notes[i];
    if(!Number.isFinite(e.t)||e.t<0||e.t>=8||(i&&e.t<notes[i-1].t)||
      !Number.isInteger(e.note)||e.note<0||e.note>127||!Number.isInteger(e.velocity)||e.velocity<1||e.velocity>127||
      !Number.isFinite(e.length)||e.length<=0||e.length>4||
      !['glass','wood','tide','staff','basalt'].includes(e.voice))throw Error();
  }
}
