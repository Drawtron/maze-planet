const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const html=fs.readFileSync('Stage-7.html','utf8');
const digest=crypto.createHash('sha256').update(html).digest('hex');
assert.equal(digest,'e6d27bd77b0d7be5510a0dfe7c26b42d6093271937f66c88000ae81e6bd38916');
const results={digest,errors:[],checks:[],samples:[],restarts:[]};
function record(name,value){console.log(name,JSON.stringify(value));results[name]=value}
function check(name,ok){if(!ok)process.exitCode=1;console.log(name,!!ok);results.checks.push({name,pass:!!ok})}
const probe=`
  window.qa={
    state:()=>({gameMode,cur,to,t,auto,running,chase,arcade,lives,pelletsCollected,runScore,climateTime,
      weather:weather.visible?weather.count:0,sky:skyEvent.visible,phase:skyEvent.material.uniforms.phase.value,
      pause:pausePanel.open,end:resultsPanel.open,region:lastRegion?.name,
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...renderer.info.memory,
      err:$('err').offsetWidth ? $('err').innerText : '',footprints:fpPool.filter(f=>f.life>0).length}),
    sky:night=>{skyEvent.visible=false;skyDelay=0;nextAurora=night;skyEvent.visible=true;
      skyEvent.material.uniforms.aurora.value=night;skyAge=night?5:1.6;},
    lose:()=>{lives=1;running=true;invulnTimer=geodePowerTimer=celebrate=0;
      Object.assign(enemies[0],{state:'active',cur,to,t,release:Infinity})},
    restart:()=>{window.reseed(7501);const start=performance.now();newMaze();return performance.now()-start},
    eruption:()=>{eruptionCountdown=0},
    pad:n=>{navigator.getGamepads=()=>[{index:0,connected:true,mapping:'standard',axes:[0,0],
      buttons:Array.from({length:16},(_,i)=>({pressed:i===n}))}]}
  };
`;
async function run(){
 const b=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11','--enable-precise-memory-info']});
 try{
 record('browser',b.version());
 const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true});
 p.on('pageerror',e=>{console.log(e.message);results.errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));results.errors.push(m.text())}});
 const dev=await p.context().newCDPSession(p);
 const heap=async()=>{await dev.send('HeapProfiler.collectGarbage');return Math.round((await dev.send('Runtime.getHeapUsage')).usedSize/1048576*10)/10};
 await p.route('**/*',r=>r.request().url().includes('three.module.js')?r.fulfill({path:'three.module.js',contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}}):r.fulfill({contentType:'text/html',body:html.replace('  syncControls();\n  newMaze();\n  frame();',probe+'  syncControls();\n  newMaze();\n  frame();')}));
 await p.addInitScript(()=>{let s=751;window.reseed=n=>s=n;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)});
 const frames=n=>p.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
 const state=()=>p.evaluate(()=>qa.state());
 const shot=async name=>{await frames(2);await p.screenshot({path:'gpu-'+name+'.png'})};
 const sample=async label=>{
  const ms=await p.evaluate(async()=>{const a=[];let t=await new Promise(requestAnimationFrame);
   do{const end=await new Promise(requestAnimationFrame);a.push(end-t);t=end}while(a.length<360&&a.reduce((x,y)=>x+y,0)<6000);return a});
  const avg=ms.reduce((x,y)=>x+y,0)/ms.length;ms.sort((a,b)=>a-b);
  const v={label,frames:ms.length,fps:+(1000/avg).toFixed(2),p95ms:+ms[Math.ceil(ms.length*.95)-1].toFixed(1),...await state()};
  console.log(v);results.samples.push(v)
 };
 await p.goto('http://localhost/');await frames(3);
 check('WebGL startup',!(await p.locator('#err').isVisible()));
 record('gpu',await p.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 record('boot',await state());await shot('planet');await frames(35);await sample('planet idle');
 await p.keyboard.press('Space');await p.keyboard.press('c');await frames(4);
 check('auto chase',(await state()).to>=0&&(await state()).chase);
 await frames(55);await p.evaluate(()=>{qa.sky(false);qa.eruption()});await shot('comet');
 await sample('chase autopilot after eruption');await p.evaluate(()=>qa.sky(true));await shot('aurora');
 await p.click('#bMenu');const paused=await state();await frames(4);
 check('pause freezes movement and weather',paused.pause&&paused.climateTime===(await state()).climateTime&&paused.t===(await state()).t);
 await p.click('#resume');await frames(2);check('resume',(await state()).climateTime>paused.climateTime);
 await p.evaluate(()=>reseed(7501));await p.click('#bMode');await frames(4);await shot('arcade');
 for(const key of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']){await p.keyboard.press(key);await frames(2);if((await state()).running)break}
 check('key steering',(await state()).running);
 await sample('arcade movement');await p.waitForFunction(()=>qa.state().pelletsCollected>0,null,{timeout:5000}).catch(()=>{});check('dust score',(await state()).pelletsCollected>0&&(await state()).runScore>0);
 await p.evaluate(()=>qa.lose());await frames(3);check('last life results',(await state()).end);
 await p.evaluate(()=>qa.pad(-1));await frames(2);await p.evaluate(()=>qa.pad(0));await frames(3);
 check('simulated controller A retry',!(await state()).end&&(await state()).lives===3);
 await p.evaluate(()=>qa.pad(-1));await frames(2);
 for(let i=0;i<=10;i++){const buildMs=await p.evaluate(()=>qa.restart());await frames(3);
 const {geometries,textures,footprints,cur,region}=await state();const row={i,cur,region,buildMs,geometries,textures,footprints,heapMiB:await heap()};console.log(row);results.restarts.push(row)}
 await p.click('#bMode');await p.setViewportSize({width:390,height:844});await frames(5);
 await p.tap('#bCam');await frames(3);check('touch chase',(await state()).chase);await frames(55);await shot('portrait');
 const touch=await p.context().newCDPSession(p);
 for(const d of ['up','right','left','down']){
   const box=await p.locator('#pad [data-d="'+d+'"]').boundingBox();
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await frames(5);await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   if((await state()).to>=0)break;
 }
 check('touch steering',(await state()).to>=0);

 await p.tap('#bPing');check('touch ping',await p.locator('#bPing').getAttribute('aria-pressed')==='true');
 await p.emulateMedia({reducedMotion:'reduce'});await p.reload();await frames(4);check('reduced motion',(await state()).weather===0&&!(await state()).sky);
 check('no game errors',!results.errors.length&&!(await state()).err);
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);results.errors.push(e.message);process.exitCode=1}).finally(()=>fs.writeFileSync('gpu-results.json',JSON.stringify(results,null,2)));
