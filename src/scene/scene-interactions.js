import {hasFixtureStyles,changeFixtureVariant} from './fixture-styles.js';
import {moveRoomObject,roomAnchorTarget,normalizeRoomPlacement} from './custom-room-assets.js';
import {shelfNotebookFollowers,normalizeNotebookPlacements,notebookDropTarget,planNotebookDrop} from './book-placement.js';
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
  let drag = null, suppressClickUntil=0;
  const onClickCapture=event=>{if(suppressClickUntil&&Date.now()<suppressClickUntil&&event.target?.closest?.('#scene-stage')){event.preventDefault();event.stopImmediatePropagation();suppressClickUntil=0;}};
  function bookPreview(active,target){
    let marker=active.marker;
    if(!marker){
      marker=active.element.ownerDocument.createElement('div');
      marker.className='book-drop-preview';marker.setAttribute('role','status');marker.setAttribute('aria-live','polite');
      (active.element.closest('[data-scene-world]')||active.element.closest('#scene-stage')).append(marker);
      active.marker=marker;
    }
    marker.dataset.dropMode=target.mode;
    marker.style.left=(target.x??parseFloat(active.element.style.left))+'%';
    marker.style.top=(target.y??parseFloat(active.element.style.top))+'%';
    marker.textContent=target.mode==='shelf'?'Encaixar na estante':target.mode==='pile'?'Adicionar à pilha':target.mode==='desk'?'Deixar na mesa':target.mode==='full'?'Prateleira cheia':'Leve à mesa ou à estante';
    active.element.classList.add('is-book-dragging');
  }
  function clearBookPreview(active){active.marker?.remove();active.element.classList.remove('is-book-dragging');}


  function selectionToolbar() {
    document.querySelector('#selection-toolbar')?.remove();
  }

  const onDown = (event) => {
    if(drag||view.modal||view.panel||view.route!=='desk'||event.button>0||event.isPrimary===false)return;
    suppressClickUntil=0;
    const element = event.target?.closest?.('[data-scene-object]');
    if(!element)return;
    const directBook=!view.decorate&&element.dataset.objectKind==='notebook'&&getState().scene.theme==='rose-layered';
    if(!view.decorate&&!directBook)return;
    const stage = document.querySelector('#scene-stage');
    if (!stage) return;
    if(!directBook)event.preventDefault();
    const coordinateSpace=element.closest('[data-scene-world]')||stage;
    const rect=coordinateSpace===stage?stage.getBoundingClientRect():scenePointerSpace(coordinateSpace);
    const x = parseFloat(element.style.left) || 0;
    const y = parseFloat(element.style.top) || 0;
    const repeatFixture=view.roomEditor!==false&&view.selectedObjectId===element.dataset.sceneObject&&hasFixtureStyles(element.dataset.sceneObject)&&getState().scene.theme==='rose-layered';
    if(!directBook){
      view.selectedObjectId = element.dataset.sceneObject;
      view.roomEditTab='selected';
      view.isDragging = true;
    }
    const scene=getState().scene, fixture=scene.objects[element.dataset.sceneObject], followers=fixture?scene.customObjects.filter(o=>roomAnchorTarget(o)===fixture.id).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    const bookFollowers=fixture?.id==='shelf'?shelfNotebookFollowers(scene.objects).map(o=>({object:o,node:[...stage.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===o.id)})):[];
    drag = { scene, fixture, followers, bookFollowers, id: element.dataset.sceneObject, element, startX: event.clientX, startY: event.clientY, startLeft: x, startTop: y, rect, pointerId: event.pointerId, moved: false, repeatFixture, directBook, bookTransfer:fixture?.type==='notebook'&&scene.theme==='rose-layered' };
    element.setPointerCapture?.(event.pointerId);
    if(!directBook){
      document.querySelectorAll('.scene-object.is-selected').forEach(item => item.classList.remove('is-selected'));
      element.classList.add('is-selected');
      selectionToolbar();
    }
  };

  const onMove = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const position = positionFromPointer(
      { x: drag.startLeft, y: drag.startTop, startXPx: drag.startX, startYPx: drag.startY },
      { x: event.clientX, y: event.clientY },
      drag.rect
    );
    if (!drag.moved&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>(drag.bookTransfer?(event.pointerType==='touch'?12:7):4))drag.moved=true;
    if (!drag.moved) return;
    view.isDragging=true;
    drag.element.style.left = `${position.x}%`;
    drag.element.style.top = `${position.y}%`;
    if(drag.bookTransfer){
      drag.dropTarget=notebookDropTarget(getState(),drag.id,position,drag.rect.width/drag.rect.height);
      bookPreview(drag,drag.dropTarget);
    }
    if(drag.fixture&&drag.followers.length){const scene={...drag.scene,objects:{...drag.scene.objects,[drag.id]:{...drag.fixture,...position}}};for(const {object,node} of drag.followers){if(!node)continue;const next=normalizeRoomPlacement(object,scene);node.style.left=next.x+'%';node.style.top=next.y+'%';}}
    if(drag.bookFollowers.length){const objects=normalizeNotebookPlacements({...drag.scene.objects,[drag.id]:{...drag.fixture,...position}});for(const {object,node} of drag.bookFollowers){const next=objects[object.id];if(node&&next){node.style.left=next.x+'%';node.style.top=next.y+'%';}}}
  };

  const onUp = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const active = drag;
    drag = null;
    view.isDragging = false;
    if (!active.moved) {
      if(active.directBook)return; // preserve normal click and pile chooser
      // A tap on any object in decoration mode opens its drawer, including a
      // previously selected fixture when the user had collapsed the drawer.
      view.roomEditor=true;
      view.roomEditTab='selected';
      if(active.repeatFixture){try{changeFixtureVariant(store,getState,active.id);}catch(error){showToast(error.message);}}
      render();
      return;
    }
    suppressClickUntil=Date.now()+700;clearBookPreview(active);
    if(!active.directBook)view.roomEditor=true;
    if(active.bookTransfer){
      try{
        store.updateScene({objects:planNotebookDrop(getState(),active.id,active.dropTarget||{mode:'invalid'})});
        showToast(active.dropTarget.mode==='shelf'?'Caderno encaixado na estante.':active.dropTarget.mode==='pile'?'Caderno colocado na pilha.':'Posição salva na mesa.');
      }catch(error){showToast(error.message||'Não foi possível mover o caderno.');}
      render();return;
    }
    view.roomEditor=true;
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
    clearBookPreview(drag);
    drag = null;
    view.isDragging = false;
    render();
  };

  const onKeyDown=(event)=>{
    if(!view.decorate||!['Enter',' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    const element=event.target?.closest?.('[data-scene-object]');if(!element)return;
    const state=getState(),id=element.dataset.sceneObject,object=state.scene.objects[id]||state.scene.customObjects.find(o=>o.id===id);if(!object)return;
    event.preventDefault();view.selectedObjectId=id;view.roomEditTab='selected';view.roomEditor=true;
    if(event.key==='Enter'||event.key===' '){document.querySelectorAll('.scene-object.is-selected').forEach(n=>n.classList.remove('is-selected'));element.classList.add('is-selected');selectionToolbar();render();[...app.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===id)?.focus?.();return;}
    const step=event.shiftKey?5:1,isShelf=object.type==='notebook'&&object.placement?.mode==='shelf'&&state.scene.theme==='rose-layered',factor=state.scene.objects.shelf?.scale||1,stepX=isShelf?2.1*factor:step,stepY=isShelf?17*factor:step,x=clamp((isShelf?object.x:parseFloat(element.style.left)||object.x)+(event.key==='ArrowRight'?stepX:event.key==='ArrowLeft'?-stepX:0),3,97),y=clamp((isShelf?object.y:parseFloat(element.style.top)||object.y)+(event.key==='ArrowDown'?stepY:event.key==='ArrowUp'?-stepY:0),4,96);
    try{if(state.scene.objects[id])store.updateSceneObject(id,{x,y});else store.updateScene({customObjects:state.scene.customObjects.map(o=>o.id===id?moveRoomObject(state.scene,o,{x,y}):o)});}catch(error){showToast(error.message||'Não foi possível salvar a posição.');}
    render();
    // Reclaim the same focused object after render without using untrusted selector syntax.
    [...app.querySelectorAll('[data-scene-object]')].find(n=>n.dataset.sceneObject===id)?.focus?.();
  };
  app.addEventListener('click',onClickCapture,true);
  app.addEventListener('keydown',onKeyDown);
  app.addEventListener('pointerdown', onDown);
  app.addEventListener('pointermove', onMove);
  app.addEventListener('pointerup', onUp);
  app.addEventListener('pointercancel', onCancel);

  return () => {
    app.removeEventListener('click',onClickCapture,true);
    app.removeEventListener('keydown',onKeyDown);
    app.removeEventListener('pointerdown', onDown);
    app.removeEventListener('pointermove', onMove);
    app.removeEventListener('pointerup', onUp);
    app.removeEventListener('pointercancel', onCancel);
    drag = null;
  };
}

