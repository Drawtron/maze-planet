// Sample the same height field the walker stands on, in the local tangent plane.
// A full circle keeps the listening position independent of the camera and facing.
export function acousticProbe(planet,basics){
  const x=basics.V(),y=basics.V(),p=basics.V(),pole=basics.V(1,0,0);
  const rays=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6;
    return [Math.cos(a)*basics.W*2.18,Math.sin(a)*basics.W*2.18];
  });
  const ramp=(v,a,b)=>{
    const u=Math.max(0,Math.min(1,(v-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const round=v=>Math.round(v*32)/32;
  return function sample(n,burst=0){
    x.crossVectors(n,Math.abs(n.y)<0.9?basics.up:pole).normalize();
    y.crossVectors(n,x);
    const floor=planet.heightAt(n,planet.pathDist(n));
    let total=0;
    for(const [u,v] of rays){
      p.copy(n).addScaledVector(x,u).addScaledVector(y,v).normalize();
      total+=ramp(planet.heightAt(p,planet.pathDist(p))-floor,0.12,1.08);
    }
    const canyon=round(ramp(total/rays.length,0.26,0.71));
    // Both poles are blocked. The mix peaks on their walkable rims.
    const mist=round(1-ramp(n.angleTo(planet.poolDir),planet.PB+0.055,planet.PB+0.37));
    const lava=1-ramp(n.angleTo(planet.volcDir),planet.VB,planet.VB+0.48);
    const heat=round(Math.min(1,lava*(0.86+0.44*burst)));
    return {canyon,mist,heat};
  };
}

export function wallOcclusion(planet,basics){
  const p=basics.V();
  return function occlude(fromNrm,toNrm){
    const h0=planet.heightAt(fromNrm,planet.pathDist(fromNrm));
    const h1=planet.heightAt(toNrm,planet.pathDist(toNrm));
    let peak=0;
    for(let i=1;i<=5;i++){
      const t=i/6;
      p.copy(fromNrm).lerp(toNrm,t).normalize();
      const ridge=planet.heightAt(p,planet.pathDist(p))-(h0+(h1-h0)*t);
      if(ridge>peak) peak=ridge;
    }
    const u=Math.max(0,Math.min(1,(peak-0.18)/0.72));
    return u*u*(3-2*u);
  };
}

export function localMix(base,{canyon,mist,heat}){
  const [drive,sweep,echo,loop,plate]=base;
  const limit=v=>Math.round(Math.max(0,Math.min(100,v)));
  return [
    limit(drive+(100-drive)*heat),
    limit(sweep+(100-sweep)*mist*0.93),
    limit(echo+(100-echo)*canyon*0.58),
    limit(loop+(100-loop)*mist*0.35),
    limit(plate*(0.62-0.17*heat)+(95-plate*0.62)*canyon)
  ];
}
