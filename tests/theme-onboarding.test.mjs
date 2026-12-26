import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore,createDefaultState,STORAGE_KEY,LEGACY_STORAGE_KEY} from '../src/core/store.js';
import {ROOM_KITS} from '../src/scene/room-kits.js';
import {DEFAULT_LAYERED_DECOR} from '../src/scene/rose-layered-art.js';
import {ROOM_OBJECT_LIMIT} from '../src/scene/custom-room-assets.js';
import {shouldShowThemeOnboarding,themeSelectionPatch,themeDefaultObjects,renderThemeOnboarding} from '../src/scene/theme-onboarding.js';

function memory(){const m=new Map();return {getItem:key=>m.get(key)||null,setItem:(key,value)=>m.set(key,String(value))};}
const personal={id:'favorite-image',type:'custom',label:'Foto minha',emoji:'♡',image:{src:'data:image/png;base64,AA==',ratio:1.3,kind:'sticker',frame:'none'},x:60,y:75,scale:1.3,rotation:18,visible:true,anchor:{surface:'desk'}};
const decor=(id,label='Meu enfeite')=>({id,type:'custom',label,emoji:'✿',art:'mug',scope:'layered',x:40,y:70,scale:1,rotation:0,visible:true});

test('only a fresh state starts with the first-run welcome; dismissal survives restart and legacy data does not get interrupted',()=>{
 const m=memory();let store=createStore(m);assert.equal(shouldShowThemeOnboarding(store.getState()),true);
 store.updatePreferences({roomThemeConfigured:true});store=createStore(m);assert.equal(shouldShowThemeOnboarding(store.getState()),false);
 const old=createDefaultState();delete old.preferences.roomThemeConfigured;old.notebooks[0].title='Meu diário de antes';
 const restored=memory();restored.setItem(STORAGE_KEY,JSON.stringify(old));assert.equal(shouldShowThemeOnboarding(createStore(restored).getState()),false);
 const legacy=memory();legacy.setItem(LEGACY_STORAGE_KEY,JSON.stringify(old));const s=createStore(legacy);assert.equal(shouldShowThemeOnboarding(s.getState()),false);assert.equal(s.getState().notebooks[0].title,'Meu diário de antes');
});

test('changing only the atmosphere preserves fixture styles, positions, personal image copies, notebooks and records',()=>{
 const m=memory(),s=createStore(m);s.updateScene({theme:'rose-layered'});
 s.updateSceneObject('shelf',{x:20,y:40,variant:'cottage',color:'#112233'});
 const objects=s.getState().scene.customObjects;s.updateScene({customObjects:[...objects,personal]});
 s.setTrackerEntry('book-habits','page-habits-1','2026-12-26',{legendIds:['done'],note:'não apagar'});
 s.updateLife('board',{reminders:[{id:'t1',title:'Guardado'}]});
 const before=s.getState(),patch=themeSelectionPatch(before.scene,'magic');
 assert.deepEqual(patch,{theme:'rose-layered',kit:'magic'});
 s.applyRoomTheme(patch);const after=createStore(m).getState();
 assert.equal(after.scene.kit,'magic');assert.equal(shouldShowThemeOnboarding(after),false);
 assert.deepEqual(after.scene.objects,before.scene.objects);
 assert.deepEqual(after.scene.customObjects,before.scene.customObjects);
 assert.deepEqual(after.notebooks,before.notebooks);assert.deepEqual(after.life,before.life);
});

test('explicit style reset refreshes the curated decorations, furniture and camera without deleting personal records or assets',()=>{
 const m=memory(),s=createStore(m);s.updateScene({theme:'rose-layered'});
 const old=s.getState().scene.customObjects;
 const renamed={...old[0],label:'Minha lembrança'};
 s.updateScene({customObjects:[renamed,...old.slice(1),personal,decor('my-decor')],camera:{x:80,y:35,zoom:1.6}});
 s.updateSceneObject('shelf',{x:20,y:30,color:'#113355',variant:'arch'});
 s.updateSceneObject('diary',{x:70,y:70,rotation:33});
 s.setTrackerEntry('book-habits','page-habits-1','2026-12-26',{legendIds:['done'],note:'meu registro'});
 const before=s.getState(),patch=themeSelectionPatch(before.scene,'christmas',{resetLayout:true});
 assert.ok(patch);
 assert.equal(patch.objects.shelf.x,14);assert.equal(patch.objects.shelf.y,34);
 assert.deepEqual(patch.objects.diary,before.scene.objects.diary);
 assert.ok(patch.customObjects.some(o=>o.id===renamed.id&&o.label===renamed.label));
 assert.ok(patch.customObjects.some(o=>o.id==='my-decor'));
 assert.ok(patch.customObjects.some(o=>o.id===personal.id));
 assert.ok(patch.customObjects.some(o=>o.art?.startsWith('christmas-')));
 s.applyRoomTheme(patch);const after=createStore(m).getState();
 assert.equal(after.scene.kit,'christmas');assert.equal(shouldShowThemeOnboarding(after),false);
 assert.deepEqual(after.scene.camera,{x:50,y:50,zoom:1});
 assert.equal(after.scene.customObjects.find(o=>o.id===personal.id).image.src,personal.image.src);
 assert.deepEqual(after.notebooks,before.notebooks);assert.deepEqual(after.life,before.life);
 assert.notEqual(after.scene.objects.shelf.color,'#113355');
 assert.ok(themeDefaultObjects('magic').some(o=>o.art?.startsWith('magic-')));
});

test('full personal collection has priority over the new defaults; no existing prop is lost or duplicated',()=>{
 const scene={objects:{},customObjects:Array.from({length:ROOM_OBJECT_LIMIT},(_,i)=>decor('personal-'+i))};
 const patch=themeSelectionPatch(scene,'magic',{resetLayout:true});
 assert.equal(patch.customObjects.length,ROOM_OBJECT_LIMIT);
 assert.deepEqual(patch.customObjects,scene.customObjects);
 assert.equal(new Set(patch.customObjects.map(o=>o.id)).size,ROOM_OBJECT_LIMIT);
 assert.equal(themeSelectionPatch(scene,'__proto__',{resetLayout:true}),null);
});

test('atomic save failure leaves both preference and prior scene unchanged',()=>{
 const m=memory(),s=createStore(m);
 const before=s.getState();m.setItem=()=>{throw Error('quota')};
 assert.throws(()=>s.applyRoomTheme(themeSelectionPatch(before.scene,'clean',{resetLayout:true})),/Armazenamento/);
 assert.deepEqual(s.getState(),before);assert.equal(shouldShowThemeOnboarding(s.getState()),true);
});

test('welcome and repeat chooser present six independent visual presets and accessible, dismissible controls',()=>{
 const state=createDefaultState();
 const first=renderThemeOnboarding(state,{themeOnboarding:'first'});
 assert.match(first,/role="dialog" aria-modal="true"/);
 assert.match(first,/Escolher depois/);assert.match(first,/Entrar no meu espaço/);
 for(const id of ['rose','clean','medieval','magic','christmas','illustrated']){
  assert.ok(ROOM_KITS[id]);assert.match(first,new RegExp('name="room-theme-choice" value="'+id+'"'));
 }
 const change=renderThemeOnboarding(state,{themeOnboarding:'change',themeOnboardingKit:'magic'});
 assert.match(change,/value="magic" checked/);
 assert.match(change,/name="room-theme-layout" value="keep" checked/);
 assert.match(change,/name="room-theme-layout" value="reset"/);
 assert.equal(renderThemeOnboarding(state,{}),'');
});
