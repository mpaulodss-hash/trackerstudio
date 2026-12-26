import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cameraFromAction,normalizeStoredSceneCamera,normalizeSceneCamera,cameraControlState} from '../src/scene/scene-camera.js';
import {renderScene} from '../src/scene/scene-view.js';
test('phone panorama preserves the optical width and can reach side fixtures',()=>{
 const shelf=cameraFromAction({},'shelf',true,3.8),window=cameraFromAction({},'window',true,3.8);
 assert.ok(shelf.x<25&&window.x>75);
 assert.ok(shelf.zoom<1.1&&window.zoom<1.1);
 assert.deepEqual(normalizeStoredSceneCamera(shelf),shelf);
 assert.notDeepEqual(normalizeSceneCamera(shelf,true,1.5),shelf);
 assert.equal(cameraControlState(shelf,'shelf',true,3.8).pressed,true);
});
test('immersive room places navigation, scene and edit controls in one stage',()=>{
 const state={scene:{theme:'rose-layered',kit:'rose',camera:{x:50,y:50,zoom:1},objects:{},customObjects:[],tone:'natural',wall:'warm',wood:'oak'},notebooks:[]};
 const html=renderScene(state,{decorate:false,roomMenu:false},()=>null,{homeExtras:()=>'<p>Resumo</p>'});
 assert.match(html,/room-immersive/);assert.match(html,/scene-stage[\s\S]*room-menu-toggle[\s\S]*data-scene-world/);
 assert.match(html,/data-action="room-camera-toggle"/);assert.match(html,/aria-expanded="false"/);assert.match(html,/room-extras" hidden/);
 const edit=renderScene(state,{decorate:true,roomEditor:true},()=>null);
 assert.match(edit,/room-edit-drawer/);assert.match(edit,/Adicionar objeto/);
 const collapsed=renderScene(state,{decorate:true,roomEditor:false},()=>null);
 assert.doesNotMatch(collapsed,/room-edit-drawer/);
 const css=readFileSync(new URL('../src/immersive-room.css',import.meta.url),'utf-8');
 assert.match(css,/height:100dvh/);assert.match(css,/width:max\(150%,170dvh\)/);
});
