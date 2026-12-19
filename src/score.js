// Times are in beats. No instrument presets or browser objects belong in a take.
export const beats = 8;
export class Transport {
  constructor(seconds, emit) {
    this.seconds=seconds; this.emit=emit;
    this.clear();
  }
  clear(){
    this.mode='empty'; this.notes=[]; this.path=[]; this.muted=false;
    this.start=0; this.next=0; this.cycle=0;
  }
  record(now,point){
    this.clear(); this.mode='record'; this.start=now; this.path.push([0,...point]);
  }
  phase(now){return Math.max(0, (now-this.start)/this.seconds)%beats}
  sample(now,point){
    if(this.mode!=='record')return;
    const t=(now-this.start)/this.seconds;
    if(t<beats && t-this.path.at(-1)[0]>=1/32)this.path.push([t,...point]);
  }
  hit(now,event){
    this.emit(event,now,false);
    const t=(now-this.start)/this.seconds;
    if(this.mode==='record' && this.notes.length<512 && t>=0 && t<beats)this.notes.push({...event,t});
  }
  play(now){
    this.mode='play'; this.start=now; this.next=0; this.cycle=0;
  }
  tick(now){
    const span=this.seconds*beats;
    if(this.mode==='record' && now>=this.start+span){
      if(!this.notes.length){this.clear();return}
      this.play(this.start+span);
    }
    if(this.mode!=='play'||!this.notes.length)return;
    const current=Math.floor((now-this.start)/span);
    if(current>this.cycle){this.cycle=current; this.next=0}
    while(true){
      const e=this.notes[this.next], at=this.start+this.cycle*span+e.t*this.seconds;
      if(at>now+0.095)break;
      if(!this.muted && at>=now-0.08)this.emit(e,Math.max(now,at),true);
      if(++this.next===this.notes.length){this.next=0;this.cycle++}
    }
  }
}

function vlq(n){
  const bytes=[n&127];
  while(n>>=7)bytes.unshift((n&127)|128);
  return bytes;
}
export function midi(notes,bpm){
  const tempo=Math.round(60000000/bpm), end=beats*480;
  const events=[];
  const tails=new Map();
  for(const e of notes){
    const t=Math.min(end-1, Math.round(e.t*480));
    const prev=tails.get(e.note);
    if(prev && prev.start===t)continue;
    if(prev)prev.off[0]=Math.min(prev.off[0],t);
    const off=[Math.min(end,t+Math.max(1,Math.round(e.length*480))),128,e.note,0];
    tails.set(e.note,{start:t,off});
    events.push([t,144,e.note,e.velocity],off);
  }
  events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const track=[0,255,81,3,tempo>>16,tempo>>8&255,tempo&255];
  let last=0;
  for(const [t,...event] of events){track.push(...vlq(t-last),...event);last=t}
  track.push(...vlq(end-last),255,47,0);
  const n=track.length;
  return Uint8Array.of(77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,n>>>24,n>>>16&255,n>>>8&255,n&255,...track);
}
