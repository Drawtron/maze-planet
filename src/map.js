import {streams,planetCode} from './seed.js';
import {trailScore} from './trail.js';

// Low-GPU view of the same MP1 graph. Project each cell on the local tangent plane.
export function initMap({basics,planet,session:s,controls,scoring,sound},seed,clock,redraw){
  const {V,$,R}=basics, audio=sound.AudioEngine, cells=planet.cells;
  const stream=streams(seed),spawn=stream('spawn');
  planet.genMaze(false,stream);
  do s.cur=Math.floor(spawn()*cells.length);while(planet.blocked.has(s.cur));
  const sites=trailScore(planet,seed,s.cur);
  s.to=-1;s.code=planetCode(seed);
  const dir=i=>cells[i].dir;
  s.nrm=dir(s.cur).clone();s.pos=s.nrm.clone().multiplyScalar(R);
  const up=dir([...cells[s.cur].open][0]).clone().projectOnPlane(s.nrm).normalize(),right=V();
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
  document.body.prepend(canvas);
  let w,h,scale,wide=false;
  function resize(){
    const d=Math.min(2,devicePixelRatio);
    w=innerWidth;h=innerHeight;canvas.width=w*d;canvas.height=h*d;g.setTransform(d,0,0,d,0,0);
    scale=Math.min(w,h)*(wide?0.43:0.85);
  }
  resize();addEventListener('resize',resize);
  controls.setCamera=(_,near)=>{wide=!near;resize()};
  $('switchView').textContent='Zoom';
  $('bCam').onclick=()=>controls.setCamera(false,wide);
  let timer;
  scoring.showToast=(msg,ms)=>{const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('on'),ms)};
  const keys={w:'up',a:'left',s:'down',d:'right',arrowup:'up',arrowdown:'down',arrowleft:'left',arrowright:'right'};
  let held='',tap='',t=0,last=performance.now(),foot=0,side=false;
  const press=k=>{audio.init();tap=held=k};
  addEventListener('keydown',e=>{
    if(e.target.matches('input,select'))return;
    const k=e.key.toLowerCase();
    if(keys[k]){e.preventDefault();if(!e.repeat)press(keys[k])}
    if(k==='c'&&!e.repeat)$('bCam').click();
  });
  addEventListener('keyup',e=>{if(held===keys[e.key.toLowerCase()])held=''});
  addEventListener('blur',()=>{held=tap=''});
  for(const b of document.querySelectorAll('#pad button')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.d)};
    b.onlostpointercapture=()=>{held=''};
  }
  const project=p=>[w/2+p.dot(right)*scale,h*0.425-p.dot(up)*scale];
  function dot([x,y],r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  const v=V();
  function frame(now){
    const dt=Math.min((now-last)/1000,0.065);last=now;
    right.crossVectors(up,s.nrm).normalize();
    if(s.to<0&&(tap||held)){
      const k=tap||held;tap='';
      let best=0.52;
      for(const n of cells[s.cur].open){
        v.copy(dir(n)).projectOnPlane(s.nrm).normalize();
        const cos=v.dot(k==='up'||k==='down'?up:right)*(k==='down'||k==='left'?-1:1);
        if(cos>best){best=cos;s.to=n}
      }
    }
    if(s.to>=0){
      const a=dir(s.cur),b=dir(s.to),old=t;
      t=Math.min(1,t+dt*2.65/(a.angleTo(b)*R));
      s.nrm.copy(a).lerp(b,t).normalize();s.pos.copy(s.nrm).multiplyScalar(R);
      for(const site of sites){
        const f=site.a===s.cur&&site.b===s.to?site.t:site.b===s.cur&&site.a===s.to?1-site.t:-1;
        if(old<f&&t>=f)audio.playTerrain(site.kind,site.degree);
      }
      foot-=dt;
      if(foot<=0){audio.playFootstep('dust',side=!side);foot+=0.8/2.65}
      if(t>=1){s.cur=s.to;s.to=-1;t=0}
    }else foot=0;
    up.projectOnPlane(s.nrm).normalize();right.crossVectors(up,s.nrm).normalize();
    g.clearRect(0,0,w,h);
    g.lineCap='round';g.beginPath();
    for(const [a,b] of planet.edges){
      if(dir(a).dot(s.nrm)<0.2||dir(b).dot(s.nrm)<0.2)continue;
      g.moveTo(...project(dir(a)));g.lineTo(...project(dir(b)));
    }
    for(const [width,color] of [[0.083,'#53467e'],[0.073,'#241f41'],[0.003,'#655585']]){
      g.strokeStyle=color;g.lineWidth=width*scale;g.stroke();
    }
    for(const p of sites)if(dir(p.a).dot(s.nrm)>0.3)
      dot(project(v.copy(dir(p.a)).lerp(dir(p.b),p.t).normalize()),4,p.kind==='water'?'#68cdf6':'#ffa54e');
    const shade=g.createRadialGradient(w/2,h*.425,scale*.2,w/2,h*.425,scale*.97);
    shade.addColorStop(0,'#0c0b2000');shade.addColorStop(1,'#0c0b20');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    redraw();
    let pulse;
    g.beginPath();let pen=false;
    for(const p of clock.path){
      v.fromArray(p,1).normalize();
      if(v.dot(s.nrm)<.15){pen=false;continue}
      const xy=project(v);
      if(pen)g.lineTo(...xy);else g.moveTo(...xy);
      pen=true;if(p[0]<=clock.phase(audio.time()))pulse=xy;
    }
    g.strokeStyle=clock.muted?'#556677':'#77e8cb';g.lineWidth=3;g.stroke();
    const home=project(s.nrm);
    dot(home,18,'#7dfcdd33');dot(home,10,'#76f4d7');dot(home,6,'#1d1a33');
    if(pulse&&clock.mode==='play'&&!clock.muted){dot(pulse,15,'#ffcc5566');dot(pulse,6,'#ffef99')}
    requestAnimationFrame(frame);
  }
  $('launch').remove();document.body.classList.add('ready');window.__mazeBooted=true;
  requestAnimationFrame(frame);
}
