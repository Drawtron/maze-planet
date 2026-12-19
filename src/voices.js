import {createBank} from './instruments.js';

// Each voice receives the same events. Output adapters own all preset-specific behaviour.
export function voices(ctx, master){
  const bank=createBank(ctx);
  const buses=[ctx.createGain(),ctx.createGain()];
  const echo=ctx.createDelay(1), wet=ctx.createGain();
  echo.delayTime.value=0.28; wet.gain.value=0.18;
  echo.connect(wet).connect(master);
  for(const bus of buses){bus.connect(master);bus.connect(echo)}
  let preset='terrain', port=null;
  const pending=new Map();
  function stop(loopOnly=false){
    bank.cancel(buses[1]);
    if(!loopOnly)bank.cancel(buses[0]);
    if(port){
      for(const [note,item] of pending){
        if(loopOnly&&!item.loop)continue;
        clearTimeout(item.on);clearTimeout(item.off);
        if(item.sounding && port.state==='connected')port.send([128,note,0]);
        pending.delete(note);
      }
    }
  }
  function play(e,time,loop,beat){
    const duration=e.length*beat;
    if(port){
      if(port.state!=='connected')return;
      const out=port;
      const item={loop};
      // A pending onset must not silence a repeated note early.
      const fire=()=>{
        queued.delete(item);
        if(port!==out || out.state!=='connected')return;
        const prev=pending.get(e.note);
        if(prev){clearTimeout(prev.off);out.send([128,e.note,0])}
        pending.set(e.note,item);
        out.send([144,e.note,e.velocity]);item.sounding=true;
        item.off=setTimeout(()=>{
          if(out.state==='connected')out.send([128,e.note,0]);
          pending.delete(e.note);
        },duration*1000);
      };
      queued.add(item);
      item.on=setTimeout(fire,Math.max(0,time-ctx.currentTime)*1000);
      return;
    }
    const voice=preset==='terrain'?e.voice:preset;
    const gain={glass:0.11,wood:0.16,staff:0.11,tide:0.12,basalt:0.13}[voice];
    bank.play(voice,buses[+loop],440*2**((e.note-69)/12),time,
      gain*e.velocity/100*(loop?0.82:1),duration*(voice==='tide'?2:1),loop?-0.18:0.18);
  }
  const queued=new Set();
  function cancel(loop=false){
    for(const item of queued)if(!loop||item.loop){clearTimeout(item.on);queued.delete(item)}
    stop(loop);
  }
  return {play,cancel,select(name,output){cancel();preset=name;port=output}};
}
