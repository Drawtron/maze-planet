import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export async function crossPass(p,mobile=false){
  for(const d of 'UURRUULLLLUUURRUU'){
    const direction=({U:'up',L:'left',R:'right'})[d];
    const cell=await p.getAttribute('#hint','data-cell');
    if(mobile)await p.tap('[data-d='+direction+']');
    else await p.keyboard.press('Arrow'+direction[0].toUpperCase()+direction.slice(1));
    await p.waitForFunction(c=>document.querySelector('#hint').dataset.cell!==c,cell);
  }
  await p.waitForSelector('body:not(.inPass)');
}

export async function discover(p) {
  await p.waitForFunction(()=>window.__mazeBooted);
  await crossPass(p);
  await p.keyboard.down('ArrowUp');
  await p.waitForFunction(()=>!document.body.classList.contains('seeking'));
  await p.keyboard.up('ArrowUp');
  await p.click('#bMode');
  await p.click('#bCam');
}

if(process.argv[1]?.endsWith('discovery.mjs')){
 const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
 try{
 for(const mobile of [false,true]){
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1040,height:680},hasTouch:true,isMobile:mobile});
 const id=mobile?'phone':'desktop';
 p.on('pageerror',e=>console.log(e.message));
 await p.addInitScript(()=>{
   window.pitches=[];
   const start=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...args){pitches.push(this.frequency.value);return start.apply(this,args)};
 });
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/index.html','utf8')}));
 await p.goto('http://localhost/#MP1-FB46C2A7');
 await p.waitForFunction(()=>window.__mazeBooted || document.querySelector('#err').offsetWidth);
 assert.equal(await p.locator('#err').isVisible(),false,await p.innerText('#err'));
 await p.keyboard.press('c');await p.keyboard.press('p');
 assert.equal(await p.textContent('#bCam'),'Chase cam');
 assert.equal(await p.isVisible('#bMode'),false);
 await p.waitForTimeout(600);
 const shot=label=>p.screenshot({path:'artifacts/'+id+'-'+label+'.png'});
 await shot('quiet');
 assert(await p.isVisible('[data-d=up]'));
 assert.equal(await p.locator('#pad button:visible').count(),4);
 const before=await p.evaluate(()=>pitches);
 console.log(id,'before',before);
 assert(before.length && before.length<=4 && new Set(before).size===1);
 await crossPass(p,mobile);
 if(mobile){
   const box=await p.locator('[data-d=up]').boundingBox();
   const dev=await p.context().newCDPSession(p);
   await dev.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+20,y:box.y+20}]});
   p.release=()=>dev.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{await p.keyboard.down('ArrowUp');p.release=()=>p.keyboard.up('ArrowUp')}
 await p.waitForTimeout(2390);await shot('approach');
 await p.waitForSelector('body.rescue');await p.waitForTimeout(2350);await shot('rescue');await p.waitForTimeout(3450);await shot('jump');
 await p.waitForFunction(()=>!document.body.classList.contains('seeking') || document.querySelector('#err').offsetWidth,null,{timeout:12000});
 assert.equal(await p.isVisible('#err'),false,await p.innerText('#err'));
 await p.release();
 await p.waitForTimeout(2050);await shot('awake');
 assert(await p.isVisible('#bCam'));
 assert(await p.evaluate(()=>JSON.parse(localStorage['mazePlanet.progress']).player.staff));
 assert(await p.evaluate(()=>new Set(pitches).size>4));
 await p.click('#bCam');assert.equal(await p.textContent('#bCam'),'Planet cam');
 await p.reload();await p.waitForFunction(()=>window.__mazeBooted);
 assert(await p.isVisible('#bCam'));
 await p.close();console.log(id,'pickup, sound, camera and reload passed');
 }
 } finally {await browser.close()}
}
