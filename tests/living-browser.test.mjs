import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const enabled=process.env.CI==='true'||process.env.TRACKER_BROWSER_TEST==='1'||process.env.npm_lifecycle_event==='test:browser';
const cwd=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin='http://127.0.0.1:4187';
const getState=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')));
// Visual QA artifacts are opt-in and contain only this isolated, synthetic browser context.
const visualReview=process.env.TRACKER_VISUAL_REVIEW==='1';
async function captureReview(page,name){
 if(!visualReview)return;
 const folder=path.join(cwd,'test-results','visual-review');
 await fs.mkdir(folder,{recursive:true});
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);await Promise.all([...document.querySelectorAll('.scene-world .room-pictorial-image')].map(img=>img.decode().catch(()=>{})));});
 await page.waitForTimeout(650);
 const rasterLayout=await page.evaluate(()=>[...document.querySelectorAll('.scene-world .room-pictorial-image')].map(img=>({id:img.closest('[data-room-raster]')?.dataset.roomRaster,ready:img.closest('[data-room-raster]')?.dataset.rasterReady,opacity:getComputedStyle(img).opacity,w:img.getBoundingClientRect().width,h:img.getBoundingClientRect().height})));
 for(const bitmap of rasterLayout)assert.ok(bitmap.ready==='true'&&bitmap.opacity==='1'&&bitmap.w>0&&bitmap.h>0,JSON.stringify(bitmap));
 const panels=await page.evaluate(()=>[...document.querySelectorAll('.fp-panel[data-fp-layout="managed"]')].filter(el=>el.getBoundingClientRect().width>0&&getComputedStyle(el).visibility!=='hidden').map(el=>{const r=el.getBoundingClientRect();return {kind:el.dataset.fpKind,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight};}));
 for(const panel of panels)assert.ok(panel.x>=-2&&panel.y>=-2&&panel.right<=panel.width+2&&panel.bottom<=panel.height+2,name+' clipped menu '+JSON.stringify(panel));
 await page.screenshot({path:path.join(folder,name+'.png'),animations:'disabled',fullPage:false});
}

