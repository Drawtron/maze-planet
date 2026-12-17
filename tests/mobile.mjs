import {discover} from './discovery.mjs';
import {chromium} from 'playwright-core';
import {compile} from '../build.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const b=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11']});
const html=await compile(true);
try {
 let baseline;
 for(const mobile of [false,true]){
  const p=await b.newPage(mobile?{isMobile:true,hasTouch:true,userAgent:'Android Mobile',viewport:{width:390,height:844}}:{});
  await p.context().grantPermissions(['clipboard-write','clipboard-read'],{origin:'http://localhost'});
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
  await p.goto('http://localhost/#MP1-00000000');await p.waitForFunction(()=>window.__mazeBooted);
  const identity=await p.evaluate(()=>qa.identity());
  assert.equal(identity.code,'MP1-00000000');
  if(mobile) assert.deepEqual(identity,baseline); else baseline=identity;
  await discover(p);await p.click('#bMenu');await p.click('#worldTools summary');await p.click('#copyCode');
  await p.waitForFunction(()=>document.querySelector('#seedNote').textContent.includes('copied'),null,{timeout:3000});
  assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),identity.code);
  await p.close();
 }
 const report={code:baseline.code,desktopAndEmulatedMobileMatch:true,clipboardRoundTrip:true};
 console.log(report);
 writeFileSync('artifacts/mobile-check.json',JSON.stringify(report,null,2));
} finally {await b.close()}
