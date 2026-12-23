import {freshSeed, planetCode, streams} from './seed.js';

export function initObservatory({observatory, basics, session, controls, gems}) {
  const $=basics.$, dialog=$('observatory'), canvas=$('obsChart');
  let destination=null;
  function freshWorld(){
    let seed=freshSeed();
    while(seed===session.seed || session.savedPlanet(seed)) seed=(seed+1)>>>0;
    return seed;
  }
  function isUnlocked(){
    return session.awakened && session.gameMode==='exploration' && gems.geodesCollected===3;
  }
  function open(){
    if(!isUnlocked() || session.temple.state!=='viewing' || dialog.open)return;
    controls.keys.clear();
    controls.clearTurn?.();
    controls.controllerDirection = null;
    destination=freshWorld();
    $('obsStatus').textContent='Maze '+session.stage+' complete';
    $('obsVisit').textContent='Travel to maze '+(session.stage+1);
    drawChart();
    dialog.showModal();
  }
  function close(){
    if(!dialog.open)return;
    destination=null;
    dialog.close();
    session.temple.leave();
  }
  function travel(){
    if(!dialog.open || !isUnlocked() || session.temple.state!=='viewing' || destination===null)return;
    const seed=destination;
    close();
    session.newMaze(session.stage+1,seed,null);
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  $('obsClose').onclick=close;
  $('obsVisit').onclick=travel;
  Object.assign(observatory,{panel:dialog,open,close,freshWorld,isUnlocked});

  function drawChart() {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 360, H = 180;
    if (canvas.width !== W * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep-space nebula backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 10, W * 0.5, H * 0.5, W * 0.7);
    bg.addColorStop(0, '#181036');
    bg.addColorStop(1, '#05040d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle background starfield
    ctx.fillStyle = 'rgba(210, 228, 255, 0.45)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 89 + 17) % W;
      const sy = (i * 53 + 29) % H;
      const sr = i % 5 === 0 ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ancient brass telescope reticle & eyepiece vignette
    ctx.save();
    ctx.strokeStyle = 'rgba(216, 168, 82, 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.5, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 86, H * 0.5); ctx.lineTo(W * 0.5 - 66, H * 0.5);
    ctx.moveTo(W * 0.5 + 66, H * 0.5); ctx.lineTo(W * 0.5 + 86, H * 0.5);
    ctx.moveTo(W * 0.5, H * 0.5 - 84); ctx.lineTo(W * 0.5, H * 0.5 - 66);
    ctx.moveTo(W * 0.5, H * 0.5 + 66); ctx.lineTo(W * 0.5, H * 0.5 + 84);
    ctx.stroke();
    ctx.restore();

    const rnd=streams(destination)('telescope');
    const hue=Math.floor(360*rnd());
    ctx.translate(W/2,H/2);
    const halo=ctx.createRadialGradient(0,0,35,0,0,64);
    halo.addColorStop(0,'hsla('+hue+',90%,68%,0.48)');
    halo.addColorStop(1,'transparent');
    ctx.fillStyle=halo;
    ctx.fillRect(-64,-64,128,128);
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,38,0,Math.PI*2);ctx.clip();
    const surface=ctx.createRadialGradient(-22,-24,1,-14,-15,58);
    surface.addColorStop(0,'#fff8d7');
    surface.addColorStop(0.48,'hsl('+hue+',60%,52%)');
    surface.addColorStop(1,'#08061c');
    ctx.fillStyle=surface;ctx.fillRect(-40,-40,80,80);
    ctx.rotate(rnd()*1.6-0.8);
    for(let i=0;i<23;i++){
      const y=rnd()*80-40;
      ctx.beginPath();ctx.moveTo(-42,y);ctx.quadraticCurveTo(0,y+13,42,y);
      ctx.strokeStyle=i%2?'#11093622':'#fffbdf24';
      ctx.lineWidth=0.5+rnd()*4;ctx.stroke();
    }
    ctx.restore();
    canvas.setAttribute('aria-label','Next planet '+planetCode(destination));
  }
}