async function waitServer(child){
 for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Vite exited before browser test');try{if((await fetch(origin)).ok)return;}catch{}await delay(100);}
 throw Error('Vite did not become available');
}
async function openMenu(page){const menu=page.locator('.room-menu-trigger');if(await menu.isVisible()&&await menu.getAttribute('aria-expanded')!=='true')await menu.click();}
async function openTab(page,tab){
 if(!(await page.locator('.life-tabs').count())){await openMenu(page);await page.locator('.side-nav [data-life-tab="overview"]').click();}
 await page.locator('.life-tabs [data-life-tab="'+tab+'"]').click();
}
async function assertMuralFits(page){
 const fits=await page.evaluate(()=>{const fixture=document.querySelector('.layered-fixture-content--wall'),board=fixture?.querySelector('.lb-wall-board');if(!board)return false;const f=fixture.getBoundingClientRect(),b=board.getBoundingClientRect();return b.bottom<=f.bottom+1&&b.right<=f.right+1&&[...board.querySelectorAll('.lb-wall-postits>button')].every(n=>n.getBoundingClientRect().bottom<=b.bottom+1);});
 assert.ok(fits,'magnetic board and both notes fit inside their frame');
}
async function assertPanelBounds(panel,label){
 await panel.waitFor();
 const box=await panel.evaluate(el=>{const r=el.getBoundingClientRect(),v=visualViewport;return {x:r.left,y:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height,viewportW:v?.width||innerWidth,viewportH:v?.height||innerHeight};});
 assert.ok(box.x>=-2&&box.y>=-2&&box.right<=box.viewportW+2&&box.bottom<=box.viewportH+2, label+' must fit '+JSON.stringify(box));
}
async function testImage(page){
 return Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=420;c.height=600;const x=c.getContext('2d');x.fillStyle='#fff8ed';x.fillRect(0,0,c.width,c.height);x.strokeStyle='#79574d';x.lineWidth=2;for(let i=0;i<=13;i++){x.beginPath();x.moveTo(25+i*26,85);x.lineTo(25+i*26,85+32*14);x.stroke();}for(let i=0;i<=32;i++){x.beginPath();x.moveTo(25,85+i*14);x.lineTo(25+13*26,85+i*14);x.stroke();}return c.toDataURL('image/png').split(',')[1];}),'base64');
}
test('browser integration: isolated real app, mural/tasks/birthdays/finances/weather/reading/cycle, camera, import and covers on desktop/mobile', {skip:!enabled,timeout:300000},async()=>{
 const {chromium}=await import('playwright');
 const build=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{cwd,encoding:'utf8'});assert.equal(build.status,0,build.stderr);
 const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4187','--strictPort'],{cwd,stdio:'ignore'});
 let browser,activeReviewPage;
 try{
  await waitServer(child);
  browser=await chromium.launch({...(process.env.TRACKER_CHROMIUM_PATH?{executablePath:process.env.TRACKER_CHROMIUM_PATH}:{channel:'chrome'}),headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo',locale:'pt-BR'});
  const page=await context.newPage(),errors=[];activeReviewPage=page;
  if(visualReview)await page.clock.setFixedTime(new Date('2026-12-26T15:00:00Z'));
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  page.on('dialog',d=>d.accept());
  // No external data or user profile is used; deterministic forecast fixtures, with source-compatible shapes.
  await context.route('https://geocoding-api.open-meteo.com/**',r=>r.fulfill({json:{results:[{id:1,name:'Cidade de teste',latitude:0,longitude:0,timezone:'America/Sao_Paulo',country:'Brasil'}]},headers:{'access-control-allow-origin':'*'}}));
  const day=await page.evaluate(()=>{const z=new Date();return z.getFullYear()+'-'+String(z.getMonth()+1).padStart(2,'0')+'-'+String(z.getDate()).padStart(2,'0')});
  await context.route('https://api.open-meteo.com/**',r=>r.fulfill({json:{timezone:'America/Sao_Paulo',current:{time:day+'T12:00',temperature_2m:26,apparent_temperature:27,weather_code:0,is_day:1},hourly:{time:[day+'T12:00',day+'T13:00'],temperature_2m:[26,27],weather_code:[0,2],precipitation_probability:[0,15],is_day:[1,1]},daily:{time:[day],sunrise:[day+'T06:10'],sunset:[day+'T18:20'],temperature_2m_min:[18],temperature_2m_max:[28],weather_code:[2]}},headers:{'access-control-allow-origin':'*'}}));
  await page.goto(origin);await page.locator('[data-theme-onboarding]').waitFor();await captureReview(page,'00-onboarding-desktop');await page.locator('[data-theme-onboarding-dismiss]').last().click();await page.locator('.rose-scene-book').first().waitFor();
  await captureReview(page,'01-original-rose-desktop');
  await page.locator('[data-action="enable-layered"]').click();
  await page.locator('[data-scene-world]').waitFor();assert.equal(await page.locator('.lb-wall-board').count(),1);
  await assertMuralFits(page);
  assert.equal(await page.evaluate(()=>document.querySelector('[data-room-phase]').dataset.roomPhase),await page.evaluate(()=>[...document.querySelector('.weather-window-frame').classList].find(x=>x.startsWith('phase-')).slice(6)));
  await page.waitForFunction(()=>[...document.querySelectorAll('.scene-world .room-pictorial-image')].length>=5&&[...document.querySelectorAll('.scene-world .room-pictorial-image')].every(img=>img.complete&&img.naturalWidth>0));
  await captureReview(page,'02-mesa-viva-desktop');
  let state=await getState(page);assert.equal(state.scene.theme,'rose-layered');const original=state.scene.objects;
  assert.equal(await page.locator('.side-nav').isVisible(),false);
  const full=await page.locator('.scene-stage').boundingBox();assert.ok(full.height>=990&&full.width>=1430,'room is full viewport');
  await openMenu(page);assert.ok(await page.locator('.side-nav').isVisible());await page.locator('.room-menu-close').click();
  await page.locator('[data-action="room-camera-toggle"]').click();
  await page.evaluate(()=>{window.__auditWorld=document.querySelector('[data-scene-world]');});
  await page.locator('[data-camera="shelf"]').click();assert.ok((await getState(page)).scene.camera.x<50);
  assert.equal(await page.evaluate(()=>window.__auditWorld===document.querySelector('[data-scene-world]')),true,'camera preserves the room DOM for smooth transitions');
  assert.equal(await page.locator('[data-camera="shelf"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.camera),'shelf');
  await captureReview(page,'03-estante-desktop');
  const beforeNudge=(await getState(page)).scene.camera;await page.locator('[data-camera="right"]').click();assert.ok((await getState(page)).scene.camera.x>beforeNudge.x);
  assert.deepEqual((await getState(page)).scene.objects,original);
  await page.locator('[data-camera="desk"]').click();
  await page.locator('[data-action="toggle-decorate"]').click();
  for(const kit of ['clean','medieval','magic','rose']){await page.locator('[data-action="room-kit"][data-kit="'+kit+'"]').click();assert.equal((await getState(page)).scene.kit,kit);assert.deepEqual((await getState(page)).scene.objects,original);await page.waitForFunction(()=>document.querySelector('.layered-room-shell [data-raster-ready="true"]'));if(kit!=='rose')await captureReview(page,'02-kit-'+kit);}
  await page.locator('.room-editor-toggle').click();
  await page.locator('[data-camera="window"]').click();
  await page.locator('[data-scene-object="clock"]').click();
  await page.locator('.fixture-cycle-label[data-fixture-id="clock"]').click();
  assert.equal((await getState(page)).scene.objects.clock.variant,'digital');
  await page.locator('[data-room-digital-time]').waitFor();
  await page.locator('[data-fixture-color="clock"]').fill('#70567f');
  assert.equal((await getState(page)).scene.objects.clock.color,'#70567f');
  await page.locator('[data-fixture-clear-color="clock"]').click();
  await page.locator('.fixture-cycle-arrow[data-fixture-cycle="-1"][data-fixture-id="clock"]').click();
  assert.equal((await getState(page)).scene.objects.clock.variant,'classic');
  // All three new photo-real digital clock shells expose genuinely live local time/date.
  for(const variant of ['digital-bow','digital-heart','digital-rose']){
    await page.locator('.fixture-cycle-arrow[data-fixture-cycle="-1"][data-fixture-id="clock"]').click();
    assert.equal((await getState(page)).scene.objects.clock.variant,variant);
    await page.locator('[data-scene-object="clock"] .fixture-designer-reading [data-room-digital-time]').waitFor();
    await page.locator('[data-scene-object="clock"] [data-raster-ready="true"]').waitFor();
    assert.match(await page.locator('[data-scene-object="clock"] [data-room-digital-time]').textContent(),/^\d{2}:\d{2}$/);
  }
  await captureReview(page,'03a-digital-rose-desktop');
  for(let i=0;i<3;i++)await page.locator('.fixture-cycle-label[data-fixture-id="clock"]').click();
  assert.equal((await getState(page)).scene.objects.clock.variant,'classic');
  for(const variant of ['digital','calendar','analog-floral','analog-celestial','digital-flip','digital-mint']){
    await page.locator('.fixture-cycle-label[data-fixture-id="clock"]').click();
    assert.equal((await getState(page)).scene.objects.clock.variant,variant);
    if(variant.startsWith('analog-')||variant.startsWith('digital-')){
      const clockNode=page.locator('[data-scene-object="clock"]');
      await clockNode.locator('[data-raster-ready="true"]').waitFor();
      if(variant.startsWith('analog-'))assert.ok(await clockNode.locator('[data-room-clock-hour]').count());
      else assert.ok(await clockNode.locator('[data-room-digital-time]').count());
      await captureReview(page,'16-clock-'+variant);
    }
  }
  for(let i=0;i<6;i++)await page.locator('.fixture-cycle-arrow[data-fixture-cycle="-1"][data-fixture-id="clock"]').click();
  assert.equal((await getState(page)).scene.objects.clock.variant,'classic');
  await page.locator('[data-camera="shelf"]').click();
  await page.locator('[data-scene-object="shelf"]').click({position:{x:28,y:28}});
  await page.locator('.fixture-cycle-label[data-fixture-id="shelf"]').click();
  assert.equal((await getState(page)).scene.objects.shelf.variant,'arch');
  await page.locator('[data-scene-object="shelf"] [data-raster-ready="true"]').waitFor();
  await page.locator('.fixture-cycle-arrow[data-fixture-cycle="-1"][data-fixture-id="shelf"]').click();
  await page.locator('[data-camera="desk"]').click();
  await page.locator('[data-action="object-deselect"]').click();
  await page.locator('.room-editor-toggle').click();
  await page.locator('[data-scene-object="wall"]').click({position:{x:60,y:180}});
  const frameDetails=page.locator('[data-fixture-details="wall"]');await frameDetails.waitFor();
  await frameDetails.locator('[data-fixture-frame-field="material"]').selectOption('velvet');
  await frameDetails.locator('[data-fixture-frame-field="corners"]').selectOption('round');
  await frameDetails.locator('[data-fixture-frame-field="thickness"]').selectOption('12');
  const customFrame=(await getState(page)).scene.objects.wall;
  assert.equal(customFrame.variant,'custom');assert.deepEqual(customFrame.frameDesign,{material:'velvet',corners:'round',thickness:12});
  await page.locator('[data-scene-object="wall"] .fixture-mural-custom').waitFor();
  await assertMuralFits(page);
  // The frame upload is a generated synthetic transparent cutout, not any personal image.
  const framePng=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=280;const x=c.getContext('2d');x.fillStyle='#bb899b';x.fillRect(0,0,400,280);x.strokeStyle='#f4d6df';x.lineWidth=6;x.strokeRect(9,9,382,262);x.clearRect(42,36,316,208);return c.toDataURL('image/png').split(',')[1];}),'base64');
  await frameDetails.locator('[data-fixture-frame-upload]').setInputFiles({name:'moldura-sintetica.png',mimeType:'image/png',buffer:framePng});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).scene.objects.wall.frameArt?.src?.startsWith('data:image/'));
  const personalFrame=(await getState(page)).scene.objects.wall;
  assert.equal(personalFrame.variant,'personal');assert.ok(personalFrame.frameArt.aperture.w>=74&&personalFrame.frameArt.aperture.h>=65);
  await page.locator('[data-scene-object="wall"] .fixture-mural-personal img').waitFor();
  await assertMuralFits(page);await captureReview(page,'03a-mural-autoral-desktop');
  await frameDetails.locator('[data-fixture-frame-remove]').click();
  assert.equal((await getState(page)).scene.objects.wall.frameArt,undefined);
  await page.locator('.fixture-cycle-label[data-fixture-id="wall"]').click(); // custom -> personal (still no artwork)
  await page.locator('.fixture-cycle-label[data-fixture-id="wall"]').click(); // personal -> original
  assert.equal((await getState(page)).scene.objects.wall.variant,'classic');
  await page.locator('[data-action="object-deselect"]').click();
  await page.locator('[data-scene-plant]').selectOption('flower-lavender');
  assert.equal((await getState(page)).scene.objects.plant.art,'flower-lavender');
  await page.locator('[data-room-raster="flower-lavender"][data-raster-ready="true"]').first().waitFor();
  await captureReview(page,'03a-lavanda-refinada');
  await page.locator('[data-scene-plant]').selectOption('flower-tulip');assert.equal((await getState(page)).scene.objects.plant.art,'flower-tulip');
  // Search the expanded library, place an independent trailing plant, and verify its anchor.
  await page.locator('[data-action="add-room-object"]').click();
  await page.locator('[data-decor-search]').fill('jiboia');
  const trailing=page.locator('[data-decor-item][data-art="garden-pothos-trailing"]');
  await trailing.waitFor();
  assert.equal(await page.locator('[data-decor-item][data-art="coquette-perfume"]').isVisible(),false);
  await page.locator('[data-decor-search]').fill('');await page.locator('[data-decor-category="all"]').click();
  await trailing.click();
  const placedPlant=(await getState(page)).scene.customObjects.find(o=>o.art==='garden-pothos-trailing');
  assert.ok(placedPlant&&['shelf','wall','desk'].includes(placedPlant.anchor.surface));
  await page.locator('[data-scene-object="'+placedPlant.id+'"] [data-raster-ready="true"]').waitFor();
  await page.locator('[data-room-asset-action="shelf-contact"]').click();
  assert.equal((await getState(page)).scene.customObjects.find(o=>o.id===placedPlant.id).anchor.surface,'shelf');
  await captureReview(page,'03b-estante-plantas-desktop');
  // Functional notebooks retain their own records, even when placed into
  // a shared pile or attached to the cabinet; each opens independently.
  const booksBefore=(await getState(page)).notebooks;
  await page.locator('.room-edit-drawer [data-book-action="open-organizer"]').click();
  const bookPanel=page.locator('.book-placement-panel');await bookPanel.waitFor();
  await bookPanel.locator('[data-book-position="diary"]').selectOption('pile-a');
  await bookPanel.locator('[data-book-position="habits"]').selectOption('pile-a');
  await bookPanel.locator('[data-book-position="finances"]').selectOption('shelf');
  let arranged=(await getState(page)).scene.objects;
  assert.equal(arranged.diary.placement.mode,'pile');assert.equal(arranged.habits.placement.pile,'a');
  assert.deepEqual([arranged.diary.x,arranged.diary.y],[arranged.habits.x,arranged.habits.y]);assert.equal(arranged.finances.placement.mode,'shelf');
  await bookPanel.locator('[data-book-action="close"]').click();
  await page.locator('[data-action="toggle-decorate"]').click();
  await page.locator('[data-camera="desk"]').click();
  await page.locator('.notebook-pile[data-book-pile="a"]').waitFor();await captureReview(page,'03c-cadernos-empilhados');
  await page.locator('.notebook-pile[data-book-pile="a"]').click();
  await bookPanel.locator('[data-book-action="open-notebook"][data-book-id="book-diary"]').click();
  await page.locator('.notebook-open-button[data-book-id="book-diary"]').waitFor();
  await page.locator('.side-nav [data-route="desk"]').click();
  await page.locator('.notebook-pile[data-book-pile="a"]').click();
  await bookPanel.locator('[data-book-action="open-notebook"][data-book-id="book-habits"]').click();
  await page.locator('.notebook-open-button[data-book-id="book-habits"]').waitFor();
  await page.locator('.side-nav [data-route="desk"]').click();
  await page.locator('[data-camera="shelf"]').click();
  await page.locator('.shelf-notebook-spine[data-notebook-id="book-finances"]').waitFor();await captureReview(page,'03d-estante-funcional');
  await page.locator('.shelf-notebook-spine[data-notebook-id="book-finances"]').click();
  await page.locator('.notebook-open-button[data-book-id="book-finances"]').waitFor();
  await page.locator('.side-nav [data-route="desk"]').click();await page.locator('[data-action="toggle-decorate"]').click();
  const cabinetBefore=(await getState(page)).scene.objects;
  await page.locator('[data-scene-object="shelf"]').press('ArrowRight');
  const cabinetAfter=(await getState(page)).scene.objects;
  assert.notEqual(cabinetAfter.shelf.x,cabinetBefore.shelf.x);assert.ok(Math.abs((cabinetAfter.finances.x-cabinetBefore.finances.x)-(cabinetAfter.shelf.x-cabinetBefore.shelf.x))<.01,'attached notebook follows the moved shelf');
  await page.locator('[data-scene-object="shelf"]').press('ArrowLeft');
  await page.locator('.room-edit-drawer [data-book-action="open-organizer"]').click();
  await bookPanel.locator('[data-book-position="diary"]').selectOption('desk');
  await bookPanel.locator('[data-book-position="habits"]').selectOption('desk');
  await bookPanel.locator('[data-book-position="finances"]').selectOption('desk');
  await bookPanel.locator('[data-book-action="close"]').click();
  assert.deepEqual((await getState(page)).notebooks,booksBefore,'arrangement did not alter notebook content or cover design');
  await page.locator('[data-action="toggle-decorate"]').click();
  // Navigate directly from the magnetic-wall post-it, not solely the menu.
  await page.locator('[data-camera="board"]').click();await page.locator('.lb-wall-check').click();
  const task=page.locator('[data-board-form="task"]');await task.locator('[name="title"]').fill('Lembrete sintético');await task.locator('[name="date"]').fill(day);await task.locator('button[type="submit"]').click();
  await page.locator('[data-board-action="toggle-task"]').click();assert.equal((await getState(page)).life.board.reminders[0].done,true);
  await openTab(page,'birthdays');const person=page.locator('[data-board-form="person"]');await person.locator('[name="name"]').fill('Pessoa de teste');await person.locator('[name="day"]').fill(String(Number(day.slice(-2))));await person.locator('[name="month"]').selectOption(String(Number(day.slice(5,7))));await person.locator('button[type="submit"]').click();
  assert.match(await page.locator('.lb-birth-hero').innerText(),/Pessoa de teste/);
  const calendarDownload=page.waitForEvent('download');await page.locator('[data-action="export-life-calendar"]').click();const agenda=await calendarDownload;assert.match(agenda.suggestedFilename(),/aniversarios\.ics/);const ics=await fs.readFile(await agenda.path(),'utf8');assert.match(ics,/SUMMARY:Aniversário: Pessoa de teste/);

  // Create a real local photo card from synthetic pixels; verify it is saved.
  await openTab(page,'board');const png=await testImage(page);const mural=page.locator('[data-board-form="card"]');await mural.locator('[name="title"]').fill('Imagem de teste');await mural.locator('[name="picture"]').setInputFiles({name:'sintetica.png',mimeType:'image/png',buffer:png});await mural.locator('button[type="submit"]').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.board.cards.length===1);
  const boardEditor=page.locator('[data-wall-layout-editor]').first();await boardEditor.waitFor();
  const boardSnapshot=(await getState(page)).life.board;
  await boardEditor.locator('[data-wall-layout-preset]').selectOption('side');
  assert.equal((await getState(page)).life.board.wallLayout.photos.w,57);
  await boardEditor.locator('[data-wall-layout-select="checklist"]').click();
  await boardEditor.locator('[data-wall-layout-field="w"]').fill('31');await boardEditor.locator('[data-wall-layout-form] button[type="submit"]').click();
  assert.equal((await getState(page)).life.board.wallLayout.checklist.w,31);
  await captureReview(page,'14-editor-mural-previa');
  await page.locator('.life-heading [data-route="desk"]').click();await page.locator('[data-camera="board"]').click();
  assert.equal(await page.locator('.scene-world [data-wall-widget="photos"]').evaluate(e=>e.style.getPropertyValue('--widget-w')),'57%');
  assert.equal(await page.locator('.scene-world [data-wall-widget="checklist"]').evaluate(e=>e.style.getPropertyValue('--widget-w')),'31%');
  await assertMuralFits(page);await captureReview(page,'14b-mural-na-parede');
  await page.locator('.scene-world .lb-wall-check').click();await openTab(page,'board');
  await page.locator('[data-wall-layout-reset]').first().click();
  assert.deepEqual((await getState(page)).life.board.wallLayout,boardSnapshot.wallLayout);
  assert.deepEqual((await getState(page)).life.board.cards,boardSnapshot.cards);

  assert.ok((await getState(page)).life.board.cards[0].src.startsWith('data:image/'));
  // Same synthetic photo becomes a reusable graphic. No personal files are touched.
  await openTab(page,'assets');await page.locator('[data-asset-action="new"]').click();
  await page.locator('[data-asset-file]').setInputFiles({name:'elemento.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(()=>{const b=document.querySelector('[data-asset-save]');return b&&!b.disabled;});
  await page.locator('[name="assetName"]').fill('Elemento sintético');await page.locator('[data-asset-save]').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.assets.items.length===1);
  // Draw with the real Canvas and save the transparent image in the same asset collection.
  await openTab(page,'drawing');const drawing=page.locator('[data-drawing-canvas]');await drawing.scrollIntoViewIfNeeded();let drawBox=await drawing.boundingBox();
  await page.mouse.move(drawBox.x+drawBox.width*.3,drawBox.y+drawBox.height*.3);await page.mouse.down();await page.mouse.move(drawBox.x+drawBox.width*.65,drawBox.y+drawBox.height*.43,{steps:10});await page.mouse.up();
  await page.locator('[data-drawing-action="undo"]').click();await page.locator('[data-drawing-action="redo"]').click();
  await page.locator('[data-drawing-name]').fill('Desenho sintético');await page.locator('[data-drawing-action="save"]').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.assets.items.length===2);
  assert.equal((await getState(page)).life.assets.items.find(a=>a.name==='Desenho sintético').kind,'sticker');
  // Copy a personal drawing, then import a transparent wide image: verify true
  // silhouette bounds, actual frame ratio, sixfold scaling and attachment.
  await page.locator('.side-nav [data-route="desk"]').click();
  if(!await page.locator('[data-camera="desk"]').isVisible())await page.locator('[data-action="room-camera-toggle"]').click();
  await page.locator('[data-camera="desk"]').click();await page.locator('[data-action="toggle-decorate"]').click();await page.locator('[data-action="add-room-object"]').click();
  await page.locator('[data-room-asset-picker] details').nth(1).locator('summary').click();await page.locator('[data-room-asset-action="choose"]').filter({hasText:'Desenho sintético'}).click();
  assert.ok((await getState(page)).scene.customObjects.some(o=>o.image?.src.startsWith('data:image/')));assert.equal((await getState(page)).life.assets.items.length,2);
  const alphaPng=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=200;const x=c.getContext('2d');x.fillStyle='#9f657f';x.fillRect(100,60,200,50);x.clearRect(107,65,14,12);return c.toDataURL('image/png').split(',')[1];}),'base64');
  await page.locator('[data-action="add-room-object"]').click();await page.locator('[data-room-asset-picker] details').nth(1).locator('summary').click();
  await page.locator('[data-room-import-name]').fill('Adesivo largo sintético');
  await page.locator('[data-room-import-file]').setInputFiles({name:'largo.png',mimeType:'image/png',buffer:alphaPng});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).scene.customObjects.some(o=>o.label==='Adesivo largo sintético'));
  const sc=()=>getState(page).then(s=>s.scene),personal=() => sc().then(s=>s.customObjects.find(o=>o.label==='Adesivo largo sintético'));
  const stickerImported=await personal();assert.equal(stickerImported.image.ratio,4);assert.equal(stickerImported.image.kind,'sticker');assert.equal(stickerImported.image.frame,'sticker');
  const personalNode=page.locator('[data-scene-object="'+stickerImported.id+'"]');
  await page.waitForFunction(id=>{const img=document.querySelector('[data-scene-object="'+id+'"] img');return img?.complete&&img.naturalWidth===200&&img.naturalHeight===50;},stickerImported.id);
  const geometry=await personalNode.evaluate(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,frame:n.querySelector('.room-frame-sticker')?.getBoundingClientRect().width}));
  assert.ok(Math.abs(geometry.w/geometry.h-4)<.08,'selection frame follows the intrinsic aspect ratio');assert.ok(Math.abs(geometry.frame-geometry.w)<1);
  const controls=page.locator('[data-room-object-controls]');
  await controls.locator('summary').click();await controls.locator('[data-room-object-field="scale"]').fill('4.5');await controls.locator('[data-room-asset-action="apply"]').click();
  assert.equal((await personal()).scale,4.5);const scaled=await personalNode.boundingBox();assert.ok(scaled.width>geometry.w*4,'graphic can be enlarged substantially');
  await controls.locator('summary').click();await controls.locator('[data-room-object-field="scale"]').fill('1');await controls.locator('[data-room-object-field="surface"]').selectOption('shelf');await controls.locator('[data-room-asset-action="apply"]').click();
  const bound=await personal();assert.equal(bound.anchor.surface,'shelf');const shelfBefore=(await sc()).objects.shelf.x;
  await page.locator('[data-scene-object="shelf"]').press('ArrowRight');const after=await personal();
  assert.equal((await sc()).objects.shelf.x,shelfBefore+1);assert.ok(Math.abs(after.x-bound.x-1)<.001,'attached sticker follows shelf movement');
  await page.locator('[data-scene-object="shelf"]').press('ArrowLeft');
  assert.equal((await getState(page)).life.assets.items.length,2,'room copies remain independent of source library');

  // Direct picture-frame shortcut: choose a local photo, customize an original
  // frame, then replace only the frame with a user-uploaded transparent overlay.
  await page.locator('[data-action="add-room-frame"]').click();
  const builder=page.locator('[data-room-frame-builder]');await builder.waitFor();
  assert.equal(await page.locator('[data-room-picker-section="frame"]').getAttribute('open'),'');
  await builder.locator('[data-room-frame-name]').fill('Quadro autoral sintético');
  await builder.locator('[data-room-picture-file="photo"]').setInputFiles({name:'foto-do-quadro.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(()=>!document.querySelector('[data-room-asset-action="create-frame"]')?.disabled);
  await builder.locator('[data-room-picture-field="finish"]').selectOption('metal');
  await builder.locator('[data-room-picture-field="color"]').fill('#bc8aab');
  await builder.locator('[data-room-picture-field="thickness"]').press('End');
  await builder.locator('[data-room-picture-field="radius"]').press('End');
  assert.equal(await builder.locator('.room-frame-custom').getAttribute('data-picture-finish'),'metal');
  await builder.locator('[data-room-asset-action="create-frame"]').click();
  const ownFrame=()=>sc().then(s=>s.customObjects.find(o=>o.label==='Quadro autoral sintético'));
  const initialFrame=await ownFrame();assert.equal(initialFrame.image.frame,'custom');assert.deepEqual(initialFrame.image.frameDesign,{finish:'metal',color:'#bc8aab',thickness:24,radius:48});
  await page.locator('[data-room-asset-action="open-picture"]').click();
  await controls.locator('[data-room-picture-field="frame"]').selectOption('art');
  assert.equal(await controls.locator('[data-room-asset-action="apply"]').isEnabled(),false);
  await controls.locator('[data-room-picture-file="art"]').setInputFiles({name:'moldura-do-quadro.png',mimeType:'image/png',buffer:framePng});
  await page.waitForFunction(()=>document.querySelector('[data-room-object-controls] [data-room-picture-preview] [data-room-frame-overlay]')&&!document.querySelector('[data-room-object-controls] [data-room-asset-action="apply"]')?.disabled);
  assert.match(await controls.locator('[data-room-picture-status]').innerText(),/abertura detectada/);
  await controls.locator('[data-room-picture-field="fit"]').selectOption('contain');
  await controls.locator('[data-room-asset-action="apply"]').click();
  const savedFrame=await ownFrame();assert.equal(savedFrame.image.frame,'art');assert.equal(savedFrame.image.src,initialFrame.image.src);assert.equal(savedFrame.image.frameArtwork.fit,'contain');
  assert.ok(savedFrame.image.frameArtwork.aperture.left>5&&savedFrame.image.frameArtwork.aperture.right>5);
  const frameNode=page.locator('[data-scene-object="'+savedFrame.id+'"]');
  assert.equal(await frameNode.locator('[data-room-frame-overlay]').count(),1);
  assert.ok(await frameNode.evaluate(n=>{const r=n.getBoundingClientRect();return Math.abs(r.width/r.height-400/280)<.07;}),'custom overlay uses its own aspect ratio');
  await page.locator('[data-room-quick-controls] [data-room-surface="desk"]').click();
  assert.equal((await ownFrame()).anchor.surface,'desk');
  assert.equal((await getState(page)).life.assets.items.length,2,'frame creation does not consume or overwrite source assets');

  // Desktop drag/drop is a local synthetic file and uses the exact world coordinate.
  const beforeDropCamera=(await sc()).camera;
  const droppedPos=await page.evaluate(base64=>{
    const world=document.querySelector('[data-scene-world]'),stage=document.querySelector('#scene-stage'),r=world.getBoundingClientRect(),v=stage.getBoundingClientRect();
    const x=v.left+v.width*.4,y=v.top+v.height*.6,bytes=Uint8Array.from(atob(base64),a=>a.charCodeAt(0)),transfer=new DataTransfer();
    transfer.items.add(new File([bytes],'arquivo-solto.png',{type:'image/png'}));
    world.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer,clientX:x,clientY:y}));
    return {x:(x-r.left)/r.width*100,y:(y-r.top)/r.height*100};
  },alphaPng.toString('base64'));
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).scene.customObjects.some(o=>o.label==='arquivo-solto'));
  const dropped=(await sc()).customObjects.find(o=>o.label==='arquivo-solto');
  assert.ok(Math.abs(dropped.x-droppedPos.x)<.1&&Math.abs(dropped.y-droppedPos.y)<.1);assert.equal(dropped.image.kind,'sticker');assert.deepEqual((await sc()).camera,beforeDropCamera);
  await page.locator('[data-action="toggle-decorate"]').click();


  // Finances: recurring bill and manual settlement; user has no real payment data.
  await openTab(page,'finance');await page.locator('[data-finance-action="new-bill"]').first().click();const bill=page.locator('[data-finance-form="bill"]');
  await bill.locator('[name="name"]').fill('Conta sintética');await bill.locator('[name="amount"]').fill('123,45');await bill.locator('button[type="submit"]').click();
  await page.locator('.fin-bill-row').filter({hasText:'Conta sintética'}).waitFor();
  assert.match(await page.locator('.fin-summary-open').innerText(),/123,45/);
  await captureReview(page,'04-financas-desktop');
  await page.locator('[data-finance-action="pay"]').first().click();assert.match(await page.locator('.fin-summary-open').innerText(),/0,00/);
  // Weather integration exercises actual form/network/render/cache against fixture.
  await openTab(page,'weather');await page.locator('[data-weather-action="landscape"][data-value="magic"]').click();assert.equal((await getState(page)).life.weather.landscape,'magic');
  await page.locator('#weather-place').fill('Cidade teste');await page.locator('#weather-search button[type="submit"]').click();await page.locator('[data-weather-action="choose"]').first().click();
  await page.waitForFunction(()=>!!JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.cache);assert.match(await page.locator('.weather-sun-grid').innerText(),/06:10/);
  // Explicit test-only geolocation permission with synthetic coordinates. No real GPS.
  await context.grantPermissions(['geolocation'],{origin});await context.setGeolocation({latitude:12.34567,longitude:45.67891});await page.locator('[data-weather-action="locate"]').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.location?.source==='approximate');
  const geo=(await getState(page)).life.weather;assert.equal(geo.location.latitude,12.3);assert.equal(geo.location.longitude,45.7);assert.equal(geo.autoRefresh,true);
  // New outdoor scenes, responsive motion preferences and private uploaded photos.
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.cache?.locationKey==='12.3,45.7');
  for(const landscape of ['forest','winter','garden']){
    await page.locator('[data-weather-action="landscape"][data-value="'+landscape+'"]').click();
    assert.equal((await getState(page)).life.weather.landscape,landscape);
    const source=await page.locator('.weather-hero .weather-pictorial-day').getAttribute('href');
    assert.match(source,new RegExp('room-view-'+landscape+'\\.webp'));
    assert.ok(await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return i.naturalWidth>=800&&i.naturalHeight>=500},source));
  }
  await page.locator('[data-weather-action="landscape"][data-value="winter"]').click();
  const outdoor=page.locator('.weather-hero .outdoor-flurries');
  await outdoor.waitFor();await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await outdoor.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.match(await outdoor.evaluate(el=>getComputedStyle(el).animationName),/outdoor-snow-drift/);
  await page.locator('[data-weather-action="landscape"][data-value="garden"]').click();await captureReview(page,'weather-window-garden');
  const windowPhoto=async dark=>Buffer.from(await page.evaluate(dark=>{const c=document.createElement('canvas');c.width=960;c.height=540;const ctx=c.getContext('2d');ctx.fillStyle=dark?'#17294b':'#96c8ce';ctx.fillRect(0,0,960,540);ctx.fillStyle=dark?'#eaba75':'#f4ebca';ctx.beginPath();ctx.arc(700,130,45,0,Math.PI*2);ctx.fill();return c.toDataURL('image/png').split(',')[1]},dark),'base64');
  await page.locator('[data-weather-upload="day"]').setInputFiles({name:'vista-local.png',mimeType:'image/png',buffer:await windowPhoto(false)});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.landscape==='custom');
  await page.locator('[data-weather-upload="night"]').setInputFiles({name:'vista-noturna.png',mimeType:'image/png',buffer:await windowPhoto(true)});
  await page.waitForFunction(()=>!!JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).life.weather.customView?.night?.src);
  await page.locator('[data-weather-custom="fit"]').selectOption('contain');await page.locator('[data-weather-custom="align"]').selectOption('top');
  const customWeather=(await getState(page)).life.weather;
  assert.equal(customWeather.customView.day.ratio,960/540);assert.ok(customWeather.customView.night.src.startsWith('data:image/webp;'));
  assert.deepEqual(customWeather.location,geo.location);
  assert.equal(await page.locator('.weather-hero .weather-pictorial-day').getAttribute('preserveAspectRatio'),'xMidYMin meet');
  const clockBefore=await page.evaluate(()=>Date.now());await page.clock.setFixedTime(new Date(day+'T23:55:00-03:00'));
  // Re-enter the panel to repaint the local clock; a custom night image is independent of forecast.
  await openTab(page,'overview');await openTab(page,'weather');
  assert.equal(await page.locator('.weather-hero .weather-pictorial-night').getAttribute('href'),customWeather.customView.night.src);
  await page.locator('[data-weather-custom="ambient"]').uncheck();
  assert.equal(await page.locator('.weather-hero .weather-pictorial-night').count(),0);
  await page.locator('[data-weather-custom="ambient"]').check();
  await page.clock.setFixedTime(new Date(clockBefore));await openTab(page,'overview');await openTab(page,'weather');
  await page.locator('[data-weather-action="landscape"][data-value="forest"]').click();
  assert.deepEqual((await getState(page)).life.weather.customView,customWeather.customView);
  // Cycle is off until explicit activation; no desk visibility unless separately enabled.
  await openTab(page,'cycle');assert.match(await page.locator('.cycle-page').innerText(),/desativado/);await page.locator('[data-cycle-action="enable"]').click();
  assert.equal((await getState(page)).life.cycle.enabled,true);assert.equal((await getState(page)).life.cycle.showDesk,false);
  // Reading and shelf opt-in; intentional goal collection.
  await openTab(page,'reading');await page.locator('[data-personal-kind="reading"][data-personal-action="new"]').click();
  const read=page.locator('[data-personal-form="reading"]');await read.locator('[name="title"]').fill('Livro sintético');await read.locator('[name="onShelf"]').check();await read.locator('button[type="submit"]').click();assert.equal((await getState(page)).life.reading.books[0].onShelf,true);
  // Existing caderno editor, import an editable blank tracker from a synthetic photograph.
  await openMenu(page);await page.locator('.side-nav [data-route="notebooks"]').click();await page.locator('.library-book-card[data-id="book-habits"]').click();
  await page.locator('[data-action="import-photo-tracker"]').click();await page.locator('[data-photo-file]').setInputFiles({name:'grade.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(()=>!document.querySelector('[data-photo-submit]')?.disabled);
  await page.locator('[data-photo-field="title"]').fill('Tracker sintético');await page.locator('[data-photo-legend-field="label"]').first().fill('Dia registrado');await page.locator('[data-photo-field="accepted"]').check();
  await page.locator('[data-photo-submit]').click();await page.locator('.journal-grid').waitFor();
  const imported=(await getState(page)).notebooks.find(b=>b.id==='book-habits').pages.find(p=>p.title==='Tracker sintético');assert.ok(imported);assert.deepEqual(imported.trackerEntries,{});
  assert.equal(imported.journal.backdrop,null);
  const g=imported.journal.objects.find(o=>o.kind==='grid'),l=imported.journal.objects.find(o=>o.kind==='legend');
  assert.ok(g.x+g.w<=l.x||l.x+l.w<=g.x||g.y+g.h<=l.y||l.y+l.h<=g.y,'suggested legend stays outside the imported grid');
  await captureReview(page,'05-folha-desktop');
  await page.locator('[data-action="journal-zoom"]').click();
  assert.ok(await page.evaluate(()=>document.querySelector('.journal-paper.is-fitted').getBoundingClientRect().bottom<=innerHeight+3),'whole sheet fits desktop viewport');
  await captureReview(page,'05b-folha-inteira-desktop');await page.locator('[data-action="journal-zoom"]').click();
  await page.locator('[data-action="journal-toggle"]').click();await page.locator('.life-asset-picker[data-asset-picker="journal"] summary').click();await page.locator('[data-asset-picker-mode="journal"]').first().click();
  assert.ok((await getState(page)).notebooks.find(b=>b.id==='book-habits').pages.find(p=>p.id===imported.id).journal.objects.some(o=>o.kind==='image'));
  await page.locator('[data-action="journal-toggle"]').click();
  await page.locator('.book-turn-button[data-delta="-1"]').click();assert.match(await page.locator('.book-page-counter').innerText(),/Folha 2 de 3/);assert.ok(await page.locator('.page-turn-overlay').count()===1);await page.waitForTimeout(950);assert.equal(await page.locator('.page-turn-overlay').count(),0);
  // Capa with a new text layer can actually be saved, after live interaction.
  await page.locator('.page-heading [data-action="open-notebook"]').click();await page.locator('[data-action="edit-notebook"]').click();
  await page.locator('[name="bindingType"]').selectOption('spiral');await page.locator('[name="bindingRibbon"]').selectOption('double');assert.ok(await page.locator('#rose-cover-preview .book-binding-ring').count()===14);
  await captureReview(page,'06-atelie-capa-desktop');
  await page.locator('.life-asset-picker[data-asset-picker="cover"] summary').click();await page.locator('[data-asset-picker-mode="cover"]').first().click();
  await page.locator('[data-cover-command="add-text"]').click();await page.locator('[data-layer-field="text"]').fill('Capa sintética');await page.locator('[data-layer-field="text"]').press('Tab');
  await page.locator('#notebook-form button[type="submit"]').click();
  await page.waitForFunction(()=>!document.getElementById('notebook-form'));
  const customized=(await getState(page)).notebooks.find(b=>b.id==='book-habits');
  assert.ok(customized.coverDesign.layers.some(l=>l.text==='Capa sintética'));assert.ok(customized.coverDesign.layers.some(l=>l.kind==='image'));assert.equal(customized.coverDesign.binding.type,'spiral');
  await page.locator('[data-action="archive-notebook"]').click();await page.locator('[data-action="library-archived"]').click();
  await page.locator('.library-book-card[data-id="book-habits"]').click();await page.locator('[data-action="archive-notebook"]').click();assert.equal((await getState(page)).notebooks.find(b=>b.id==='book-habits').archived,false);
  // Chosen room style is a freely editable starting point for a NEW notebook.
  await page.locator('.side-nav [data-route="desk"]').click();await page.locator('[data-action="toggle-decorate"]').click();await page.locator('[data-action="room-kit"][data-kit="magic"]').click();await page.locator('[data-action="toggle-decorate"]').click();
  await page.locator('.room-new-book').click();await page.locator('#notebook-form [name="title"]').fill('Caderno mágico sintético');assert.equal(await page.locator('#notebook-form [name="coverStyle"]').inputValue(),'velvet');await captureReview(page,'06-kit-notebook-magic');
  await page.locator('#notebook-form button[type="submit"]').click();
  const magic=(await getState(page)).notebooks.find(b=>b.title==='Caderno mágico sintético');assert.equal(magic.styleKit,'magic');assert.equal(magic.coverStyle,'velvet');assert.ok(magic.coverDesign.layers.length>=2);
  await openMenu(page);await page.locator('.side-nav [data-route="notebooks"]').click();await page.locator('.library-book-card[data-id="'+magic.id+'"]').click();await page.locator('[data-action="create-page"]').first().click();await page.locator('#page-form [name="title"]').fill('Página mágica');await page.locator('#page-form button[type="submit"]').click();
  const magicPage=(await getState(page)).notebooks.find(b=>b.id===magic.id).pages[0];assert.equal(magicPage.journal.background,'#f6f0fa');assert.deepEqual(magicPage.trackerEntries,{});

  // Actual Web Crypto export and authenticated restore; never a real user's password or backup.
  await page.locator('.topbar [data-action="export-backup"]').click();
  const password='senha-sintetica-teste-24';const backup=page.locator('#backup-encrypt-form');await backup.locator('[name="password"]').fill(password);await backup.locator('[name="confirmation"]').fill(password);
  const encryptedDownload=page.waitForEvent('download');await backup.locator('button[type="submit"]').click();const encrypted=await encryptedDownload;const contents=await fs.readFile(await encrypted.path(),'utf8');
  assert.equal(JSON.parse(contents).format,'tracker-studio-encrypted-backup');assert.ok(!contents.includes('Pessoa de teste'));
  await page.locator('#backup-file').setInputFiles({name:'backup-protegido.json',mimeType:'application/json',buffer:Buffer.from(contents)});
  const unlock=page.locator('#backup-decrypt-form');await unlock.locator('[name="password"]').fill('senha-incorreta-2026');await unlock.locator('button[type="submit"]').click();await page.waitForFunction(()=>document.querySelector('[data-backup-status]')?.textContent.includes('senha pode estar incorreta'));
  assert.equal((await getState(page)).life.board.reminders[0].done,true);
  await unlock.locator('[name="password"]').fill(password);await unlock.locator('button[type="submit"]').click();await page.waitForFunction(()=>!document.getElementById('backup-decrypt-form'));
  // Import a synthetic v0.4 backup into a new notebook, not in place of current records.
  const legacy={app:'tracker',version:1,trackers:[{id:'v04-test',title:'Legado sintético',year:Number(day.slice(0,4)),tags:[{id:'t1',label:'Dia',color:'#aabbcc',symbol:'♡'}],entries:{[day]:{tags:['t1'],value:'3',note:'nota de teste'}}}]};
  await page.locator('#backup-file').setInputFiles({name:'antigo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
  await page.locator('[data-action="confirm-legacy-import"]').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).notebooks.some(b=>b.pages.some(p=>p.title.includes('Legado sintético'))));
  const migrated=(await getState(page)).notebooks.flatMap(b=>b.pages).find(p=>p.title.includes('Legado sintético'));
  assert.match(migrated.trackerEntries[day].note,/nota de teste/);assert.equal(migrated.trackerEntries[day].value,3);assert.equal((await getState(page)).life.board.reminders[0].done,true);
  // Reload keeps records and private opt-in. Camera artifact resides in isolated storage.
  await page.reload();await page.locator('[data-scene-world]').waitFor();assert.equal((await getState(page)).life.board.reminders[0].done,true);assert.equal(await page.locator('.cycle-desk-card').count(),0);
  assert.deepEqual(errors,[]);
  // Build serves a local-only app shell. After first load, use the cached app while offline.
  await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,null,{timeout:15000});
  await context.setOffline(true);await page.reload();await page.locator('[data-scene-world]').waitFor();assert.equal((await getState(page)).life.board.reminders[0].done,true);await page.waitForFunction(()=>document.querySelector('.layered-room-shell [data-raster-ready="true"]'));await context.setOffline(false);
  // First-visit theme selection and later re-selection leave notebooks and personal records untouched.
  const themed=await browser.newPage({viewport:{width:1280,height:800},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
  activeReviewPage=themed;
  await themed.goto(origin);await themed.locator('label.theme-kit-card').filter({has:themed.locator('input[value="christmas"]')}).click();
  await themed.locator('[data-theme-onboarding-apply]').click();
  await themed.locator('[data-room-kit="christmas"]').waitFor();
  assert.equal((await getState(themed)).preferences.roomThemeConfigured,true);
  assert.equal((await getState(themed)).scene.kit,'christmas');
  await captureReview(themed,'09-kit-christmas-desktop');
  const savedBooks=(await getState(themed)).notebooks;
  await openMenu(themed);await themed.locator('[data-theme-onboarding-open]').click();
  await themed.locator('label.theme-kit-card').filter({has:themed.locator('input[value="magic"]')}).click();
  await themed.locator('[data-theme-onboarding-apply]').click();
  assert.equal((await getState(themed)).scene.kit,'magic');
  assert.deepEqual((await getState(themed)).notebooks,savedBooks);
  await openMenu(themed);await themed.locator('[data-theme-onboarding-open]').click();
  await themed.locator('label.theme-kit-card').filter({has:themed.locator('input[value="magic"]')}).click();
  await themed.locator('input[name="room-theme-layout"][value="reset"]').check();
  await themed.locator('[data-theme-onboarding-apply]').click();
  assert.ok((await getState(themed)).scene.customObjects.some(o=>o.art==='magic-lantern'));
  assert.equal((await getState(themed)).life.weather.landscape,'magic');
  assert.deepEqual((await getState(themed)).notebooks,savedBooks);
  await captureReview(themed,'10-kit-magic-desktop');
  await openMenu(themed);await themed.locator('[data-theme-onboarding-open]').click();
  await themed.locator('label.theme-kit-card').filter({has:themed.locator('input[value="rose"]')}).click();
  await themed.locator('input[name="room-theme-layout"][value="reset"]').check();
  await themed.locator('[data-theme-onboarding-apply]').click();
  assert.ok((await getState(themed)).scene.customObjects.some(o=>o.art==='garden-pothos-trailing'));
  assert.equal((await getState(themed)).life.weather.landscape,'garden');
  assert.deepEqual((await getState(themed)).notebooks,savedBooks);
  await captureReview(themed,'11-kit-rose-renovado');
  await themed.reload();assert.equal(await themed.locator('[data-theme-onboarding]').count(),0);
  await themed.close();
  // Realistic 1366×633 laptop browser area, independent from any personal profile.
  const laptop=await browser.newPage({viewport:{width:1366,height:633},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
  activeReviewPage=laptop;
  if(visualReview)await laptop.clock.setFixedTime(new Date('2026-12-26T15:00:00Z'));
  await laptop.goto(origin);
  const laptopWelcome=laptop.locator('.theme-onboarding-panel');await assertPanelBounds(laptopWelcome,'first-user choice');
  assert.ok(await laptopWelcome.locator('[data-theme-onboarding-apply]').evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.bottom<=innerHeight&&el.contains(hit);}), 'first-use CTA visible without scrolling');
  const cleanThumbnails=await laptopWelcome.locator('.theme-preview-window-stack').evaluateAll(nodes=>nodes.every(n=>{const r=n.getBoundingClientRect(),p=n.querySelector('.theme-preview-view').getBoundingClientRect();return p.left>=r.left&&p.right<=r.right&&p.top>=r.top&&p.bottom<=r.bottom;}));assert.ok(cleanThumbnails);
  await captureReview(laptop,'00b-boas-vindas-notebook');
  await laptop.locator('label.theme-kit-card').filter({has:laptop.locator('input[value="rose"]')}).click();await laptop.locator('[data-theme-onboarding-apply]').click();
  await laptop.locator('[data-scene-world]').waitFor();assert.equal((await getState(laptop)).scene.camera.overview,true);
  await laptop.locator('[data-camera="desk"]').click();
  const laptopGeometry=await laptop.evaluate(()=>{const stage=document.querySelector('.scene-stage'),world=document.querySelector('[data-scene-world]');return {factor:world.offsetWidth/stage.clientWidth,height:stage.clientHeight};});
  assert.ok(laptopGeometry.factor>=1.11&&laptopGeometry.factor<=1.16);assert.ok(laptopGeometry.height>=626);
  const laptopBefore=(await getState(laptop)).scene;
  await captureReview(laptop,'12-laptop-mesa');
  await laptop.locator('[data-camera="overview"]').click();assert.equal((await getState(laptop)).scene.camera.overview,true);
  await laptop.waitForFunction(()=>{const stage=document.querySelector('.scene-stage').getBoundingClientRect(),world=document.querySelector('[data-scene-world]').getBoundingClientRect();return Math.abs(stage.width-world.width)<2;});
  const fixturesFit=await laptop.evaluate(()=>{const stage=document.querySelector('.scene-stage').getBoundingClientRect();return ['shelf','window'].every(id=>{const b=document.querySelector('[data-scene-object="'+id+'"]').getBoundingClientRect();return b.left>=stage.left-2&&b.right<=stage.right+2;});});
  assert.ok(fixturesFit,'panoramic view shows the shelf and the window');
  await captureReview(laptop,'12b-laptop-vista-geral');
  // Drag the scenery, not a control button, to change viewing angle.
  const blank=await laptop.evaluate(()=>{const stage=document.querySelector('.scene-stage').getBoundingClientRect();for(const y of [.48,.52,.55,.3])for(const x of [.40,.50,.60,.32]){const px=stage.left+stage.width*x,py=stage.top+stage.height*y,n=document.elementFromPoint(px,py);if(n?.closest('[data-scene-world]')&&!n.closest('[data-scene-object],button,input,[data-action]'))return {x:px,y:py};}return null;});
  assert.ok(blank,'a clear area of scenery can be grabbed');
  await laptop.mouse.move(blank.x,blank.y);await laptop.mouse.down();await laptop.mouse.move(blank.x+90,blank.y+12,{steps:10});await laptop.mouse.up();
  assert.ok(Math.abs((await getState(laptop)).scene.camera.tilt)>=2,'direct drag changes angle');
  assert.deepEqual((await getState(laptop)).scene.objects,laptopBefore.objects);
  await laptop.locator('[data-camera="overview"]').click();
  await laptop.locator('[data-action="room-camera-toggle"]').click();
  const grip=await laptop.locator('[data-camera-orbit-grip]').boundingBox();
  await laptop.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await laptop.mouse.down();await laptop.mouse.move(grip.x+grip.width/2+70,grip.y+grip.height/2,{steps:8});await laptop.mouse.up();
  assert.ok((await getState(laptop)).scene.camera.tilt>=4,'angle grip directly adjusts tilt');
  await laptop.locator('[data-action="room-camera-toggle"]').click();await laptop.locator('[data-camera="overview"]').click();

  await laptop.locator('[data-camera="desk"]').click();await laptop.locator('[data-action="room-camera-toggle"]').click();
  await laptop.locator('[data-camera="tilt-right"]').click();assert.equal((await getState(laptop)).scene.camera.tilt,2);
  await captureReview(laptop,'12c-laptop-inclinacao');
  await openMenu(laptop);await laptop.locator('.sidebar-bottom [data-action="room-focus-toggle"]').click();
  assert.ok(await laptop.locator('.scene-stage.room-focus-mode').count());assert.equal(await laptop.locator('.room-floating-header').isVisible(),false);
  await captureReview(laptop,'12d-modo-aconchego');
  await laptop.locator('.room-focus-exit').click();assert.equal(await laptop.locator('.scene-stage.room-focus-mode').count(),0);
  assert.deepEqual((await getState(laptop)).scene.objects,laptopBefore.objects);assert.deepEqual((await getState(laptop)).scene.customObjects,laptopBefore.customObjects);
  await laptop.locator('[data-camera="overview"]').click();
  await laptop.locator('[data-action="toggle-decorate"]').click();
  await laptop.locator('[data-action="add-room-object"]').click();
  const catalogPanel=laptop.locator('.modal-card[data-fp-layout="managed"]').last();await assertPanelBounds(catalogPanel,'laptop catalog');
  await catalogPanel.locator('[data-fp-action="expand"]').click();await laptop.waitForFunction(()=>document.querySelector('.modal-card[data-fp-expanded="true"]'));
  await assertPanelBounds(catalogPanel,'expanded catalog');
  const firstDecor=catalogPanel.locator('[data-decor-item]').first();
  const unclipped=await firstDecor.evaluate(el=>{const r=el.getBoundingClientRect(),panel=el.closest('.modal-card').getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height*.88);return r.bottom<=panel.bottom-2&&el.contains(hit);});
  assert.ok(unclipped,'expanded catalog shows a complete selectable card without footer overlap');await captureReview(laptop,'15-catalogo-tela-cheia');
  await catalogPanel.locator('[data-fp-action="expand"]').click();await assertPanelBounds(catalogPanel,'restored catalog');
  const moveHandle=await catalogPanel.locator('[data-fp-action="move"]').boundingBox(),moveBefore=await catalogPanel.boundingBox();
  await laptop.mouse.move(moveHandle.x+moveHandle.width/2,moveHandle.y+moveHandle.height/2);await laptop.mouse.down();await laptop.mouse.move(moveHandle.x+moveHandle.width/2-80,moveHandle.y+moveHandle.height/2+22,{steps:8});await laptop.mouse.up();
  const movedPanel=await catalogPanel.boundingBox();assert.ok(Math.abs(movedPanel.x-moveBefore.x)>5||Math.abs(movedPanel.y-moveBefore.y)>5,'catalog can be moved');
  await assertPanelBounds(catalogPanel,'moved catalog');
  const resizeHandle=await catalogPanel.locator('[data-fp-action="resize"]').boundingBox();
  await laptop.mouse.move(resizeHandle.x+resizeHandle.width/2,resizeHandle.y+resizeHandle.height/2);await laptop.mouse.down();await laptop.mouse.move(resizeHandle.x+resizeHandle.width/2-80,resizeHandle.y+resizeHandle.height/2-40,{steps:8});await laptop.mouse.up();
  await assertPanelBounds(catalogPanel,'resized catalog');assert.ok(await catalogPanel.evaluate(el=>el.scrollWidth<=el.clientWidth+3),'narrow catalog does not overflow horizontally');assert.ok(await catalogPanel.locator('.room-asset-picker').evaluate(el=>el.scrollWidth<=el.clientWidth+2));const resizedPanel=await catalogPanel.boundingBox();assert.ok(Math.abs(resizedPanel.width-movedPanel.width)>5||Math.abs(resizedPanel.height-movedPanel.height)>5,'catalog can be resized');await captureReview(laptop,'15b-menu-movido');
  await catalogPanel.locator('[data-fp-action="reset"]').click();
  await laptop.locator('[data-decor-search]').fill('passadeira');
  await laptop.locator('[data-decor-item][data-art="atelier-linen-mat"]').click();
  const mat=(await getState(laptop)).scene.customObjects.find(o=>o.art==='atelier-linen-mat');
  assert.ok(mat&&mat.anchor.surface==='desk');await laptop.locator('[data-scene-object="'+mat.id+'"].polish-decor-base [data-raster-ready="true"]').waitFor();
  await laptop.locator('[data-action="object-deselect"]').click();
  await laptop.locator('[data-action="add-room-object"]').click();
  await laptop.locator('[data-decor-search]').fill('cortina');
  await laptop.locator('[data-decor-item][data-art="atelier-sheer-curtain"]').click();
  const curtain=(await getState(laptop)).scene.customObjects.find(o=>o.art==='atelier-sheer-curtain');
  assert.ok(curtain&&curtain.anchor.surface==='window');await laptop.locator('[data-scene-object="'+curtain.id+'"] [data-raster-ready="true"]').waitFor();
  await laptop.locator('[data-action="toggle-decorate"]').click();
  await laptop.locator('[data-camera="overview"]').click();
  await captureReview(laptop,'12e-laptop-tecidos');
  // Physical notebook transfers in normal mode: a drag to the cabinet and back.
  const originalBooks=(await getState(laptop)).notebooks;
  let deskBook=laptop.locator('.rose-scene-book[data-scene-object="diary"]');
  await deskBook.waitFor();
  const bookBounds=await deskBook.boundingBox(),shelfBox=await laptop.locator('.layered-fixture[data-scene-object="shelf"]').boundingBox();
  await laptop.mouse.move(bookBounds.x+bookBounds.width/2,bookBounds.y+bookBounds.height/2);await laptop.mouse.down();
  await laptop.mouse.move(shelfBox.x+shelfBox.width*.48,shelfBox.y+shelfBox.height*.24,{steps:16});
  await laptop.locator('.book-drop-preview[data-drop-mode="shelf"]').waitFor();await laptop.mouse.up();
  const placed=laptop.locator('.shelf-notebook-spine[data-scene-object="diary"]');await placed.waitFor();assert.equal((await getState(laptop)).scene.objects.diary.placement.mode,'shelf');
  await captureReview(laptop,'13-laptop-caderno-estante');
  const spine=await placed.boundingBox(),worldBox=await laptop.locator('[data-scene-world]').boundingBox();
  await laptop.mouse.move(spine.x+spine.width/2,spine.y+spine.height/2);await laptop.mouse.down();
  await laptop.mouse.move(worldBox.x+worldBox.width*.35,worldBox.y+worldBox.height*.80,{steps:16});
  await laptop.locator('.book-drop-preview[data-drop-mode="desk"]').waitFor();await laptop.mouse.up();
  await deskBook.waitFor();assert.equal((await getState(laptop)).scene.objects.diary.placement?.mode||'desk','desk');assert.deepEqual((await getState(laptop)).notebooks,originalBooks);


  // Catalog frames receive actual local photos, then the selection handles rotate and resize.
  await laptop.waitForTimeout(750);
  await laptop.locator('[data-action="toggle-decorate"]').click();
  await laptop.locator('[data-action="add-room-object"]').click();await laptop.locator('[data-decor-search]').fill('porta-retrato');
  const stockFrameItem=laptop.locator('[data-decor-item][data-art="photo-frame"]');
  if(!await stockFrameItem.isVisible())await laptop.locator('[data-decor-search]').fill('');
  await stockFrameItem.click();
  const stockFrame=()=>getState(laptop).then(s=>s.scene.customObjects.findLast(o=>o.art==='photo-frame'));
  const addedFrame=await stockFrame();assert.ok(addedFrame);
  await laptop.locator('.room-edit-drawer [data-action="open-object-editor"]').click();
  const objectStudio=laptop.locator('[data-object-studio-editor]');await assertPanelBounds(objectStudio,'isolated object studio');
  await objectStudio.locator('[data-room-picture-file="photo"]').setInputFiles({name:'foto-sintetica-para-moldura.png',mimeType:'image/png',buffer:await testImage(laptop)});
  await objectStudio.locator('[data-room-picture-preview] .room-catalog-picture-opening img').waitFor();
  await objectStudio.locator('[data-room-asset-action="apply"]').click();
  const framed=await stockFrame();assert.equal(framed.image.frame,'catalog');assert.equal(framed.image.catalogFrameArt,'photo-frame');
  await captureReview(laptop,'19-editor-isolado-moldura');
  await objectStudio.locator('button[data-action="close-modal"]').first().click();
  const frameScene=laptop.locator('[data-scene-object="'+addedFrame.id+'"]');await frameScene.locator('.room-catalog-picture-opening img').waitFor();
  const rotateGrip=laptop.locator('[data-scene-transform-handle="rotate"]');await rotateGrip.waitFor();
  if(await laptop.locator('.room-edit-drawer').isVisible())await laptop.locator('.room-editor-toggle').click();
  const frameBox=await frameScene.boundingBox(),rHandle=await rotateGrip.boundingBox(),cx=frameBox.x+frameBox.width/2,cy=frameBox.y+frameBox.height/2,rx=rHandle.x+rHandle.width/2,ry=rHandle.y+rHandle.height/2,theta=Math.PI/4;
  const rotatedX=cx+(rx-cx)*Math.cos(theta)-(ry-cy)*Math.sin(theta),rotatedY=cy+(rx-cx)*Math.sin(theta)+(ry-cy)*Math.cos(theta);
  await laptop.mouse.move(rx,ry);await laptop.mouse.down();await laptop.mouse.move(rotatedX,rotatedY,{steps:12});await laptop.mouse.up();
  assert.ok(Math.abs((await stockFrame()).rotation-framed.rotation)>=20,'direct rotation handle changes angle');
  const beforeScale=(await stockFrame()).scale;const resizeGrip=laptop.locator('[data-scene-transform-handle="resize"]'),frameResizeHandle=await resizeGrip.boundingBox(),nowBox=await frameScene.boundingBox();
  const sx=frameResizeHandle.x+frameResizeHandle.width/2,sy=frameResizeHandle.y+frameResizeHandle.height/2,px=nowBox.x+nowBox.width/2,py=nowBox.y+nowBox.height/2;
  await laptop.mouse.move(sx,sy);await laptop.mouse.down();await laptop.mouse.move(px+(sx-px)*1.2,py+(sy-py)*1.2,{steps:8});await laptop.mouse.up();
  assert.ok((await stockFrame()).scale>beforeScale,'direct resize handle changes scale');
  await captureReview(laptop,'19b-transformacao-arrastando');
  await laptop.locator('[data-action="toggle-decorate"]').click();
  // Diary with an intentionally chosen number of leaves and separate written / reference dates.
  await laptop.waitForTimeout(750);
  await laptop.locator('.room-new-book').click();
  const newDiary=laptop.locator('#notebook-form');await newDiary.locator('[name="title"]').fill('Diário sintético de seis folhas');
  await newDiary.locator('[name="bookKind"]').selectOption('diary');await newDiary.locator('[name="initialCount"]').fill('6');await newDiary.locator('[name="initialReferenceDate"]').fill('2026-12-01');
  await newDiary.locator('button[type="submit"]').click();
  const diary=()=>getState(laptop).then(s=>s.notebooks.find(b=>b.title==='Diário sintético de seis folhas'));
  const initialDiary=await diary();assert.equal(initialDiary.pages.length,6);assert.equal(initialDiary.pages[5].referenceDate,'2026-12-06');
  await openMenu(laptop);await laptop.locator('.side-nav [data-route="notebooks"]').click();await laptop.locator('.library-book-card[data-id="'+initialDiary.id+'"]').click();
  await laptop.locator('.notebook-index').waitFor();
  await laptop.locator('.page-list-item[data-page-id="'+initialDiary.pages[0].id+'"]').click();
  await laptop.locator('details.page-meta-card > summary').click();
  const meta=laptop.locator('#page-metadata-form');await meta.locator('[name="pageTitle"]').fill('Primeira memória');await meta.locator('[name="pageTopic"]').fill('Viagem de teste');
  await meta.locator('[name="writtenDate"]').fill('2026-12-10');await meta.locator('[name="referenceDate"]').fill('2026-12-03');await meta.locator('button[type="submit"]').click();
  await laptop.locator('#app [data-diary-text]').fill('Primeira anotação sintética.');await laptop.locator('.book-page-nav [data-action="turn-page"][data-delta="1"]').click();
  await laptop.waitForFunction(()=>document.querySelector('.book-page-counter')?.textContent.includes('Folha 2 de 6'));
  await laptop.locator('#app [data-diary-text]').fill('Segunda anotação sintética.');
  await laptop.locator('#page-jump-form [name="number"]').fill('1');await laptop.locator('#page-jump-form button[type="submit"]').click();
  assert.equal(await laptop.locator('#app [data-diary-text]').inputValue(),'Primeira anotação sintética.');
  const dated=await diary();assert.equal(dated.pages[0].writtenDate,'2026-12-10');assert.equal(dated.pages[0].referenceDate,'2026-12-03');assert.equal(dated.pages[1].entries.body,'Segunda anotação sintética.');
  await captureReview(laptop,'17-diario-datas');
  await laptop.locator('.back-link[data-action="open-notebook"]').click();
  await laptop.locator('[data-page-search]').fill('viagem');assert.equal(await laptop.locator('.page-list-item').count(),1);assert.match(await laptop.locator('.page-list-item').innerText(),/Primeira memória/);
  await captureReview(laptop,'17b-sumario-diario');
  await laptop.locator('[data-page-search]').fill('');
  await laptop.locator('[data-action="create-page"]').first().click();
  const batch=laptop.locator('#page-form');await batch.locator('[name="title"]').fill('Folhas extras');await batch.locator('[name="pageCount"]').fill('3');await batch.locator('button[type="submit"]').click();
  assert.equal((await diary()).pages.length,9);
  // Personal photo album, including a preserved photo when changing template.
  await openMenu(laptop);await laptop.locator('.side-nav [data-route="notebooks"]').click();
  await laptop.locator('.page-heading [data-action="create-notebook"]').click();const newAlbum=laptop.locator('#notebook-form');
  await newAlbum.locator('[name="title"]').fill('Álbum sintético');await newAlbum.locator('[name="bookKind"]').selectOption('album');await newAlbum.locator('[name="initialCount"]').fill('4');await newAlbum.locator('button[type="submit"]').click();
  const album=()=>getState(laptop).then(s=>s.notebooks.find(b=>b.title==='Álbum sintético'));
  const assetsBeforeAlbum=(await getState(laptop)).life.assets.items.length;
  const aBook=await album();assert.equal(aBook.pages.length,4);
  await laptop.locator('.library-book-card[data-id="'+aBook.id+'"]').click();await laptop.locator('.page-list-item[data-page-id="'+aBook.pages[0].id+'"]').click();
  await laptop.locator('[data-action="journal-toggle"]').click();await laptop.locator('[data-journal-field="layer"]').selectOption('album-slot-1');
  await laptop.locator('#journal-image-file').setInputFiles({name:'album-sintetico.png',mimeType:'image/png',buffer:await testImage(laptop)});
  await laptop.waitForFunction(id=>JSON.parse(localStorage.getItem('tracker-studio:living-desk:v2')).notebooks.find(b=>b.id===id).pages[0].journal.objects.some(o=>o.kind==='photo-frame'&&o.assetId),aBook.id);
  await laptop.locator('[data-journal-field="caption"]').fill('Recordação sintética');await laptop.locator('[data-journal-field="caption"]').press('Tab');
  await laptop.locator('[data-journal-field="albumTemplate"]').selectOption('collage');
  const savedAlbum=await album();assert.ok(savedAlbum.pages[0].journal.objects.some(o=>o.assetId&&o.caption==='Recordação sintética'));
  assert.equal((await getState(laptop)).life.assets.items.length,assetsBeforeAlbum+1);
  await captureReview(laptop,'18-album-personalizavel');
  await laptop.locator('[data-action="journal-toggle"]').click();await captureReview(laptop,'18b-album-folha');
  await laptop.reload();assert.equal((await album()).pages.length,4);assert.equal((await diary()).pages.length,9);
  await laptop.close();
  // Emulate a phone-sized viewport without writing any real user records.
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,timezoneId:'America/Sao_Paulo',locale:'pt-BR'});
  activeReviewPage=mobile;
  if(visualReview)await mobile.clock.setFixedTime(new Date('2026-12-26T01:30:00Z'));
  await mobile.goto(origin);await assertPanelBounds(mobile.locator('.theme-onboarding-panel'),'mobile first-user choice');
  assert.ok(await mobile.locator('[data-theme-onboarding-apply]').evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.bottom<=innerHeight&&el.contains(hit);}));
  await captureReview(mobile,'00c-boas-vindas-mobile');
  await mobile.locator('[data-theme-onboarding-dismiss]').last().click();await mobile.locator('[data-action="enable-layered"]').click();await mobile.locator('.scene-camera-controls').waitFor();
  await assertMuralFits(mobile);await mobile.waitForFunction(()=>document.querySelector('.layered-room-shell [data-raster-ready="true"]'));await captureReview(mobile,'07-mesa-viva-mobile');
  await mobile.locator('[data-action="room-camera-toggle"]').click();
  const pan=mobile.locator('[data-camera="right"]');const panBox=await pan.boundingBox();assert.ok(panBox.width>=44&&panBox.height>=44,'mobile pan touch target');await pan.tap();assert.ok((await getState(mobile)).scene.camera.x>50);
  // The overlapping pile opens a full-width, touch-friendly chooser on mobile.
  await mobile.locator('[data-camera="desk"]').tap();
  await mobile.locator('[data-action="toggle-decorate"]').tap();
  const mobileDrawer=mobile.locator('.room-edit-drawer');await assertPanelBounds(mobileDrawer,'mobile edit drawer');
  await mobileDrawer.locator('[data-action="add-room-object"]').tap();
  const mobileCatalog=mobile.locator('.modal-card[data-fp-layout="managed"]').last();
  await assertPanelBounds(mobileCatalog,'mobile catalog');
  await mobileCatalog.locator('[data-fp-action="expand"]').tap();await assertPanelBounds(mobileCatalog,'mobile expanded catalog');await captureReview(mobile,'15c-catalogo-mobile');
  await mobileCatalog.locator('[data-action="close-modal"]').first().tap();
  await mobile.locator('.room-edit-drawer [data-book-action="open-organizer"]').tap();
  const mobileBooks=mobile.locator('.book-placement-panel');
  await mobileBooks.locator('[data-book-position="diary"]').selectOption('pile-b');
  await mobileBooks.locator('[data-book-position="habits"]').selectOption('pile-b');
  await mobileBooks.locator('[data-book-action="close"]').tap();
  await mobile.locator('[data-action="toggle-decorate"]').tap();
  await mobile.locator('.notebook-pile[data-book-pile="b"]').tap();
  const touchBook=mobileBooks.locator('[data-book-action="open-notebook"][data-book-id="book-habits"]');
  const touchBound=await touchBook.boundingBox();assert.ok(touchBound.width>=44&&touchBound.height>=44);
  await captureReview(mobile,'07b-cadernos-pilha-mobile');await touchBook.tap();
  await mobile.locator('.notebook-open-button[data-book-id="book-habits"]').waitFor();
  await mobile.locator('.mobile-nav [data-route="desk"]').tap();
  await openMenu(mobile);await mobile.locator('.side-nav [data-life-tab="overview"]').click();await mobile.locator('.life-tabs [data-life-tab="finance"]').click();await mobile.locator('.life-finance').waitFor();
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+5),'mobile horizontal overflow');
  await captureReview(mobile,'08-financas-mobile');
  await mobile.setViewportSize({width:320,height:568});
  await mobile.locator('.mobile-nav [data-route="desk"]').tap();await mobile.locator('[data-camera="overview"]').tap();
  await mobile.locator('[data-action="toggle-decorate"]').tap();
  await assertPanelBounds(mobile.locator('.room-edit-drawer'),'small mobile drawer');
  await mobile.locator('.room-edit-drawer [data-action="add-room-object"]').tap();
  const smallCatalog=mobile.locator('.modal-card[data-fp-layout="managed"]').last();
  await assertPanelBounds(smallCatalog,'320x568 catalog');
  await smallCatalog.locator('[data-decor-search]').fill('lavanda');
  const result=smallCatalog.locator('[data-decor-item][data-art="flower-lavender"]');await result.scrollIntoViewIfNeeded();assert.ok(await result.isVisible());
  await captureReview(mobile,'15d-catalogo-celular-pequeno');

  await mobile.close();await context.close();
 }catch(error){if(activeReviewPage&&!activeReviewPage.isClosed()){try{await fs.mkdir(path.join(cwd,'test-results','visual-review'),{recursive:true});await activeReviewPage.screenshot({path:path.join(cwd,'test-results','visual-review','99-falha-de-integracao.png'),animations:'disabled'});console.log('UI diagnostic',await activeReviewPage.evaluate(()=>({route:document.querySelector('#app main')?.className,stage:document.querySelector('.scene-stage')?.className,drawer:document.querySelector('.room-edit-drawer')?.dataset?.roomSelected,modal:document.querySelector('.modal-card h2')?.textContent,selected:document.querySelector('.scene-object.is-selected')?.dataset?.sceneObject})));}catch{}}throw error;}finally{if(browser)await browser.close();child.kill();}
});
