import { icon, escapeHtml } from '../ui/icons.js';
import { HOTSPOT_META } from './scene-view.js';
import {hasFixtureStyles,renderFixtureControls,changeFixtureVariant} from './fixture-styles.js';
import {moveRoomObject,roomAnchorTarget,normalizeRoomPlacement} from './custom-room-assets.js';
import {shelfNotebookFollowers,normalizeNotebookPlacements} from './book-placement.js';
import {scenePointerSpace,inverseCameraDelta} from './scene-camera.js';

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

export function positionFromPointer(start, pointer, rect) {
  if (!rect?.width || !rect?.height) return { x: start.x, y: start.y };
  const d=inverseCameraDelta(pointer.x-start.startXPx,pointer.y-start.startYPx,rect.angle);
  return {
    x: clamp(start.x + (d.x / rect.width) * 100, 3, 97),
    y: clamp(start.y + (d.y / rect.height) * 100, 4, 96)
  };
}

export function attachScenePointerInteractions(app, { store, getState, getNotebook, view, showToast, render }) {
  let drag = null;

  function selectionToolbar() {
    const stage = document.querySelector('#scene-stage');
    if (!stage) return;
    let toolbar = stage.querySelector('#selection-toolbar');
    if (!toolbar) { toolbar = document.createElement('div'); toolbar.id = 'selection-toolbar'; toolbar.className = 'selection-toolbar'; stage.append(toolbar); }
    const state = getState(); const id = view.selectedObjectId;
    const selected = state.scene.objects[id] || state.scene.customObjects.find(item => item.id === id);
    const label = selected?.notebookId ? getNotebook(selected.notebookId)?.title : HOTSPOT_META[id]?.label || selected?.label || 'Objeto';
    toolbar.innerHTML = `<strong>${escapeHtml(label)}</strong><button data-action="object-smaller" aria-label="Diminuir objeto">−</button><button data-action="object-bigger" aria-label="Aumentar objeto">+</button><button data-action="object-rotate" aria-label="Girar objeto">${icon('rotate',14)}</button><button data-action="object-hide" aria-label="Ocultar objeto">${icon('close',14)}</button><button data-action="object-deselect" aria-label="Concluir seleção">${icon('check',14)}</button>${state.scene.theme==='rose-layered'?renderFixtureControls(id,selected):''}`;
  }

  const onDown = (event) => {
    if (!view.decorate || !event.target.closest('[data-scene-object]')) return;
    const element = event.target.closest('[data-scene-object]');
    const stage = document.querySelector('#scene-stage');
    if (!stage) return;
    event.preventDefault();
    const coordinateSpace=element.closest('[data-scene-world]')||stage;
    const rect=coordinateSpace===stage?stage.getBoundingClientRect():scenePointerSpace(coordinateSpace);
    const x = parseFloat(element.style.left) || 0;
    const y = parseFloat(element.style.top) || 0;
    const repeatFixture=view.selectedObjectId===element.dataset.sceneObject&&hasFixtureStyles(element.dataset.sceneObject)&&getState().scene.theme==='rose-layered';
    view.selectedObjectId = element.dataset.sceneObject;
    view.roomEditTab='selected';
    view.isDragging = true;
    const scene=getState().scene, fixture=scene.objects[element.dataset.sceneObject], followers=fixture?scene.customObjects.filter(o=>roomAnchorTarget(o)===fixture.id).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    const bookFollowers=fixture?.id==='shelf'?shelfNotebookFollowers(scene.objects).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    drag = { scene, fixture, followers, bookFollowers, id: element.dataset.sceneObject, element, startX: event.clientX, startY: event.clientY, startLeft: x, startTop: y, rect, pointerId: event.pointerId, moved: false, repeatFixture };
    element.setPointerCapture?.(event.pointerId);
    document.querySelectorAll('.scene-object.is-selected').forEach(item => item.classList.remove('is-selected'));
    element.classList.add('is-selected');
    selectionToolbar();
  };

  const onMove = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const position = positionFromPointer(
      { x: drag.startLeft, y: drag.startTop, startXPx: drag.startX, startYPx: drag.startY },
      { x: event.clientX, y: event.clientY },
      drag.rect
    );
    if (Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 4) drag.moved = true;
    if (!drag.moved) return;
    drag.element.style.left = `${position.x}%`;
    drag.element.style.top = `${position.y}%`;
    if(drag.fixture&&drag.followers.length){const scene={...drag.scene,objects:{...drag.scene.objects,[drag.id]:{...drag.fixture,...position}}};for(const {object,node} of drag.followers){if(!node)continue;const next=normalizeRoomPlacement(object,scene);node.style.left=next.x+'%';node.style.top=next.y+'%';}}
    if(drag.bookFollowers.length){const objects=normalizeNotebookPlacements({...drag.scene.objects,[drag.id]:{...drag.fixture,...position}});for(const {object,node} of drag.bookFollowers){const next=objects[object.id];if(node&&next){node.style.left=next.x+'%';node.style.top=next.y+'%';}}}
  };

  const onUp = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const active = drag;
    drag = null;
    view.isDragging = false;
    if (!active.moved) {
      if(active.repeatFixture){try{changeFixtureVariant(store,getState,active.id);render();}catch(error){showToast(error.message);}}
      else if(['custom','notebook','hotspot'].includes(active.element.dataset.objectKind))render();
      return;
    }
    const x = parseFloat(active.element.style.left);
    const y = parseFloat(active.element.style.top);
    const state = getState();
    try{if (state.scene.objects[active.id]) store.updateSceneObject(active.id, { x, y });
    else store.updateScene({ customObjects: state.scene.customObjects.map(item => item.id === active.id ? moveRoomObject(state.scene,item,{x,y}) : item) });
    showToast('Posição salva.');}catch(error){showToast(error.message||'Não foi possível salvar a posição.');}
    render();
  };

  const onCancel = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    view.isDragging = false;
    render();
  };

  const onKeyDown=(event)=>{
    if(!view.decorate||!['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    const element=event.target?.closest?.('[data-scene-object]');if(!element)return;
    const state=getState(),id=element.dataset.sceneObject,object=state.scene.objects[id]||state.scene.customObjects.find(o=>o.id===id);if(!object)return;
    event.preventDefault();view.selectedObjectId=id;view.roomEditTab='selected';
    if(event.key==='Enter'||event.key===' '){document.querySelectorAll('.scene-object.is-selected').forEach(n=>n.classList.remove('is-selected'));element.classList.add('is-selected');selectionToolbar();render();[...app.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===id)?.focus?.();return;}
    const step=event.shiftKey?5:1,isShelf=object.type==='notebook'&&object.placement?.mode==='shelf'&&state.scene.theme==='rose-layered',factor=state.scene.objects.shelf?.scale||1,stepX=isShelf?2.1*factor:step,stepY=isShelf?17*factor:step,x=clamp((isShelf?object.x:parseFloat(element.style.left)||object.x)+(event.key==='ArrowRight'?stepX:event.key==='ArrowLeft'?-stepX:0),3,97),y=clamp((isShelf?object.y:parseFloat(element.style.top)||object.y)+(event.key==='ArrowDown'?stepY:event.key==='ArrowUp'?-stepY:0),4,96);
    try{if(state.scene.objects[id])store.updateSceneObject(id,{x,y});else store.updateScene({customObjects:state.scene.customObjects.map(o=>o.id===id?moveRoomObject(state.scene,o,{x,y}):o)});}catch(error){showToast(error.message||'Não foi possível salvar a posição.');}
    render();
    // Reclaim the same focused object after render without using untrusted selector syntax.
    [...app.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===id)?.focus?.();
  };
  app.addEventListener('keydown',onKeyDown);
  app.addEventListener('pointerdown', onDown);
  app.addEventListener('pointermove', onMove);
  app.addEventListener('pointerup', onUp);
  app.addEventListener('pointercancel', onCancel);

  return () => {
    app.removeEventListener('keydown',onKeyDown);
    app.removeEventListener('pointerdown', onDown);
    app.removeEventListener('pointermove', onMove);
    app.removeEventListener('pointerup', onUp);
    app.removeEventListener('pointercancel', onCancel);
    drag = null;
  };
}

