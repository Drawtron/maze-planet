import {discover} from './discovery.mjs';
import {chromium} from 'playwright-core';
import {compile} from '../build.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
const html=await compile(true), code='MP1-FB46C2A7', key='mazePlanet.progress';
const ctx=await b.newContext();
async function open(context=ctx,hash=''){
  const p=await context.newPage();
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>console.error(e));
  p.on('dialog',d=>d.accept());
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
  await p.goto('http://localhost/'+hash);
  await p.waitForFunction(()=>window.__mazeBooted);
  return p;
}
async function load(p,data){
  await p.setInputFiles('#saveFile',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(data)});
}
try {
  let p=await open(ctx,'#'+code);
 await discover(p);
  for(const i of [0,2]){
    await p.evaluate(i=>qa.discover(i),i);
    await p.waitForFunction(i=>qa.progress().found.length===i,i===0?1:2);
  }
  const expected=await p.evaluate(()=>qa.progress()), position=await p.evaluate(()=>qa.state().cur);
  await p.click('#bMenu');await p.click('#bSound');
  await p.close();
  p=await open();
  assert.deepEqual(await p.evaluate(()=>qa.progress()),expected);
  assert.equal(await p.evaluate(()=>qa.state().cur),position);
  assert.equal(await p.textContent('#bSound'),'Muted');
  console.log('Two specific geodes, position, flags, goal and mute restored');
  await p.click('#bMode');await p.click('#bMode');
  await p.evaluate(()=>qa.win());
  await p.waitForSelector('#results[open]');
  await p.click('#retry');
  await p.close();
  p=await open();
  expected.clears++;
  assert.deepEqual(await p.evaluate(()=>qa.progress()),expected);
  assert(await p.evaluate(()=>qa.state().gameMode==='exploration'&&qa.state().cur===qa.identity().start));
  console.log('Bloom interruption and completed tier restored');
  await p.click('#bMenu');await p.click('#bNew');await p.click('#bMenu');
  await p.click('#worldTools summary');await p.selectOption('#visited',code);
  assert.deepEqual(await p.evaluate(()=>qa.progress()),expected);
  await p.click('#bMenu');
  const next=p.waitForEvent('download');await p.click('#exportSave');
  const download=await next;
  const raw=readFileSync(await download.path(),'utf8');
  assert.equal(Object.keys(JSON.parse(raw).planets).length,2);
  await p.close();
  const clean=await b.newContext();
  p=await open(clean,'#MP1-00000000');
  await p.click('#bMenu');
  await p.click('#worldTools summary');
  assert(await p.isVisible('#importSave'));
  for (const bad of ['{',raw.replace('"version":1','"version":99'),raw.replace('"geodes":[0,2]','"geodes":[0,0]')]){
    await load(p,bad);await p.waitForFunction(()=>document.querySelector('#saveNote').textContent.includes('Invalid'));
    assert.equal(await p.evaluate(()=>qa.identity().code),'MP1-00000000');
  }
  await load(p,raw);
  await p.waitForFunction(()=>!qa.state().pause);
  assert.deepEqual(await p.evaluate(()=>qa.progress()),expected);
  await p.click('#bMenu');assert.equal(await p.locator('#visited option').count(),3);
  console.log('Export, clean import, planet merge, malformed and incompatible imports passed');
  await p.evaluate(k=>localStorage.setItem(k,'{'),key);
  await p.close();
  p=await open(clean);
  assert.deepEqual(await p.evaluate(()=>qa.progress()),expected);
  console.log('IndexedDB restored after corrupt local copy');
  await p.close();
  const blocked=await b.newContext();
  await blocked.addInitScript(()=>{for (const k of ['indexedDB','localStorage']) Object.defineProperty(window,k,{get(){throw Error('disabled')}})});
  p=await open(blocked);
  await p.click('#bMenu');assert.match(await p.textContent('#saveStatus'),/unavailable/);
  console.log('Storage disabled safely');
}finally{await b.close()}
