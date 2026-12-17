import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Run terrain-views.mjs with --before and then without it before packaging.
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:960,height:600}});
  const shots={};
  for(const view of ['Orbit','Chase','Planet']){
    shots[view]=[];
    for(const version of ['before','after']){
      const png=readFileSync('artifacts/terrain-'+version+'/'+view.toLowerCase()+'.png');
      await page.setContent('<body style="margin:0"><img src="data:image/png;base64,'+png.toString('base64')+'">');
      await page.evaluate(()=>document.images[0].decode());
      const jpeg=await page.screenshot({type:'jpeg',quality:88});
      shots[view].push('data:image/jpeg;base64,'+jpeg.toString('base64'));
    }
  }
  const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maze Planet • Terrain comparison</title>
<style>
*{box-sizing:border-box}body{background:#141223;color:#f8f5ed;margin:0 auto;padding:clamp(10px,3vw,32px);max-width:1024px;font:16px system-ui}
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
small{color:#f6ce72;font:600 13px monospace;letter-spacing:.09em}h1{font-size:clamp(22px,4vw,34px);margin:4px 0 10px}
button{font:inherit;color:inherit;background:#302c49;border:0;padding:9px 16px;border-radius:22px;cursor:pointer}
button[aria-pressed=true]{background:#82e7df;color:#11132a}
figure{margin:14px 0;position:relative;aspect-ratio:1.6;overflow:hidden;border-radius:14px;cursor:ew-resize;touch-action:pan-y}
img{width:100%;position:absolute;pointer-events:none}#left{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
i{position:absolute;background:white;left:var(--split);top:0;bottom:0;width:2px;box-shadow:0 0 5px #141223}
input{width:100%;margin:0;accent-color:#82e7df}p{color:#c2bcd7;font-size:14px}footer{font-weight:600;margin-top:6px}
</style>
<header><div><small>MAZE PLANET &nbsp; / &nbsp; MP1-FB46C2A7</small><h1>Cinder Crown</h1></div>
<nav><button>Orbit</button><button>Chase</button><button>Planet</button></nav></header>
<figure style="--split:50%"><img id="right" alt="8.0A terrain"><img id="left" alt="7.9C terrain"><i></i></figure>
<input aria-label="Show previous terrain" type="range" value="50">
<footer><span>7.9C &nbsp; Before</span><span>8.0A &nbsp; After</span></footer>
<p>Drag across the scene to compare the cliff edges, rock clusters and ground shading. Both views use the same two-geode save. Weather and moving objects may differ.</p>
<script>
const shots=${JSON.stringify(shots)},buttons=document.querySelectorAll('button'),frame=document.querySelector('figure'),slider=document.querySelector('input');
for(const b of buttons)b.onclick=()=>{
  for(const item of buttons)item.setAttribute('aria-pressed',item===b);
  const [a,z]=shots[b.textContent];document.querySelector('#left').src=a;document.querySelector('#right').src=z;
};
buttons[0].click();
slider.oninput=()=>frame.style.setProperty('--split',slider.value+'%');
function slide(e){slider.value=100*(e.clientX-frame.getBoundingClientRect().left)/frame.clientWidth;slider.oninput()}
frame.onpointerdown=e=>{frame.setPointerCapture(e.pointerId);slide(e)};
frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId))slide(e)};
</script></html>`;
  await page.setContent(html);
  for(const label of Object.keys(shots)){
    await page.getByRole('button',{name:label}).click();
    await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
    assert.equal(await page.locator('button[aria-pressed=true]').innerText(),label);
  }
  await page.locator('figure').click({position:{x:180,y:100}});
  assert.equal(await page.locator('input').inputValue(),'20');
  writeFileSync('Maze-Planet-8.0A-Comparison.html',html);
  console.log('Three views and slider passed',Buffer.byteLength(html));
}finally{await browser.close()}
