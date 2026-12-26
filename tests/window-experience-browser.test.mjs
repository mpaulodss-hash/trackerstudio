// Optional isolated browser regression: TRACKER_WINDOW_BROWSER_TEST=1 node --test tests/window-experience-browser.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {mkdir} from 'node:fs/promises';
import {WEATHER_LANDSCAPES} from '../src/features/life-weather.js';
const enabled=process.env.TRACKER_WINDOW_BROWSER_TEST==='1';
const origin='http://127.0.0.1:4191';
test('normal magic room has clickable living glass, all day/night views, motion, and private uploads',{skip:!enabled,timeout:120000},async()=>{
 const {chromium}=await import('playwright');
 const build=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{encoding:'utf8'});assert.equal(build.status,0,build.stderr);
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4191','--strictPort'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===99)throw Error('Preview unavailable');await sleep(100);}
  browser=await chromium.launch(process.env.TRACKER_CHROMIUM_PATH?{executablePath:process.env.TRACKER_CHROMIUM_PATH}:{channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo'});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-26T15:00:00Z'));
  await page.goto(origin);
  await page.locator('label.theme-kit-card').filter({has:page.locator('input[value="magic"]')}).click();
  await page.locator('[data-theme-onboarding-apply]').click();
  await page.locator('.scene-window-live .weather-window-button').waitFor();
  assert.equal(await page.locator('.scene-stage.is-decorating').count(),0);
  assert.equal(await page.locator('.scene-stage').getAttribute('data-view-overview'),'true');
  assert.equal(await page.locator('.scene-window-live .weather-window-caption').count(),0);
  const glass=page.locator('.scene-window-live .weather-window-button');
  assert.match(await glass.locator('.weather-pictorial-day').getAttribute('href'),/room-view-magic\.webp/);
  const sceneMotion=glass.locator('.outdoor-fireflies');await sceneMotion.waitFor({state:'attached'});
  assert.match(await sceneMotion.evaluate(e=>getComputedStyle(e).animationName),/outdoor-firefly-drift/);
  await page.waitForFunction(el=>el.getAnimations().some(a=>a.playState==='running'&&Number(a.currentTime)>100),await sceneMotion.elementHandle());

  await page.waitForFunction(()=>document.querySelector('.prop-window .room-pictorial-art')?.dataset.rasterReady==='true');
  assert.ok(await glass.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(hit);}));
  if(process.env.TRACKER_VISUAL_REVIEW==='1'){await mkdir('test-results/visual-review',{recursive:true});await page.screenshot({path:'test-results/visual-review/20-janela-magica-normal.png',animations:'disabled'});}
  await glass.click();await page.locator('[data-weather-panel]').waitFor();
  assert.ok(await page.locator('.weather-foot .weather-source').isVisible());
  const choose=view=>page.locator('[data-weather-action="landscape"][data-value="'+view+'"]').click();
  for(const view of Object.keys(WEATHER_LANDSCAPES)){
   await choose(view);
   assert.match(await page.locator('.weather-hero .weather-pictorial-day').getAttribute('href'),new RegExp('room-view-'+view+'\\.webp'));
   for(const suffix of ['','-night'])assert.equal(await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return img.naturalWidth;},'./assets/room-view-'+view+suffix+'.webp'),1000);
  }
  await choose('magic');
  const motion=page.locator('.weather-hero .outdoor-fireflies');
  assert.notEqual(await motion.evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.emulateMedia({reducedMotion:'reduce'}); assert.equal(await motion.evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.setFixedTime(new Date('2026-12-27T02:00:00Z'));
  await page.locator('.life-heading [data-route="desk"]').click();
  assert.match(await page.locator('.scene-window-live .weather-pictorial-night').getAttribute('href'),/room-view-magic-night\.webp/);
  if(process.env.TRACKER_VISUAL_REVIEW==='1'){await page.screenshot({path:'test-results/visual-review/20b-janela-magica-noite.png',animations:'disabled'});}
  await glass.click();await page.locator('[data-weather-panel]').waitFor();
  const canvasPhoto=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=640;c.height=400;const x=c.getContext('2d');x.fillStyle='#c3c7ae';x.fillRect(0,0,640,400);return c.toDataURL('image/png').split(',')[1];}),'base64');
  await page.locator('[data-weather-upload="day"]').setInputFiles({name:'custom.png',mimeType:'image/png',buffer:canvasPhoto});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.landscape==='custom');
  assert.match(await page.locator('.weather-hero .weather-pictorial-day').getAttribute('href'),/^data:image\/webp;base64,/);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});
