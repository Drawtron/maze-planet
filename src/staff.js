// Keep the current light alive while Web Audio queues the next note.
export function staffLights(){
  const cues=[];
  function add(time,degree,duration){
    if(cues.length>=16)cues.shift();
    cues.push({time,degree,duration});
  }
  function at(now){
    for(let i=cues.length-1;i>=0;i--){
      const cue=cues[i];
      if(now<cue.time)continue;
      cues.splice(0,i);
      return now<cue.time+cue.duration?cue:null;
    }
    return null;
  }
  return {add,at,clear(){cues.length=0}};
}

// Times are eighth notes on the planet clock. Keep actual contact order,
// even when two close splashes land on the same subdivision.
export function staffListener() {
  let heard=[], answer=[], walking=false, available=0;
  function clear() {
    heard=[];
    answer=[];
    walking=false;
    available=0;
  }
  function listen(step,degree) {
    answer=[];
    heard=heard.filter(n=>n.step>step-16).slice(-3);
    heard.push({step,degree});
  }
  function motion(moving,step) {
    if(moving===walking)return;
    walking=moving;
    answer=[];
    // A brief hesitation keeps the phrase until the first answer actually sounds.
    if(moving || heard.length<2 || step-heard.at(-1).step>8)return;
    if(heard.every(n=>n.degree===heard[0].degree))return;
    let at=Math.ceil(step+2-1e-7);
    if(at<available)return;
    for(let i=0;i<heard.length;i++){
      if(i)at+=Math.max(1,Math.min(3,heard[i].step-heard[i-1].step));
      answer.push({step:at,degree:heard[i].degree+5});
    }
    if(answer.at(-1).degree!==5)answer.push({step:at+2,degree:5});
    answer.at(-1).home=true;
  }
  function take(step) {
    while(answer.length && answer[0].step<step)answer.shift();
    if(answer[0]?.step!==step)return;
    if(heard.length){
      heard=[];
      available=step+8;
    }
    return answer.shift();
  }
  return {listen,motion,take,clear};
}
