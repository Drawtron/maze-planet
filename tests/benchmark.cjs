const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const html=fs.readFileSync('dist/index.html','utf8');
fs.mkdirSync('artifacts',{recursive:true});
const digest=crypto.createHash('sha256').update(html).digest('hex');
const results={digest,errors:[],checks:[],samples:[],restarts:[]};
function record(name,value){console.log(name,JSON.stringify(value));results[name]=value}
function check(name,ok){if(!ok)process.exitCode=1;console.log(name,!!ok);results.checks.push({name,pass:!!ok})}
async function run(){
 const b=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11','--enable-precise-memory-info']});
 try{
 record('browser',b.version());
 const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true});
 p.on('pageerror',e=>{console.log(e.message);results.errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));results.errors.push(m.text())}});
 const dev=await p.context().newCDPSession(p);
 const heap=async()=>{await dev.send('HeapProfiler.collectGarbage');return Math.round((await dev.send('Runtime.getHeapUsage')).usedSize/1048576*10)/10};
 const {compile}=await import('../build.mjs');
 assert.equal(await compile(),html,'Run npm run build before testing');
 await p.context().setOffline(true);
 await p.goto(require('node:url').pathToFileURL(require('node:path').resolve('dist/index.html')).href);
 await p.waitForSelector('canvas',{timeout:8000});
 await p.waitForSelector('#entry[open]',{timeout:8000});
 await p.screenshot({path:'artifacts/entry.png'});
 await p.click('#enterMaze');
 await p.waitForSelector('#entry[open]',{state:'hidden',timeout:5000});
 await p.click('#bMenu');
 await p.click('#bNew');
 check('in-game new journey confirmation',await p.locator('#newJourney[open]').isVisible());
 await p.click('#stayJourney');
 check('cancel keeps pause open',await p.locator('#pause[open]').isVisible());
 await p.click('#resume');
 await p.evaluate(()=>document.fonts.ready);
 check('offline release',await p.evaluate(()=>window.__mazeBooted && !window.qa && !document.querySelector('#err').offsetWidth && document.fonts.check('600 21px Fredoka')));
 await p.screenshot({path:'artifacts/offline.png'});
 const testHTML=await compile(true);
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:testHTML}));

 const frames=n=>p.evaluate(async n=>{while(n-->0)await new Promise(requestAnimationFrame)},n);
 const state=()=>p.evaluate(()=>qa.state());
 const shot=async name=>{await frames(2);await p.screenshot({path:'artifacts/gpu-'+name+'.png'})};
 const sample=async label=>{
  const ms=await p.evaluate(async()=>{const a=[];let t=await new Promise(requestAnimationFrame);
   do{const end=await new Promise(requestAnimationFrame);a.push(end-t);t=end}while(a.length<360&&a.reduce((x,y)=>x+y,0)<6000);return a});
  const avg=ms.reduce((x,y)=>x+y,0)/ms.length;ms.sort((a,b)=>a-b);
  const v={label,frames:ms.length,fps:+(1000/avg).toFixed(2),p95ms:+ms[Math.ceil(ms.length*.95)-1].toFixed(1),...await state()};
  console.log(v);results.samples.push(v)
 };
 await p.goto('http://localhost/#MP1-00001D4D');await p.waitForFunction(()=>window.__mazeBooted);console.log('Overlay',await p.evaluate(()=>document.querySelector('#err').offsetWidth?document.querySelector('#err').innerText:'hidden'));await frames(3);
 check('WebGL startup',!(await p.locator('#err').isVisible()));
 record('gpu',await p.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 const identity=()=>p.evaluate(()=>qa.identity());
 const original=await identity();
 check('explicit URL code',original.code==='MP1-00001D4D');
 await (await import('./discovery.mjs')).discover(p);
 record('boot',await state());await shot('planet');await frames(35);await sample('planet idle');
 await p.keyboard.press('Space');await p.keyboard.press('c');await frames(4);
 check('auto chase',(await state()).to>=0&&(await state()).chase);
 await frames(55);await p.evaluate(()=>{qa.sky(false);qa.eruption()});await shot('comet');
 await sample('chase autopilot after eruption');check('footprints while walking',(await state()).footprints>0);await p.evaluate(()=>qa.sky(true));await shot('aurora');
 await p.click('#bMenu');await shot('pause');const paused=await state();await frames(4);
 check('pause freezes movement and weather',paused.pause&&paused.climateTime===(await state()).climateTime&&paused.t===(await state()).t);
 await p.click('#resume');await frames(2);check('resume',(await state()).climateTime>paused.climateTime);
 await p.click('#bMode');await frames(2);
 check('recall before entry',(await state()).gameMode==='exploration'&&(await state()).cur===original.start);
 await p.evaluate(()=>{qa.mark();qa.discover()});await frames(3);
 await p.click('#bMode');await frames(2);
 const shared=()=>p.evaluate(()=>qa.shared());
 check('discovery at recall',(await shared()).survey);
 await p.click('#bMode');await frames(4);
 check('shortcut surface',(await shared()).same&&!(await shared()).closed);
 await p.click('#bMode');await frames(3);
 const restored=async()=>{const s=await shared();return s.same&&s.closed&&s.survey&&s.stone};
 check('voluntary return',await restored());
 await p.click('#bMode');await frames(4);await shot('arcade');
 const bloomMap=await identity();
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 check('shared geography', ['code','start','volcano','basin','craters','landmarks'].every(key=>same(original[key],bloomMap[key])));
 check('extra paths',same(original.reserved,bloomMap.paths)&&bloomMap.paths.length>original.paths.length);
 for(const key of ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']){await p.keyboard.press(key);await frames(2);if((await state()).running)break}
 check('key steering',(await state()).running);
 await sample('arcade movement');await p.waitForFunction(()=>qa.state().pelletsCollected>0,null,{timeout:5000}).catch(()=>{});check('dust score',(await state()).pelletsCollected>0&&(await state()).runScore>0);
 await p.evaluate(()=>qa.lose());await frames(3);check('last life results',(await state()).end);
 check('loss preserves survey',await restored());
 await p.evaluate(()=>qa.pad(-1));await frames(2);await p.evaluate(()=>qa.pad(0));await frames(3);
 check('simulated controller A retry',!(await state()).end&&(await state()).lives===3);
 await p.evaluate(()=>qa.pad(-1));await frames(2);
 await p.evaluate(()=>qa.win());await frames(5);
 check('win preserves survey',(await state()).end&&await restored()&&(await shared()).clears===1);
 await p.click('#retry');await frames(4);
 check('next Bloom stays on planet',(await shared()).same&&(await identity()).code===original.code&&(await identity()).enemies.length===3);
 for(let i=0;i<=10;i++){const buildMs=await p.evaluate(()=>qa.restart());await frames(3);
 const {geometries,textures,footprints,cur,region}=await state();const row={i,cur,region,buildMs,geometries,textures,footprints,heapMiB:await heap()};console.log(row);results.restarts.push(row)}
 check('same Bloom after restarts',same({...bloomMap,enemies:(await identity()).enemies},await identity())&&(await identity()).enemies.length===3);
 check('footprint reset',results.restarts.every(v=>v.footprints===0));
 check('bounded resources',results.restarts.every(v=>v.geometries<=results.restarts[0].geometries+1&&v.textures===results.restarts[0].textures));
 check('stable spawn',results.restarts.every(v=>v.cur===results.restarts[0].cur&&v.region===results.restarts[0].region));
 for (let i=0; i<2; i++) {
   await p.evaluate(()=>{document.querySelector('#bMode').click()});await frames(3);
   const exploration=await state();
   check('restored exploration '+i,same(original,await identity()));
   check('exploration return '+i,exploration.gameMode==='exploration'&&!exploration.running&&exploration.footprints===0);
   await p.evaluate(()=>{document.querySelector('#bMode').click()});await frames(3);
   const bloom=await state();
   check('bloom return '+i,bloom.gameMode==='bloom'&&bloom.geometries<=results.restarts[0].geometries+1&&bloom.footprints===0);
 }
 await p.click('#bMode');await p.setViewportSize({width:390,height:844});await frames(5);
 check('restored chase camera',(await state()).chase);
 await p.tap('#bCam');await frames(3);check('touch planet camera',!(await state()).chase);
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
 await p.click('#bMenu');await p.click('#worldTools summary');await shot('code-portrait');
 await p.fill('#planetCode','MP2-00000000');await p.click('#loadCode');
 check('invalid code keeps board', (await state()).pause&&same(original,await identity()));
 await p.click('#bNew');await frames(3);
 const fresh=await identity();
 check('new planet',fresh.code!==original.code&&!same(fresh.paths,original.paths));
 await p.click('#bMenu');await p.fill('#planetCode',original.code.toLowerCase());await p.press('#planetCode','Enter');await frames(3);
 check('load code',same(original,await identity()));
 await p.reload();await p.waitForFunction(()=>window.__mazeBooted);await frames(4);
 check('reload from fragment',same(original,await identity()));
 await p.emulateMedia({reducedMotion:'reduce'});await p.reload();await p.waitForFunction(()=>window.__mazeBooted);await frames(4);check('reduced motion',(await state()).weather===0&&!(await state()).sky);
 check('no game errors',!results.errors.length&&!(await state()).err);
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);results.errors.push(e.message);process.exitCode=1}).finally(()=>fs.writeFileSync('artifacts/gpu-results.json',JSON.stringify(results,null,2)));
