// Read actual contacts on the audio clock. Never retime the planet's tape loop.
export function strideClock(){
  let last=-Infinity, period=0, count=0;
  function reset(){last=-Infinity;period=count=0;}
  function hit(now){
    const gap=now-last;
    last=now;
    if(gap<0.20 || gap>0.56 || (period && Math.abs(gap-period)>0.14)){
      period=count=0;
      return null;
    }
    period=period?period*0.6+gap*0.4:gap;
    if(++count<2)return null;
    const step=(count-2)%8;
    // Leave a hole after each pair. Longer walks get a syncopated turnaround.
    if(step===2 || step===5)return null;
    return {step,period,delay:period*(step===7?0.75:0.5)};
  }
  return {hit,reset};
}
