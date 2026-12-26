import './styles.css';
import './journal-editor.css';
import './cover-atelier.css';
import './scene-motion.css';
import './page-turn.css';
import './life-hub.css';
import './life-board.css';
import './life-finance.css';
import './life-cycle.css';
import './life-weather.css';
import './life-personal.css';
import './photo-tracker-import.css';
import './book-binding.css';
import './life-assets.css';
import './backup-dialog.css';
import './life-drawing.css';
import './room-pictorial.css';
import './room-assets.css';
import './scene-transform.css';
import './object-studio.css';
import './scene-ambient.css';
import './weather-pictorial.css';
import './immersive-room.css';
import './camera-gesture.css';
import './fixture-styles.css';
import './wall-layout.css';
import './theme-onboarding.css';
import './theme-decor.css';
import './catalog-controls.css';
import './extra-decor.css';
import './polish-decor.css';
import './book-placement.css';
import './floating-panel.css';
import './experience-polish.css';
import {attachFloatingPanels} from './ui/floating-panel.js';
import './notebook-pages.css';
import './album-editor.css';
import { createStore, makeId } from './core/store.js';
import {nativeBridge,nativeFileExport} from './core/native-files.js';
import {encryptBackup,decryptBackup,isEncryptedBackup,validateEncryptedBackup,MAX_ENCRYPTED_BACKUP_BYTES} from './core/encrypted-backup.js';
import {renderBackupDialog,renderLegacyReview} from './ui/backup-dialog.js';
import {readLegacyLocal} from './core/legacy-local.js';
import {isLegacyTrackerBackup,convertLegacyTrackerBackup} from './features/legacy-tracker-import.js';
import {coverImageChars} from './ui/cover-layers.js';
import {lifeImageChars} from './core/life-state.js';
import {exportLifeCalendar} from './features/life-calendar-export.js';
import { formatLongDate, formatShortDate } from './core/date.js';
import { icon, escapeHtml } from './ui/icons.js';
import {arrangeSceneBooks,nextNotebookPlacement,sceneOptionPatch} from './scene/scene-effects.js';
import {normalizeSceneCamera,cameraFromAction,attachSceneCamera,applyCameraToView,sceneCameraFactor} from './scene/scene-camera.js';
import {safeDecorArt,safePlantArt,renderCatalogPicker} from './scene/rose-layered-art.js';
import {roomKitPatch,attachRoomRaster} from './scene/room-kits.js';
import {renderThemeOnboarding,attachThemeOnboarding,shouldShowThemeOnboarding} from './scene/theme-onboarding.js';
import {attachFixtureStyles} from './scene/fixture-styles.js';
import {themeDecorItem} from './scene/theme-decor.js';
import {extraDecorItem} from './scene/extra-decor.js';
import {polishDecorItem} from './scene/polish-decor.js';
import {attachCatalogControls} from './scene/catalog-controls.js';
import {suggestedDecorPlacement} from './scene/placement-suggestions.js';
import {renderBookPlacementPanel,attachBookPlacement,resetNotebookPositions} from './scene/book-placement.js';
import {renderRoomAssetPicker,attachRoomAssets,attachRoomObject,ROOM_OBJECT_LIMIT,roomObjectScaleBounds} from './scene/custom-room-assets.js';
import {attachAmbientMotion} from './scene/ambient-motion.js';
import {createNotebookKitDefaults,normalizeNotebookKit,renderNotebookKitPicker} from './ui/notebook-kit-presets.js';
import { renderScene, HOTSPOT_META } from './scene/scene-view.js';
import { NOTEBOOK_PAGE_TYPES as typeMeta } from './features/notebook-types.js';
import {BOOK_KINDS,normalizeBookKind,renderNotebookKindFields,renderPageCreationFields,renderPageMetadata,renderNotebookIndex,renderQuickJump,attachNotebookPages} from './features/notebook-pages.js';
import { attachScenePointerInteractions } from './scene/scene-interactions.js';
import {attachSceneTransformHandles} from './scene/scene-transform.js';
import {renderObjectEditor,attachObjectEditor} from './scene/object-editor.js';
import { buildDateKey, daysInMonth, countTrackerDays, createTrackerDefinition, MAX_TRACKER_LEGENDS, LEGEND_DISPLAYS } from './features/tracker-engine.js';

import {capturePageTurn,animatePageTurn,renderTurnCorners,attachPageTurnGestures} from './features/page-turn.js';
import { renderJournalPage, createJournalEditor, renderPageSymbol, symbolOptions, renderLegendMark, renderTintedSymbols,fitJournalToViewport,layoutImageChars,JOURNAL_IMAGE_BUDGET } from './features/journal-editor.js';

import { renderRoseBook, renderCoverControls, coverFromForm } from './ui/notebook-art.js';
import { attachCoverAtelier } from './ui/cover-atelier.js';
import {bindingAttributes,renderBindingOverlay} from './ui/book-binding.js';
import {LIFE_TABS,lifeTab,renderLifeHub,renderLivingHome,renderWallBoard,renderWindowWeather,renderShelfBooks} from './features/life-hub.js';
import {renderFinance,attachFinance} from './features/life-finance.js';
import {attachBoard} from './features/life-board.js';
import {attachCycle} from './features/life-cycle.js';
import {attachWeather} from './features/life-weather.js';
import {renderReading,renderGoals,attachPersonal} from './features/life-personal.js';
import {normalizeAssets,putAsset,prepareAssetImage,attachAssets} from './features/life-assets.js';
import {attachDrawing} from './features/life-drawing.js';
import {renderPhotoImport,attachPhotoImport} from './features/photo-tracker-import.js';

const store = createStore();
const app = document.querySelector('#app');
const floatingPanels=attachFloatingPanels(app);
const view = { route: 'desk', lifeTab:'overview',showArchived:false,pageManagement:false, notebookId: null, pageId: null, panel: null, decorate: false, selectedObjectId: null, modal: null, toast: '', toastTimer: null, isDragging: false, pageTurn: null, notebookOpening: false, roomMenu:false, roomCamera:false, roomEditor:true, roomFocus:false, themeOnboarding:shouldShowThemeOnboarding(store.getState())?'first':null };


function getState() { return store.getState(); }
function getNotebook(id) { return getState().notebooks.find(book => book.id === id); }
function getPage(book, id) { return book?.pages.find(page => page.id === id); }
function showToast(message) {
  view.toast = message;
  renderToast();
  clearTimeout(view.toastTimer);
  view.toastTimer = setTimeout(() => { view.toast = ''; renderToast(); }, 2600);
}
function renderToast() {
  const root = document.querySelector('#toast-root');
  if (!root) return;
  root.innerHTML = view.toast ? `<div class="toast">${icon('checkCircle', 16)} ${escapeHtml(view.toast)}</div>` : '';
}

function coverMarkup(book, compact = false, theme='rose') {
  if(theme!=='classic'||Array.isArray(book.coverDesign?.layers))return renderRoseBook(book);
  return `<div class="book-cover book-cover--${escapeHtml(book.coverStyle)} ${compact ? 'book-cover--compact' : ''}" style="--cover:${escapeHtml(book.cover)}">
    <span class="book-spine"></span>
    <span class="cover-decoration">${escapeHtml(book.emoji)}</span>
    <strong>${escapeHtml(book.title)}</strong>
    <small>${escapeHtml(book.category)}</small>
    <span class="cover-lines"><i></i><i></i><i></i></span>
  </div>`;
}

function renderDeskPage(state) {
  return renderScene(state,view,getNotebook,{shelf:()=>renderShelfBooks(state.life?.reading),wall:()=>renderWallBoard(state.life?.board,{compact:true}),window:()=>renderWindowWeather(state.life?.weather,{compact:true}),homeExtras:()=>renderLivingHome(state)});
}

function activeScene(state){const archived=new Set(state.notebooks.filter(b=>b.archived).map(b=>b.id));return {...state.scene,objects:Object.fromEntries(Object.entries(state.scene.objects).filter(([,o])=>!archived.has(o.notebookId)))};}
function renderLibraryPage(state) {
  const books=state.notebooks.filter(book=>!!book.archived===!!view.showArchived);
  return `<div class="page-heading"><div><span class="eyebrow">SEUS ESPAÇOS DE ORGANIZAÇÃO</span><h1>Meus <em>cadernos.</em></h1><p>Cada caderno tem suas próprias páginas, cores e possibilidades.</p></div><button class="button button-primary" data-action="create-notebook">${icon('plus', 17)} Novo caderno</button></div>
  <div class="library-view-tabs"><button data-action="library-active" aria-pressed="${!view.showArchived}">Cadernos ativos · ${state.notebooks.filter(b=>!b.archived).length}</button><button data-action="library-archived" aria-pressed="${!!view.showArchived}">Arquivados · ${state.notebooks.filter(b=>b.archived).length}</button></div><section class="library-grid">${books.map((book) => `<button class="library-book-card" data-action="open-notebook" data-id="${escapeHtml(book.id)}"><div class="library-book-art" style="--cover:${escapeHtml(book.cover)}">${coverMarkup(book,false,state.scene.theme)}</div><div class="library-book-meta"><span>${escapeHtml(book.category)}</span><strong>${escapeHtml(book.title)}</strong><small>${book.pages.length} ${book.pages.length === 1 ? 'página' : 'páginas'}</small></div><span class="card-arrow">${icon('arrow', 16)}</span></button>`).join('')}
    ${!view.showArchived?`<button class="library-create-card" data-action="create-notebook"><span>${icon('plus', 24)}</span><strong>Criar outro caderno</strong><small>Comece uma nova coleção de páginas.</small></button>`:books.length?'':'<div class="empty-pages">Nenhum caderno arquivado.</div>'}</section>`;
}

function renderNotebookPage(state) {
  const book = getNotebook(view.notebookId);
  if (!book) { view.route = 'notebooks'; return renderLibraryPage(state); }
  return `<div class="page-heading notebook-heading"><div><button class="back-link" data-action="navigate" data-route="notebooks">${icon('back', 15)} Todos os cadernos</button><h1>${escapeHtml(book.title)}<em>.</em></h1><p>${escapeHtml(book.subtitle || 'Seu espaço para criar e registrar.')}</p></div><div class="notebook-heading-actions"><button class="button button-soft" data-action="edit-notebook" data-id="${escapeHtml(book.id)}">${icon('edit',16)} Personalizar</button><button class="button button-soft" data-action="duplicate-notebook" data-id="${escapeHtml(book.id)}">Duplicar modelo</button><button class="button button-soft" data-action="archive-notebook" data-id="${escapeHtml(book.id)}">${icon('archive',15)} ${book.archived?'Restaurar':'Arquivar'}</button></div></div>
  <section class="notebook-open-layout" ${view.notebookOpening?'data-notebook-opening="true"':''}>${(state.scene.theme!=='classic'||Array.isArray(book.coverDesign?.layers))?`<div class="rose-cover-stage"><div class="rose-open-book">${renderRoseBook(book)}</div><div class="rose-cover-caption"><span>${escapeHtml(book.category)}</span>${book.pages.length?`<button class="notebook-open-button" data-action="open-page" data-book-id="${escapeHtml(book.id)}" data-page-id="${escapeHtml(book.pages[0].id)}">Abrir caderno →</button>`:'<span>Seu caderno está em branco</span>'}</div></div>`:`<div class="notebook-cover-large book-cover--${escapeHtml(book.coverStyle)}" style="--cover:${escapeHtml(book.cover)}"><div class="large-cover-top">TRACKER · CADERNO PESSOAL</div><div class="large-cover-center"><span>${escapeHtml(book.emoji)}</span><h2>${escapeHtml(book.title)}</h2><p>${escapeHtml(book.subtitle)}</p></div><div class="large-cover-bottom">${escapeHtml(book.category)} ${book.pages.length ? `<button class="notebook-open-button" data-action="open-page" data-book-id="${escapeHtml(book.id)}" data-page-id="${escapeHtml(book.pages[0].id)}">Abrir caderno →</button>` : '<span>♡</span>'}</div></div>`}
  <div class="notebook-pages-panel"><div class="section-header"><div><span class="eyebrow">CONTEÚDO</span><h2>Sumário · ${book.pages.length} folhas</h2></div><button class="button button-primary button-small" data-action="create-page" data-id="${escapeHtml(book.id)}">${icon('plus', 15)} Adicionar página</button></div>
  <div class="life-photo-button"><button type="button" class="button button-soft button-small" data-action="page-management">${view.pageManagement?'Concluir organização':'Organizar páginas'}</button><button class="button button-soft button-small" data-action="import-photo-tracker" data-id="${escapeHtml(book.id)}">${icon('image',15)} Importar tracker de uma foto</button></div>${renderNotebookIndex(book,view)}
  ${book.pages.length === 0 ? `<div class="empty-pages"><span>✎</span><strong>Seu caderno está em branco.</strong><p>Adicione a primeira página para começar.</p></div>` : ''}</div></div></section>`;
}

function renderPageNavigation(book,page) {
  const index=book.pages.findIndex(p=>p.id===page.id), editing=Boolean(view.journal?.editing);
  const previous=book.pages[index-1],next=book.pages[index+1];
  return `<nav class="book-page-nav" aria-label="Virar folhas do caderno">
    <button class="book-turn-button" data-action="turn-page" data-delta="-1" aria-label="Folha anterior" ${!previous||editing?'disabled':''}><span aria-hidden="true">‹</span><small>${previous?escapeHtml(previous.title):'Início'}</small></button>
    <div class="book-page-counter" data-page-turn-zone tabindex="0" aria-label="Folha ${index+1} de ${book.pages.length}. Use as setas ou deslize."><span>Folha ${index+1} de ${book.pages.length}</span><small>${editing?'Conclua a edição para virar':'Deslize ou use as setas'}</small></div>
    <button class="book-turn-button next" data-action="turn-page" data-delta="1" aria-label="Próxima folha" ${!next||editing?'disabled':''}><small>${next?escapeHtml(next.title):'Última folha'}</small><span aria-hidden="true">›</span></button>
  </nav>${!editing?renderQuickJump(book,index):''}`;
}
function wrapLeaf(book,page,body) {
  const turn=['open','next','previous'].includes(view.pageTurn)?' data-page-turn="'+view.pageTurn+'"':'';
  const idx=book.pages.findIndex(p=>p.id===page.id);
  return renderPageNavigation(book,page)+'<div class="book-page-leaf" style="--bound-cover:'+escapeHtml(book.cover)+'"'+turn+bindingAttributes(book.coverDesign?.binding)+'>'+renderBindingOverlay(book.coverDesign?.binding,'page')+body+renderTurnCorners(idx>0,idx<book.pages.length-1,Boolean(view.journal?.editing))+'</div>';
}
function renderPageDetail(state) {
  const book = getNotebook(view.notebookId);
  const page = getPage(book, view.pageId);
  if (!book || !page) { view.route = 'notebook'; return renderNotebookPage(state); }
  const meta = typeMeta[page.type] || typeMeta.notes;
  if (page.type === 'tracker'||page.type==='gallery') return '<div class="page-heading journal-page-heading"><div><button class="back-link" data-action="open-notebook" data-id="'+escapeHtml(book.id)+'">'+icon('back',15)+' '+escapeHtml(book.title)+'</button><span class="journal-page-context">'+renderPageSymbol(page,meta.icon,17)+' '+escapeHtml(page.title)+'</span></div></div>'+renderPageMetadata(page)+wrapLeaf(book,page,renderJournalPage(page,view.journal,state.life?.assets)+(page.type==='gallery'?'<details class="album-memory-notes"><summary>Anotações e história desta memória</summary>'+renderNotesDemo(page)+'</details>':''));
  const body = page.type === 'finance' ? renderFinance(state.life.finance,{state,book,page}) : page.type === 'reading' ? renderReading(state.life.reading,{state,book,page}) : page.type === 'goals' ? renderGoals(state.life.goals,{state,book,page}) : page.type === 'diary' ? renderDiaryDemo(page) : renderNotesDemo(page);
  return `<div class="page-heading"><div><button class="back-link" data-action="open-notebook" data-id="${escapeHtml(book.id)}">${icon('back', 15)} ${escapeHtml(book.title)}</button><h1>${escapeHtml(page.title)}<em>.</em></h1><p>${escapeHtml(page.subtitle || meta.desc)}</p></div><span class="page-type-pill">${renderPageSymbol(page,meta.icon,15)} ${meta.label}</span></div>
  ${renderPageMetadata(page)}${wrapLeaf(book,page,`<section class="page-detail-card"><div class="paper-page-head"><span>TRACKER · ${escapeHtml(book.title.toUpperCase())}</span><span>${page.referenceDate||page.writtenDate?escapeHtml((page.referenceDate||page.writtenDate).split('-').reverse().join('/')):'Sem data definida'}</span></div>${body}<div class="paper-page-foot">uma página de cada vez <span>♡</span></div></section>`)}`;
}

function renderDiaryDemo(page) {
  return `<div class="diary-prompt"><span>UM CONVITE PARA ESCREVER</span><h2>O que você gostaria de guardar de hoje?</h2><p>Não precisa ser especial para merecer ser lembrado.</p></div><textarea class="diary-writing" data-diary-text placeholder="Comece a escrever aqui...">${escapeHtml(diaryPending.get(view.notebookId+':'+page.id)?.body??page.entries?.body??'')}</textarea><div class="diary-save-note">Seus textos ficam salvos neste aparelho.</div>`;
}
function renderNotesDemo(page) {
  return `<div class="notes-page"><textarea class="diary-writing" data-diary-text placeholder="Escreva uma ideia, uma lista ou algo que não queira esquecer...">${escapeHtml(diaryPending.get(view.notebookId+':'+page.id)?.body??page.entries?.body??'')}</textarea></div>`;
}

function renderPanel() {
  if(view.panel==='notebook-placement')return renderBookPlacementPanel(getState(),view);
  if (!view.panel) return '';
  const now=new Date(),year=now.getFullYear(),month=now.getMonth(),offset=new Date(year,month,1).getDay(),length=new Date(year,month+1,0).getDate();
  const panels = {
    plant: { title: 'Detalhes do ambiente', subtitle: 'Pequenas coisas que deixam o espaço seu.', body: `<div class="decor-options"><button data-action="set-tone" data-tone="natural"><span>☀</span><strong>Luz natural</strong></button><button data-action="set-tone" data-tone="sage"><span>☘</span><strong>Verde suave</strong></button><button data-action="set-tone" data-tone="evening"><span>◐</span><strong>Fim de tarde</strong></button></div><button class="button button-soft full-width" data-action="add-room-object">Escolher plantas e adornos</button>` },
    clock: { title: 'Calendário', subtitle: 'O tempo também merece um lugar.', body: `<div class="calendar-panel-date"><span>${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(now)}</span><strong>${now.getDate()}</strong><small>${formatLongDate()}</small></div><div class="calendar-week">${['D','S','T','Q','Q','S','S'].map(letter => `<span>${letter}</span>`).join('')}</div><div class="calendar-days">${Array.from({length:Math.ceil((offset+length)/7)*7},(_,i)=>{const d=i-offset+1;return d>0&&d<=length?`<span class="${d===now.getDate()?'today':''}">${d}</span>`:'<i></i>';}).join('')}</div><button class="button button-primary full-width" data-action="open-life" data-life-tab="reminders">Ver lembretes</button><button class="button button-soft full-width" data-action="open-life" data-life-tab="birthdays">Ver aniversários</button>` }
  };
  const roomState = getState();
  if (view.panel === 'objects') {
    const entries = [
      ...Object.entries(roomState.scene.objects).filter(([,object])=>(roomState.scene.theme!=='rose'||object.type==='notebook')&&(!object.notebookId||!getNotebook(object.notebookId)?.archived)).map(([id, object]) => ({ id, visible: object.visible, kind: 'scene', label: object.notebookId ? getNotebook(object.notebookId)?.title || 'Caderno' : HOTSPOT_META[id]?.label || 'Objeto' })),
      ...roomState.scene.customObjects.filter(object=>object.scope!=='layered'||roomState.scene.theme==='rose-layered').map(object => ({ id: object.id, visible: object.visible, kind: 'custom', label: object.label }))
    ];
    panels.objects = { title: 'Elementos da mesa', subtitle: 'Localize, edite ou altere a visibilidade de cada objeto.', body: `<div class="object-manager-list">${entries.map(item => `<div class="object-manager-row"><span><strong>${escapeHtml(item.label)}</strong><small>${item.kind === 'custom' ? 'Objeto decorativo' : 'Elemento do ambiente'}</small></span><button class="visibility-toggle ${item.visible ? 'is-visible' : ''}" data-action="toggle-object-visibility" data-object-id="${escapeHtml(item.id)}" data-object-kind="${item.kind}"> ${item.visible ? 'Visível' : 'Mostrar'}</button>${item.visible?`<button class="icon-button" data-action="select-scene-object" data-object-id="${escapeHtml(item.id)}" aria-label="Editar ${escapeHtml(item.label)}" title="Editar objeto">${icon('edit',16)}</button>`:''}${item.kind==='custom'?`<button class="icon-button" data-action="remove-scene-custom" data-object-id="${escapeHtml(item.id)}" aria-label="Excluir objeto">${icon('trash',14)}</button>`:''}</div>`).join('')}</div>` };
  }
  const panel = panels[view.panel] || panels.clock;
  return `<div class="side-panel-backdrop" data-action="close-panel"></div><aside class="side-panel" aria-label="${panel.title}"><div class="side-panel-head"><div><span class="eyebrow">SEU AMBIENTE</span><h2>${panel.title}</h2><p>${panel.subtitle}</p></div><button class="icon-button" data-action="close-panel" aria-label="Fechar painel">${icon('close', 17)}</button></div><div class="side-panel-body">${panel.body}</div></aside>`;
}

function renderModal() {
  if (!view.modal) return '';
  const modal = view.modal;
  if(modal.type==='object-editor')return renderObjectEditor(getState(),modal.objectId);
  if(['backup-export','backup-decrypt'].includes(modal.type))return renderBackupDialog(modal.type);
  if(modal.type==='legacy-review')return renderLegacyReview(modal.result?.report);
  if(modal.type==='photo-import')return renderPhotoImport(getNotebook(modal.bookId),view);
  if (modal.type === 'notebook') {
    const book = modal.id ? getNotebook(modal.id) : null;
    const scene=getState().scene,initialKit=scene.theme==='classic'?'illustrated':scene.kit||'rose';
    const proposed=book||{title:'Novo caderno',...createNotebookKitDefaults(initialKit)};
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card cover-atelier-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><div><span class="eyebrow">UM NOVO ESPAÇO</span><h2 id="modal-title">${book ? 'Personalizar caderno' : 'Criar caderno'}</h2><p>Escolha uma identidade para esse conjunto de páginas.</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 17)}</button></div><form id="notebook-form" data-id="${book ? escapeHtml(book.id) : ''}"><label class="form-field"><span>Nome do caderno</span><input name="title" maxlength="60" required placeholder="Ex.: Meu planejamento" value="${book ? escapeHtml(book.title) : ''}" /></label><label class="form-field"><span>Descrição curta</span><input name="subtitle" maxlength="100" placeholder="O que você quer guardar aqui?" value="${book ? escapeHtml(book.subtitle) : ''}" /></label><div class="form-grid"><label class="form-field"><span>Categoria</span><select name="category"><option value="Pessoal" ${book?.category === 'Pessoal' ? 'selected' : ''}>Pessoal</option><option value="Rotina" ${book?.category === 'Rotina' ? 'selected' : ''}>Rotina</option><option value="Planejamento" ${book?.category === 'Planejamento' ? 'selected' : ''}>Planejamento</option><option value="Memórias" ${book?.category === 'Memórias' ? 'selected' : ''}>Memórias</option><option value="Biblioteca" ${book?.category === 'Biblioteca' ? 'selected' : ''}>Biblioteca</option><option value="Estudos" ${book?.category === 'Estudos' ? 'selected' : ''}>Estudos</option><option value="Criativo" ${book?.category === 'Criativo' ? 'selected' : ''}>Criativo</option></select></label><label class="form-field"><span>Símbolo</span><select name="emoji">${['▤','✎','✿','♡','◒','☾','✧','⌂'].map(symbol => `<option ${proposed.emoji === symbol ? 'selected' : ''}>${symbol}</option>`).join('')}</select></label></div>${renderNotebookKindFields(book)}${renderNotebookKitPicker(proposed.styleKit)}${renderCoverControls(proposed,getState().life?.assets)}<div class="modal-actions">${book ? `<button class="button button-danger button-small" type="button" data-action="delete-notebook" data-id="${escapeHtml(book.id)}">${icon('trash',14)} Excluir</button>` : ''}<button class="button button-ghost" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">${book ? 'Salvar alterações' : 'Criar caderno'}</button></div></form></section></div>`;
  }
  if (modal.type === 'page') {
    const book = getNotebook(modal.bookId);
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><div><span class="eyebrow">${escapeHtml(book?.title || 'CADERNO')}</span><h2 id="modal-title">Adicionar página</h2><p>Escolha que tipo de conteúdo deseja organizar.</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close',17)}</button></div><form id="page-form" data-book-id="${escapeHtml(modal.bookId)}"><label class="form-field"><span>Nome da página</span><input name="title" required maxlength="90" placeholder="Ex.: Meu ano em hábitos"></label><label class="form-field"><span>Ícone da página</span><select name="pageSymbol">${symbolOptions('')}</select></label>${renderPageCreationFields()}<div class="page-type-picker">${Object.entries(typeMeta).map(([type, meta]) => `<label><input type="radio" name="type" value="${type}" ${type === (normalizeBookKind(book)==='free'?'tracker':BOOK_KINDS[normalizeBookKind(book)].pageType) ? 'checked' : ''}><span>${icon(meta.icon,19)}<strong>${meta.label}</strong><small>${meta.desc}</small></span></label>`).join('')}</div><div class="modal-actions"><button class="button button-ghost" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar página</button></div></form></section></div>`;
  }
  if (modal.type === 'add-object') {
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="eyebrow">PERSONALIZE A MESA</span><h2>Adicionar objeto</h2><p>Escolha um detalhe para compor o ambiente.</p></div><button class="icon-button" data-action="close-modal">${icon('close',17)}</button></div>${renderRoomAssetPicker(getState().life?.assets,getState().scene,{section:modal.section})}<div class="modal-actions"><button class="button button-ghost" data-action="close-modal">Fechar</button></div></section></div>`;
  }
  if (modal.type === 'settings') {
    const state = getState();
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="eyebrow">PREFERÊNCIAS</span><h2>Seu ambiente</h2><p>Ajuste a atmosfera da sua mesa.</p></div><button class="icon-button" data-action="close-modal">${icon('close',17)}</button></div><button type="button" class="button button-soft full-width" data-theme-onboarding-open>Escolher ou reiniciar o estilo do ambiente</button><div class="settings-options"><label class="form-field"><span>Estilo da mesa</span><select id="setting-theme"><option value="rose" ${state.scene.theme==='rose'?'selected':''}>Papelaria Rosé (ilustração original)</option><option value="rose-layered" ${state.scene.theme==='rose-layered'?'selected':''}>Papelaria Rosé (camadas editáveis)</option><option value="classic" ${state.scene.theme==='classic'?'selected':''}>Mesa ilustrada</option></select></label><label class="form-field"><span>Atmosfera</span><select id="setting-tone"><option value="natural" ${state.scene.tone==='natural'?'selected':''}>Luz natural</option><option value="sage" ${state.scene.tone==='sage'?'selected':''}>Verde suave</option><option value="evening" ${state.scene.tone==='evening'?'selected':''}>Fim de tarde</option></select></label><label class="form-field"><span>Madeira da mesa</span><select id="setting-wood"><option value="oak" ${state.scene.wood==='oak'?'selected':''}>Carvalho</option><option value="walnut" ${state.scene.wood==='walnut'?'selected':''}>Nogueira</option><option value="light" ${state.scene.wood==='light'?'selected':''}>Madeira clara</option></select></label><label class="form-field"><span>Parede</span><select id="setting-wall"><option value="warm" ${state.scene.wall==='warm'?'selected':''}>Areia</option><option value="white" ${state.scene.wall==='white'?'selected':''}>Branco quente</option><option value="sage" ${state.scene.wall==='sage'?'selected':''}>Verde sálvia</option></select></label></div><label class="tracker-choice"><input type="checkbox" id="setting-reduce-motion" ${state.preferences.reduceMotion?'checked':''}><span>Reduzir animações do ambiente e das folhas</span></label><div class="backup-choice"><h3>Seus trackers antigos</h3><p>Busque uma cópia da versão anterior neste dispositivo, sem alterar os arquivos originais. Também pode escolher um backup JSON antigo no botão importar.</p><button class="button button-soft" data-action="look-legacy">Buscar dados antigos neste aparelho</button></div><div class="modal-actions"><button class="button button-ghost" data-action="export-backup">${icon('download',15)} Exportar dados</button><button class="button button-primary" data-action="close-modal">Concluir</button></div></section></div>`;
  }
  if (modal.type === 'tracker-entry') {
    const book = getNotebook(modal.bookId);
    const page = getPage(book, modal.pageId);
    const definition = page?.tracker || createTrackerDefinition();
    const entry = page?.trackerEntries?.[modal.date] || { legendIds: [], value: '', note: '' };
    const historical = entry.legendIds.filter(id => !definition.legends.some(item => item.id === id));
    const activeSelected = entry.legendIds.filter(id => definition.legends.some(item => item.id === id));
    const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${modal.date}T12:00:00Z`));
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card tracker-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="eyebrow">REGISTRO DIÁRIO</span><h2>${dateLabel}</h2><p>${escapeHtml(page?.title || 'Tracker')}</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close',17)}</button></div><form id="tracker-entry-form" data-book-id="${escapeHtml(modal.bookId)}" data-page-id="${escapeHtml(modal.pageId)}" data-date="${modal.date}">
      <div class="tracker-choice-list">${definition.legends.map(item => `<label class="tracker-choice"><input type="${definition.allowMultiple ? 'checkbox' : 'radio'}" name="legendIds" value="${escapeHtml(item.id)}" ${(definition.allowMultiple ? activeSelected.includes(item.id) : activeSelected[0] === item.id) ? 'checked' : ''}>${renderLegendMark(item)}<span>${escapeHtml(item.label)}<small class="legend-choice-kind">${LEGEND_DISPLAYS[item.display||'color']}</small></span></label>`).join('')}</div>
      ${historical.length ? `<p class="tracker-hint">Legendas arquivadas preservadas: ${historical.map(id => escapeHtml((definition.archivedLegends || []).find(item => item.id === id)?.label || 'Legenda arquivada')).join(', ')}.</p>` : ''}
      ${!definition.allowMultiple && activeSelected.length > 1 ? '<p class="tracker-hint">Este dia tem várias opções anteriores. Elas serão preservadas se você não alterar a seleção.</p>' : ''}
      ${definition.numericField.enabled ? `<label class="form-field"><span>${escapeHtml(definition.numericField.label)} ${definition.numericField.unit ? `(${escapeHtml(definition.numericField.unit)})` : ''}</span><input name="value" type="number" step="any" value="${entry.value ?? ''}" placeholder="Digite um valor"></label>` : ''}
      <label class="form-field"><span>Observação</span><textarea name="note" rows="3" maxlength="5000" placeholder="Anote um detalhe deste dia...">${escapeHtml(entry.note || '')}</textarea></label>
      <div class="modal-actions"><button class="button button-danger button-small" type="button" data-action="clear-tracker-entry" data-book-id="${escapeHtml(modal.bookId)}" data-page-id="${escapeHtml(modal.pageId)}" data-date="${modal.date}">Limpar dia</button><button class="button button-ghost" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar registro</button></div>
    </form></section></div>`;
  }
  if (modal.type === 'tracker-settings') {
    const book = getNotebook(modal.bookId);
    const page = getPage(book, modal.pageId);
    const definition = page?.tracker || createTrackerDefinition();
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card tracker-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="eyebrow">PERSONALIZAR PÁGINA</span><h2>Configurar tracker</h2><p>Defina as opções que poderão ser registradas em cada dia.</p></div><button class="icon-button" data-action="close-modal" aria-label="Fechar">${icon('close',17)}</button></div><form id="tracker-settings-form" data-book-id="${escapeHtml(modal.bookId)}" data-page-id="${escapeHtml(modal.pageId)}">
      <label class="form-field"><span>Ano exibido</span><input name="year" type="number" min="1900" max="2100" value="${definition.year}" required></label>
      <label class="tracker-choice"><input type="checkbox" name="allowMultiple" value="yes" ${definition.allowMultiple ? 'checked' : ''}><span>Permitir combinar várias marcações (cores e símbolos) no mesmo dia</span></label>
      <h3 class="subsection-title">Legendas</h3><p class="tracker-hint">Escolha se cada legenda pinta o quadrado, aparece como símbolo sobre a cor ou faz os dois. Ex.: azul para sono e uma lua roxa para sonhos.</p>
      <div class="tracker-legend-editor">${Array.from({ length: MAX_TRACKER_LEGENDS, LEGEND_DISPLAYS }, (_, index) => {
        const item = definition.legends[index] || { id: makeId('legend'), label: '', emoji: '', color: ['#8f9e8e','#d8c6ae','#d4a5a0','#a4afc1','#c9a7ae'][index % 5] };
        return `<div class="tracker-legend-edit-card"><input type="hidden" name="legendId${index}" value="${escapeHtml(item.id)}"><label><span>Nome</span><input name="legendLabel${index}" maxlength="40" placeholder="Opção ${index + 1}" value="${escapeHtml(item.label)}"></label><label><span>Tipo de marcação</span><select name="legendDisplay${index}">${Object.entries(LEGEND_DISPLAYS).map(([value,label])=>`<option value="${value}" ${(item.display||'color')===value?'selected':''}>${label}</option>`).join('')}</select></label><label><span>Cor do quadrado</span><input name="legendColor${index}" type="color" value="${item.color}"></label><label><span>Emoji ou símbolo</span><input name="legendEmoji${index}" maxlength="24" aria-label="Emoji da opção ${index + 1}" placeholder="☾" value="${escapeHtml(item.emoji)}"></label><label><span>Cor do símbolo</span><input name="legendSymbolColor${index}" type="color" value="${item.symbolColor||'#403b38'}"></label><label class="legend-native-choice"><input name="legendNative${index}" type="checkbox" value="yes" ${item.tintSymbol===false?'checked':''}><span>Manter cores naturais do emoji</span></label></div>`;
      }).join('')}</div>
      <label class="tracker-choice"><input type="checkbox" name="numericEnabled" value="yes" ${definition.numericField.enabled ? 'checked' : ''}><span>Adicionar campo numérico por dia</span></label>
      <div class="form-grid"><label class="form-field"><span>Nome do valor</span><input name="numericLabel" maxlength="40" value="${escapeHtml(definition.numericField.label)}"></label><label class="form-field"><span>Unidade</span><input name="numericUnit" maxlength="16" value="${escapeHtml(definition.numericField.unit)}" placeholder="kg, h, km..."></label></div>
      <div class="modal-actions"><button class="button button-ghost" type="button" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar configurações</button></div>
    </form></section></div>`;
  }
  return '';
}

function render() {
  const oldDrawer=app.querySelector?.('.room-edit-drawer');
  const savedDrawer=oldDrawer?{selected:oldDrawer.dataset.roomSelected,top:oldDrawer.scrollTop}:null;
  const oldScroll=app.querySelector?.('.journal-paper-scroll');
  const savedScroll=oldScroll?{page:oldScroll.dataset.page,left:oldScroll.scrollLeft,top:oldScroll.scrollTop}:null;
  const state = getState();
  const content = view.route === 'desk' ? renderDeskPage(state)
    : view.route === 'notebooks' ? renderLibraryPage(state)
    : view.route === 'notebook' ? renderNotebookPage(state)
    : view.route === 'page' ? renderPageDetail(state)
    : view.route === 'life' ? renderLifeHub(state,view)
    : renderDeskPage(state);
  app.innerHTML = `<div class="app-shell ${state.preferences.reduceMotion?'app-reduced-motion':''} ${view.route==='desk'?'desk-immersive':''} ${view.roomMenu?'room-menu-open':''}">
    <aside id="room-navigation" class="sidebar" ${view.route==='desk'&&!view.roomMenu?'inert':''}><div class="sidebar-brand"><img src="./assets/icon-192.png" alt=""><span>tracker<span class="brand-period">.</span></span>${view.route==='desk'?'<button class="room-menu-close icon-button" data-action="room-menu-toggle" aria-label="Fechar menu">×</button>':''}</div>
      <div class="sidebar-label">SEU ESPAÇO ${view.route==='desk'?'<small class="room-menu-date" data-local-date>'+formatLongDate()+'</small>':''}</div>
      <nav class="side-nav"><button class="nav-item ${view.route==='desk'?'active':''}" data-action="navigate" data-route="desk">${icon('home',18)}<span>Mesa virtual</span></button><button class="nav-item ${['notebooks','notebook','page'].includes(view.route)?'active':''}" data-action="navigate" data-route="notebooks">${icon('books',18)}<span>Meus cadernos</span><span class="nav-count">${state.notebooks.length}</span></button><button class="nav-item ${view.route==='life'?'active':''}" data-action="open-life" data-life-tab="overview">${icon('sparkle',18)}<span>Meu espaço</span></button><button class="nav-item" data-action="open-life" data-life-tab="reading">${icon('library',18)}<span>Biblioteca</span></button><button class="nav-item" data-action="open-life" data-life-tab="board">${icon('image',18)}<span>Mural</span></button><button class="nav-item" data-action="open-life" data-life-tab="reminders">${icon('checkCircle',18)}<span>Lembretes</span></button></nav>
      <div class="sidebar-bottom">${view.route==='desk'?`<div class="room-menu-actions"><button class="nav-item" data-action="room-focus-toggle">${icon('sparkle',18)} Modo aconchego</button><button class="nav-item" data-book-action="open-organizer">${icon('books',18)} Organizar livros</button><button class="nav-item" data-theme-onboarding-open>${icon('sparkle',18)} Escolher ambiente</button><button class="nav-item" data-action="open-settings">${icon('settings',18)} Ajustes</button><button class="nav-item" data-action="export-backup">${icon('download',18)} Exportar backup</button><button class="nav-item" data-action="import-backup">${icon('upload',18)} Importar backup</button></div>`:''}<div class="storage-card"><span class="storage-icon">${icon('checkCircle',17)}</span><div><strong>Seus dados são seus.</strong><small>Salvos neste aparelho.</small></div></div><button class="profile-button"><span class="profile-avatar">M</span><span><strong>Meu espaço</strong><small>Conta local</small></span>${icon('more',17)}</button></div>
    </aside>
    <main class="main-content"><header class="topbar"><div class="mobile-brand"><img src="./assets/icon-192.png" alt=""><strong>tracker<span>.</span></strong></div><div class="topbar-context"><span>SEU ESPAÇO PESSOAL</span><strong>${view.route==='desk'?'Mesa virtual':view.route==='notebooks'?'Meus cadernos':view.route==='notebook'?'Caderno aberto':view.route==='life'?escapeHtml(LIFE_TABS[lifeTab(view.lifeTab)].title):'Página do caderno'}</strong></div><div class="topbar-actions"><span class="connection-pill"><i></i> Offline-first</span><button class="icon-button" data-action="export-backup" aria-label="Exportar backup" title="Exportar backup">${icon('download',17)}</button><button class="icon-button" data-action="import-backup" aria-label="Importar backup" title="Importar backup">${icon('upload',17)}</button><input type="file" id="backup-file" accept="application/json,.json" hidden><button class="icon-button" data-action="open-settings" aria-label="Configurações" title="Configurações">${icon('settings',17)}</button></div></header>
      <div class="page-content">${content}</div>
    </main>
    <nav class="mobile-nav"><button data-action="navigate" data-route="desk" class="${view.route==='desk'?'active':''}">${icon('home',19)}<span>Mesa</span></button><button data-action="navigate" data-route="notebooks" class="${['notebooks','notebook','page'].includes(view.route)?'active':''}">${icon('books',19)}<span>Cadernos</span></button><button data-action="open-life" data-life-tab="overview" class="${view.route==='life'?'active':''}">${icon('sparkle',19)}<span>Espaço</span></button><button data-action="open-settings">${icon('settings',19)}<span>Ajustes</span></button></nav>
    ${view.route==='desk'&&view.roomMenu?'<button class="room-menu-scrim" data-action="room-menu-toggle" aria-label="Fechar menu"></button>':''}${renderPanel()}${renderModal()}${renderThemeOnboarding(state,view)}<div id="toast-root" class="toast-root" aria-live="polite"></div>
  </div>`;
  floatingPanels.refresh();
  view.pageTurn=null;view.notebookOpening=false;
  renderTintedSymbols(app);
  const newDrawer=app.querySelector?.('.room-edit-drawer');
  if(savedDrawer&&newDrawer&&newDrawer.dataset.roomSelected===savedDrawer.selected)newDrawer.scrollTop=savedDrawer.top;
  const newScroll=app.querySelector?.('.journal-paper-scroll');
  if(savedScroll&&newScroll&&newScroll.dataset.page===savedScroll.page){newScroll.scrollLeft=savedScroll.left;newScroll.scrollTop=savedScroll.top;}
  fitJournalToViewport(app);
  if(view.route==='desk'&&state.scene.theme==='rose-layered')applyCameraToView(app,state.scene.camera,true,state.scene.objects);
}

function openLife(tab='overview') {
  if(view.journal?.editing&&typeof window.confirm==='function'&&!window.confirm('Sair da edição atual da página?'))return;
  view.roomFocus=false;view.roomMenu=false;view.journal=null;view.route='life';view.lifeTab=lifeTab(tab);view.notebookId=null;view.pageId=null;view.panel=null;view.modal=null;view.decorate=false;view.selectedObjectId=null;render();
}
function openScenePanel(panel){
 const tab={window:'weather',shelf:'reading',wall:'board'}[panel];
 if(tab){openLife(tab);return;}
 view.panel=panel;render();
}
function navigate(route) { view.roomFocus=false;view.roomMenu=false;view.journal=null; view.route = route; view.notebookId = route === 'notebook' ? view.notebookId : null; view.pageId = null; view.panel = null; view.selectedObjectId = null; render(); }
function openNotebook(id) { view.roomFocus=false;view.roomMenu=false;view.notebookOpening=true; view.journal=null;view.pageManagement=false; view.route = 'notebook'; view.notebookId = id; view.pageId = null; view.panel = null; render(); }
function openPage(bookId, pageId, turn='open') {
  view.journal=null; view.route='page'; view.notebookId=bookId; view.pageId=pageId;
  view.panel=null; view.pageTurn=turn; render();
}
function pageTurnTarget(delta){if(view.route!=='page'||view.modal||view.panel||view.journal?.editing||![-1,1].includes(delta))return null;const book=getNotebook(view.notebookId),index=book?.pages.findIndex(p=>p.id===view.pageId);const target=index>=0?book.pages[index+delta]:null;return target?{book,target}:null;}
function turnPage(delta,progress=0){const next=pageTurnTarget(delta);if(!next)return false;const snapshot=getState().preferences.reduceMotion?null:capturePageTurn(app);openPage(next.book.id,next.target.id,delta>0?'next':'previous');animatePageTurn(app,snapshot,delta,progress);return true;}
function previewLegacyBackup(raw){
 const state=getState(),used=lifeImageChars(state.life)+state.notebooks.reduce((n,b)=>n+coverImageChars(b.coverDesign)+b.pages.reduce((sum,p)=>sum+layoutImageChars(p.journal),0),0);
 const existingIds=state.notebooks.flatMap(b=>[b.id,...b.pages.map(p=>p.id)]);
 const result=convertLegacyTrackerBackup(raw,{existingIds,imageBudget:Math.max(0,JOURNAL_IMAGE_BUDGET-used)});
 if(!result?.report?.importedTrackers){showToast('Não encontrei trackers válidos para importar.');return;}
 view.modal={type:'legacy-review',result};render();
}
function closeModal() { view.modal = null; render(); }
function downloadText(filename, text, type = 'application/json') {
  if(nativeFileExport(filename,text,type))return 'native';
  const blob = new Blob([text], { type }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);return 'browser';
}
function addCustomObject(emoji, label, art) {
  const current = getState();
  if(current.scene.customObjects.length>=ROOM_OBJECT_LIMIT){showToast('Limite de objetos atingido. Oculte ou remova um adorno existente.');return;}
  const meta=themeDecorItem(art)||extraDecorItem(art)||polishDecorItem(art)||{anchor:art?.startsWith('book-')?'shelf':'desk'},placed=suggestedDecorPlacement(current.scene,meta,art,{width:app.querySelector('.scene-world')?.offsetWidth,height:app.querySelector('.scene-world')?.offsetHeight}),surface=placed.surface;
  const raw={id:makeId('object'),type:'custom',emoji,label,...(safeDecorArt(art)?{art:safeDecorArt(art)}:{}),x:placed.x,y:placed.y,scale:placed.scale,rotation:0,visible:true,anchor:{surface}};
  const object=attachRoomObject(current.scene,raw,surface);
  view.decorate=true;view.panel=null;view.roomEditor=true;view.roomEditTab='selected';
  const factor=sceneCameraFactor(app),preset={shelf:'shelf',mural:'board',window:'window'}[surface];
  const camera=current.scene.theme==='rose-layered'&&preset?cameraFromAction(current.scene.camera,preset,true,factor,current.scene.objects):current.scene.camera;
  try{store.updateScene({customObjects:[...current.scene.customObjects,object],camera});}catch(e){showToast(e.message);return;}
  view.selectedObjectId = object.id;
  view.modal = null;
  render();
  showToast(`${label} adicionado à mesa.`);
}

// Keep the room mounted during camera transactions, so presets pan smoothly and retain focus.
function commitSceneCamera(camera){
  const previous=view.isDragging;
  try{
    view.isDragging=true;
    store.updateScene({camera});
  }catch(e){
    applyCameraToView(app,getState().scene.camera,true,getState().scene.objects);
    showToast(e.message);
    return;
  }finally{view.isDragging=previous;}
  if(!applyCameraToView(app,getState().scene.camera,true,getState().scene.objects))render();
}

function handleAction(button) {
  const action = button.dataset.action;
  if(action?.startsWith('journal-')){handleJournalAction(button);return;}
  const id = button.dataset.id;
  if(action==='room-focus-toggle'){view.roomFocus=!view.roomFocus;view.roomMenu=false;view.roomCamera=false;view.decorate=false;view.selectedObjectId=null;render();app.querySelector(view.roomFocus?'.room-focus-exit':'.room-menu-trigger')?.focus?.();}
  else if (action === 'room-menu-toggle') {view.roomMenu=!view.roomMenu;render();app.querySelector(view.roomMenu?'.room-menu-close':'.room-menu-trigger')?.focus?.();}
  else if(action==='room-camera-toggle'){view.roomCamera=!view.roomCamera;render();app.querySelector('[data-action=room-camera-toggle]')?.focus?.();}
  else if(action==='room-editor-toggle'){view.roomEditor=!view.roomEditor;render();app.querySelector('[data-action=room-editor-toggle]')?.focus?.();}
  else if (action === 'navigate') navigate(button.dataset.route);
  else if(action==='library-active'||action==='library-archived'){view.showArchived=action==='library-archived';render();}
  else if(action==='archive-notebook'){const b=getNotebook(id);if(!b)return;try{store.archiveNotebook(id,!b.archived);view.showArchived=!b.archived;navigate('notebooks');showToast(b.archived?'Caderno restaurado.':'Caderno arquivado. Seus registros continuam guardados.');}catch(e){showToast(e.message);}}
  else if(action==='duplicate-notebook'){try{const b=store.duplicateNotebookModel(id,nextNotebookPlacement(activeScene(getState())));openNotebook(b.id);showToast('Modelo duplicado sem registros diários.');}catch(e){showToast(e.message);}}
  else if(action==='page-management'){view.pageManagement=!view.pageManagement;render();}
  else if(action==='move-page'){try{store.movePage(view.notebookId,id,Number(button.dataset.delta));render();}catch(e){showToast(e.message);}}
  else if(action==='duplicate-page'){try{store.duplicatePageModel(view.notebookId,id);showToast('Modelo da página duplicado sem registros.');}catch(e){showToast(e.message);}}
  else if(action==='delete-page'){if(typeof window.confirm==='function'&&!window.confirm('Excluir esta página e seus registros?'))return;try{store.deletePage(view.notebookId,id);showToast('Página excluída.');}catch(e){showToast(e.message);}}
  else if(action==='open-life')openLife(button.dataset.lifeTab);
  else if(action==='room-kit'){const patch=roomKitPatch(button.dataset.kit);if(patch){store.updateScene(patch);showToast('Estilo atualizado sem mover seus objetos.');}}
  else if(action==='enable-layered'){try{store.updateScene({theme:'rose-layered',camera:normalizeSceneCamera()});showToast('Mesa em camadas ativada. Você pode voltar à original quando quiser.');}catch(e){showToast(e.message);}}
  else if(action==='scene-camera'){const scene=getState().scene;commitSceneCamera(cameraFromAction(scene.camera,button.dataset.camera,scene.theme==='rose-layered',sceneCameraFactor(app),scene.objects));}
  else if (action === 'create-notebook') { view.modal = { type: 'notebook' }; render(); }
  else if (action === 'open-notebook') openNotebook(id);
  else if (action === 'edit-notebook') { view.modal = { type: 'notebook', id }; render(); }
  else if(action==='import-photo-tracker'){if(getNotebook(id)){view.modal={type:'photo-import',bookId:id};render();}}
  else if (action === 'create-page') { view.modal = { type: 'page', bookId: id }; render(); }
  else if (action === 'open-page') openPage(button.dataset.bookId, button.dataset.pageId);
  else if(action==='turn-page') turnPage(Number(button.dataset.delta));
  else if (action === 'toggle-decorate') { view.decorate = !view.decorate; view.roomEditor=true;view.roomMenu=false; view.selectedObjectId = null; render(); }
  else if (action === 'open-panel') openScenePanel(button.dataset.panel);
  else if (action === 'select-scene-object') {
    const scene=getState().scene,id=button.dataset.objectId,object=scene.objects[id]||scene.customObjects.find(o=>o.id===id);if(!object)return;
    view.decorate=true;view.roomEditor=true;view.panel=null;view.selectedObjectId=id;
    if(scene.theme==='rose-layered'){const factor=sceneCameraFactor(app),preset={shelf:'shelf',window:'window',wall:'board'}[id];
      store.updateScene({camera:preset?cameraFromAction(scene.camera,preset,true,factor,scene.objects):normalizeSceneCamera({...scene.camera,overview:false,x:object.x,y:object.y},true,factor)});
    }render();
  }
  else if (action === 'remove-scene-custom') {const scene=getState().scene;if(typeof window.confirm==='function'&&!window.confirm('Remover este adorno do ambiente?'))return;try{store.updateScene({customObjects:scene.customObjects.filter(o=>o.id!==button.dataset.objectId)});showToast('Adorno removido.');}catch(e){showToast(e.message);} }
  else if (action === 'toggle-object-visibility') {
    const state = getState(); const objectId = button.dataset.objectId;
    if (button.dataset.objectKind === 'custom') store.updateScene({ customObjects: state.scene.customObjects.map(item => item.id === objectId ? { ...item, visible: !item.visible } : item) });
    else if (state.scene.objects[objectId]) store.updateSceneObject(objectId, { visible: !state.scene.objects[objectId].visible });
    showToast('Visibilidade atualizada.');
  }
  else if (action === 'close-panel') { view.panel = null; render(); }
  else if (action === 'close-modal') closeModal();
  else if (action === 'open-library') openLife('reading');
  else if (action === 'add-room-object') { view.modal = { type: 'add-object' }; render(); }
  else if(action==='add-room-frame'){view.modal={type:'add-object',section:'frame'};render();}
  else if (action === 'insert-object') addCustomObject(button.dataset.emoji, button.dataset.label, button.dataset.art);
  else if(action==='arrange-scene-books'){const scene=getState().scene;store.updateScene({objects:{...scene.objects,...arrangeSceneBooks(activeScene(getState()))}});view.selectedObjectId=null;render();showToast('Cadernos organizados.');}
  else if (action === 'reset-scene') { const baseline=resetNotebookPositions(getState().scene,createBaselineScene());store.updateScene({objects:baseline}); view.selectedObjectId = null; render(); showToast('Posições restauradas.'); }
  else if(action==='open-object-editor'){const scene=getState().scene,objectId=button.dataset.objectId||view.selectedObjectId;const object=scene.objects[objectId]||scene.customObjects.find(o=>o.id===objectId);if(!object)return;view.decorate=true;view.panel=null;view.selectedObjectId=objectId;view.roomEditor=true;view.roomEditTab='selected';view.modal={type:'object-editor',objectId};render();app.querySelector('.object-studio-modal .modal-head button')?.focus?.();}
  else if (action === 'object-deselect') { view.selectedObjectId = null; render(); }
  else if (action === 'object-smaller' || action === 'object-bigger' || action === 'object-rotate' || action === 'object-hide') updateSelectedObject(action);
  else if (action === 'open-settings') { view.roomMenu=false;view.modal = { type: 'settings' }; render(); }
  else if(action==='look-legacy'){const owner=view.modal;readLegacyLocal().then(raw=>{if(view.modal!==owner)return;if(!raw){showToast('Nenhum dado da versão antiga encontrado neste aparelho.');return;}try{previewLegacyBackup(raw);}catch(e){showToast(e.message);}}).catch(e=>showToast(e.message));}
  else if(action==='confirm-legacy-import'){const result=view.modal?.result;if(!result?.notebook)return;try{const added=store.addNotebook(result.notebook,nextNotebookPlacement(activeScene(getState())));view.modal=null;openNotebook(added.id);showToast('Caderno antigo importado sem substituir seus registros.');}catch(e){showToast(e.message);}}
  else if(action==='export-life-calendar'){try{const kind=button.dataset.calendarKind,result=exportLifeCalendar(getState().life.board,kind);if(!result.count){showToast('Nenhuma data futura cadastrada para exportar.');return;}const mode=downloadText('tracker-'+(kind==='birthdays'?'aniversarios':'lembretes')+'.ics',result.text,'text/calendar;charset=utf-8');showToast(mode==='native'?'Escolha onde guardar a agenda no Android.':'Agenda exportada. Importe e confira os avisos no calendário escolhido.');}catch(e){showToast(e.message);}}
  else if(action==='export-backup'){view.roomMenu=false;view.modal={type:'backup-export'};render();}
  else if(action==='export-plain-backup'){try{const mode=downloadText(`tracker-mesa-viva-backup-${new Date().toISOString().slice(0,10)}.json`,store.exportJSON());closeModal();showToast(mode==='native'?'Escolha onde salvar o backup no Android.':'Backup comum exportado.');}catch(e){showToast(e.message);}}
  else if (action === 'import-backup') { document.querySelector('#backup-file')?.click(); }
  else if (action === 'delete-notebook') { const book = getNotebook(id); if (book && window.confirm(`Excluir o caderno \"${book.title}\" e suas páginas?`)) { store.deleteNotebook(id); view.modal = null; view.route = 'notebooks'; view.notebookId = null; render(); showToast('Caderno excluído.'); } }
  else if (action === 'show-toast') showToast(button.dataset.message || 'Em desenvolvimento.');
  else if (action === 'open-tracker') { const book = getNotebook('book-habits'); const page = book?.pages[0]; if (page) openPage(book.id, page.id); else showToast('Crie um tracker para começar.'); }
  else if (action === 'set-tone') { store.updateScene({ tone: button.dataset.tone }); view.panel = null; render(); showToast('Atmosfera atualizada.'); }
  else if (action === 'edit-tracker-entry') { view.modal = { type: 'tracker-entry', bookId: view.notebookId, pageId: view.pageId, date: button.dataset.date }; render(); }
  else if (action === 'edit-tracker-settings') { view.modal = { type: 'tracker-settings', bookId: view.notebookId, pageId: view.pageId }; render(); }
  else if (action === 'tracker-year') {
    const book = getNotebook(view.notebookId); const page = getPage(book, view.pageId);
    if (page?.tracker) { store.updateTrackerDefinition(book.id, page.id, { ...page.tracker, year: Number(page.tracker.year) + Number(button.dataset.delta) }); render(); }
  }
  else if (action === 'clear-tracker-entry') {
    store.setTrackerEntry(button.dataset.bookId, button.dataset.pageId, button.dataset.date, {});
    view.modal = null; render(); showToast('Registro removido.');
  }
}

function createBaselineScene() {
  const current = getState();
  return {
    diary: { id: 'diary', type: 'notebook', notebookId: 'book-diary', x: 31, y: current.scene.theme==='classic'?58:76, scale: 1, rotation: -7, visible: true },
    habits: { id: 'habits', type: 'notebook', notebookId: 'book-habits', x: 45, y: current.scene.theme==='classic'?56:74, scale: 1, rotation: 2, visible: true },
    finances: { id: 'finances', type: 'notebook', notebookId: 'book-finances', x: 59, y: current.scene.theme==='classic'?58:76, scale: 1, rotation: 6, visible: true },
    reading: { id: 'reading', type: 'notebook', notebookId: 'book-reading', x: 73, y: current.scene.theme==='classic'?56:74, scale: 1, rotation: 11, visible: true },
    window: { ...current.scene.objects.window, id: 'window', type: 'hotspot', x: 80, y: 31, scale: 1, rotation: 0, visible: true },
    shelf: { ...current.scene.objects.shelf, id: 'shelf', type: 'hotspot', x: 14, y: 34, scale: 1, rotation: 0, visible: true },
    wall: { ...current.scene.objects.wall, id: 'wall', type: 'hotspot', x: 47, y: 18, scale: 1, rotation: 0, visible: true },
    plant: { ...current.scene.objects.plant, id: 'plant', type: 'hotspot', x: 87, y: 56, scale: 1, rotation: 0, visible: true, art:safePlantArt(current.scene.objects.plant?.art) },
    clock: { ...current.scene.objects.clock, id: 'clock', type: 'hotspot', x: 68, y: 17, scale: 1, rotation: 0, visible: true },
    ...Object.fromEntries(Object.entries(current.scene.objects).filter(([key, object]) => !['diary','habits','finances','reading','window','shelf','wall','plant','clock'].includes(key) && object.type === 'notebook'))
  };
}

function updateSelectedObject(action) {
  const state = getState(); const id = view.selectedObjectId;
  const object = state.scene.objects[id] || state.scene.customObjects.find(item => item.id === id);
  if (!object) return;
  const {min,max}=object.type==='custom'?roomObjectScaleBounds(object):{min:.65,max:1.5};
  const step=object.type==='custom'&&object.image?Math.max(.08,object.scale*.12):.08;
  const patch = action === 'object-smaller' ? { scale: Math.max(min, object.scale - step) }
    : action === 'object-bigger' ? { scale: Math.min(max, object.scale + step) }
    : action === 'object-rotate' ? { rotation: ((object.rotation + 8 + 360) % 360) }
    : { visible: false };
  if (object.type === 'custom') {
    store.updateScene({ customObjects: state.scene.customObjects.map(item => item.id === id ? { ...item, ...patch } : item) });
  } else store.updateSceneObject(id, patch);
  if (action === 'object-hide') view.selectedObjectId = null;
  render();
}

app.addEventListener('keydown',event=>{if(event.key==='Escape'&&view.roomMenu&&!view.modal&&!view.themeOnboarding){event.preventDefault();view.roomMenu=false;render();app.querySelector('.room-menu-trigger')?.focus?.();}});
app.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button) {
    // Clicking the modal backdrop closes it; clicks inside the dialog must remain interactive.
    if (button.classList.contains('modal-backdrop') && event.target !== button) return;
    event.preventDefault(); try{handleAction(button);}catch(error){showToast(error.message||'Não foi possível salvar a alteração. Seus registros estão preservados.');} return;
  }
  const object = event.target.closest('[data-scene-object]');
  if (object && !view.decorate) {
    const kind = object.dataset.objectKind;
    if (kind === 'notebook') openNotebook(object.dataset.notebookId);
    else if (kind === 'custom') showToast('Elemento decorativo. Ative o modo decorar para reorganizá-lo.');
    else openScenePanel(object.dataset.sceneObject);
  }
});

app.addEventListener('submit',async event=>{
  const backupForm=event.target;
  if(!['backup-encrypt-form','backup-decrypt-form'].includes(backupForm?.id))return;
  event.preventDefault();const owner=view.modal;if(!owner)return;
  const fd=new FormData(backupForm),password=String(fd.get('password')||''),status=backupForm.querySelector('[data-backup-status]'),button=backupForm.querySelector('button[type=submit]');
  if(backupForm.id==='backup-encrypt-form'&&password!==fd.get('confirmation')){status.textContent='As duas senhas não coincidem.';return;}
  button.disabled=true;status.textContent=backupForm.id==='backup-encrypt-form'?'Protegendo o backup neste aparelho…':'Abrindo e verificando o arquivo…';
  try{
    if(backupForm.id==='backup-encrypt-form'){
      const envelope=await encryptBackup(store.exportJSON(),password);
      if(view.modal!==owner)return;
      const mode=downloadText(`tracker-protegido-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(envelope,null,2));closeModal();showToast(mode==='native'?'Escolha onde salvar o arquivo protegido no Android.':'Backup protegido exportado.');
    }else{
      const plaintext=await decryptBackup(owner.envelope,password);if(view.modal!==owner)return;
      const parsed=JSON.parse(plaintext);if(!Array.isArray(parsed?.notebooks)||!parsed.scene||typeof parsed.scene!=='object'||Array.isArray(parsed.scene))throw Error('O arquivo aberto não é um backup válido do Tracker.');
      if(typeof window.confirm==='function'&&!window.confirm('Substituir os dados desta versão pelo backup aberto?')){status.textContent='Restauração cancelada. Seus dados não mudaram.';return;}
      store.importJSON(plaintext);view.modal=null;render();showToast('Backup protegido restaurado.');
    }
  }catch(error){if(view.modal===owner)status.textContent=error.message||'Não foi possível concluir. Seus registros foram preservados.';else showToast(error.message||'Não foi possível concluir.');}
  finally{backupForm.reset();button.disabled=false;}
});

app.addEventListener('submit', (event) => {
  if (event.target.id === 'notebook-form') {
    event.preventDefault(); const form = new FormData(event.target); const id = event.target.dataset.id;
    const data = { title: form.get('title'), subtitle: form.get('subtitle'), category: form.get('category'), emoji: form.get('emoji'), ...coverFromForm(form), coverStyle: form.get('coverStyle') || 'linen', styleKit:normalizeNotebookKit(form.get('styleKit'),null),kind:form.get('bookKind')||'free' };
    try { if (id) { store.updateNotebook(id, data); showToast('Caderno atualizado.'); }
    else { store.addNotebook({...data,initialCount:form.get('initialCount')??0,initialReferenceDate:form.get('initialReferenceDate')||''},nextNotebookPlacement(activeScene(getState())));showToast('Novo caderno criado.'); } } catch(error){showToast(error.message||'Não foi possível salvar a capa.');return;}
    view.modal = null; render();
  }
  if (event.target.id === 'page-form') {
    event.preventDefault(); const form = new FormData(event.target); const bookId = event.target.dataset.bookId;
    let pages;try{pages=store.addPages(bookId,{title:form.get('title'),type:form.get('type'),symbol:form.get('pageSymbol'),subtitle:typeMeta[form.get('type')]?.desc||'',topic:form.get('pageTopic'),writtenDate:form.get('writtenDate'),referenceDate:form.get('referenceDate')},form.get('pageCount')||1);}catch(e){showToast(e.message);return;}
    view.modal=null;openPage(bookId,pages[0].id);showToast(pages.length===1?'Página criada.':pages.length+' folhas criadas.');
  }
  if (event.target.id === 'tracker-entry-form') {
    event.preventDefault(); const form = new FormData(event.target);
    try{store.setTrackerEntry(event.target.dataset.bookId, event.target.dataset.pageId, event.target.dataset.date, {
      ...(event.target.dataset.choicesChanged === 'true' ? { legendIds: form.getAll('legendIds') } : {}), ...(form.has('value') ? { value: form.get('value') } : {}), note: form.get('note')
    });}catch(error){showToast(error.message||'Não foi possível salvar o registro.');return;}
    view.modal = null; render(); showToast('Registro salvo neste aparelho.');
  }
  if (event.target.id === 'tracker-settings-form') {
    event.preventDefault(); const form = new FormData(event.target);
    const legends = Array.from({ length: MAX_TRACKER_LEGENDS, LEGEND_DISPLAYS }, (_, index) => ({
      id: form.get(`legendId${index}`) || `legend-${index + 1}`, label: form.get(`legendLabel${index}`), emoji: form.get(`legendEmoji${index}`), color: form.get(`legendColor${index}`), display: form.get(`legendDisplay${index}`), symbolColor: form.get(`legendSymbolColor${index}`), tintSymbol: form.get(`legendNative${index}`)!=='yes'
    })).filter(item => String(item.label || '').trim());
    if (!legends.length) { showToast('Adicione pelo menos uma legenda.'); return; }
    const book = getNotebook(event.target.dataset.bookId); const page = getPage(book, event.target.dataset.pageId);
    try{store.updateTrackerDefinition(book.id, page.id, {
      year: Number(form.get('year')), allowMultiple: form.get('allowMultiple') === 'yes', legends,
      numericField: { enabled: form.get('numericEnabled') === 'yes', label: form.get('numericLabel'), unit: form.get('numericUnit') }
    });}catch(error){showToast(error.message||'Não foi possível salvar a personalização.');return;}
    view.modal = null; render(); showToast('Tracker personalizado.');
  }
});

app.addEventListener('change', async (event) => {
  const target = event.target;
  if(target.matches?.('[data-scene-plant]')){try{store.updateSceneObject('plant',{art:safePlantArt(target.value)});showToast('Planta atualizada.');}catch(e){showToast(e.message);}return;}
  if(target.dataset?.sceneOption){const patch=sceneOptionPatch(target.dataset.sceneOption,target.value);if(patch){store.updateScene(patch);showToast('Ambiente atualizado.');}return;}
  if (target.name === 'legendIds' && target.form?.id === 'tracker-entry-form') target.form.dataset.choicesChanged = 'true';
  if(target.id==='backup-file'&&target.files?.[0]){
    const file=target.files[0];target.value='';
    try{
      if(file.size>MAX_ENCRYPTED_BACKUP_BYTES)throw Error('O arquivo de backup é grande demais.');
      const text=await file.text(),parsed=JSON.parse(text);
      if(isEncryptedBackup(parsed)){const envelope=validateEncryptedBackup(parsed);view.modal={type:'backup-decrypt',envelope};render();return;}
      if(isLegacyTrackerBackup(parsed)){previewLegacyBackup(parsed);return;}
      if(!Array.isArray(parsed?.notebooks)||!parsed.scene||typeof parsed.scene!=='object'||Array.isArray(parsed.scene)||parsed.ciphertext||parsed.kdf)throw Error('Arquivo de backup inválido.');
      if(typeof window.confirm==='function'&&!window.confirm('Substituir os dados desta versão pelo backup escolhido? A versão estável não será alterada.'))return;
      store.importJSON(text);showToast('Backup restaurado com sucesso.');
    }catch(error){showToast(error.message||'Não foi possível restaurar o backup.');}
    return;
  }
  if(target.id==='setting-reduce-motion'){try{store.updatePreferences({reduceMotion:target.checked});showToast('Preferência de movimento atualizada.');}catch(e){showToast(e.message);}return;}
  if(target.id==='setting-theme'){
    try{store.updateScene({theme:['rose','rose-layered','classic'].includes(target.value)?target.value:'rose'});showToast('Estilo da mesa atualizado.');}catch(e){showToast(e.message);}return;
  }
  if(target.form?.id==='notebook-form')return;
  if (target.id === 'setting-tone' || target.id === 'setting-wood' || target.id === 'setting-wall') {
    const state = getState();
    store.updateScene({ tone: target.id === 'setting-tone' ? target.value : state.scene.tone, wood: target.id === 'setting-wood' ? target.value : state.scene.wood, wall: target.id === 'setting-wall' ? target.value : state.scene.wall });
    showToast('Ambiente atualizado.');
  }
});

const diaryPending=new Map();
function flushDiaryEntry(key){
 const pending=diaryPending.get(key);if(!pending)return;
 clearTimeout(pending.timer);const prior=view.quietLifeUpdate;view.quietLifeUpdate=true;
 try{store.setPageBody(pending.bookId,pending.pageId,pending.body);diaryPending.delete(key);
 const note=document.querySelector('.diary-save-note');if(note&&view.notebookId===pending.bookId&&view.pageId===pending.pageId)note.textContent='Salvo automaticamente neste aparelho.';
 }catch(error){showToast(error.message||'Não foi possível salvar este texto.');}finally{view.quietLifeUpdate=prior;}
}
function flushDiaryPending(){for(const key of diaryPending.keys())flushDiaryEntry(key);}
app.addEventListener('input',event=>{
 if(!event.target.matches('[data-diary-text]'))return;
 const bookId=view.notebookId,pageId=view.pageId,key=bookId+':'+pageId;
 clearTimeout(diaryPending.get(key)?.timer);
 const pending={bookId,pageId,body:event.target.value,timer:null};pending.timer=setTimeout(()=>flushDiaryEntry(key),400);diaryPending.set(key,pending);
});
app.addEventListener('click',event=>{if(diaryPending.size&&!event.target.closest('[data-diary-text]'))flushDiaryPending();},true);
window.addEventListener('pagehide',flushDiaryPending);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)flushDiaryPending();});
attachNotebookPages(app,{getState,getNotebook,store,view,render,openPage,showToast});

attachCoverAtelier(app,{getAssets:()=>getState().life?.assets,saveLibraryAsset});
function updateLife(section,next,{quiet=false}={}){
 const background=quiet||section==='weather'&&(!!view.modal||view.isDragging||(view.route!=='desk'&&!(view.route==='life'&&view.lifeTab==='weather')));
 view.quietLifeUpdate=background;try{return store.updateLife(section,next);}finally{view.quietLifeUpdate=false;}
}
async function saveLibraryAsset(src,{name,kind='image',quiet=false}={}){
 const prepared=await prepareAssetImage(src,{cutout:false});
 const current=normalizeAssets(getState().life?.assets);
 if(current.items.some(a=>a.src===prepared.src&&a.kind===kind))return;
 updateLife('assets',putAsset(current,{...prepared,name:String(name||'Meu elemento').slice(0,80),kind}),{quiet});
}
const lifeContext={getState,updateLife,render,showToast};
if(typeof app.querySelector==='function')attachPhotoImport(app,{getState,showToast,closeModal,createImportedTracker(bookId,payload){const page=store.createImportedTracker(bookId,payload);view.modal=null;openPage(bookId,page.id);return page;}});
attachDrawing(app,{...lifeContext,saveDrawing(asset){const current=normalizeAssets(getState().life?.assets);return updateLife('assets',putAsset(current,{...asset,kind:'sticker',tags:['desenho']}),{quiet:true});}});
attachAssets(app,lifeContext);attachBoard(app,lifeContext);attachFinance(app,lifeContext);attachCycle(app,lifeContext);attachPersonal(app,lifeContext);
if(typeof app.querySelector==='function')attachWeather(app,lifeContext);
let homeDate=new Date().toDateString();
if(typeof app.querySelector==='function'){
 const refreshDay=()=>{const date=new Date().toDateString();if(homeDate!==date&&!view.modal&&!view.isDragging&&!document.activeElement?.matches?.('input,select,textarea,[contenteditable]')){homeDate=date;if(['desk','life'].includes(view.route))render();}};
 window.addEventListener('focus',refreshDay);window.addEventListener('resize',()=>fitJournalToViewport(app));window.visualViewport?.addEventListener('resize',()=>fitJournalToViewport(app));setInterval(refreshDay,60000);
}

const handleJournalAction = createJournalEditor(app,{store,getPage,getNotebook,view,render,showToast,saveLibraryAsset});

attachScenePointerInteractions(app, { store, getState, getNotebook, view, showToast, render });
attachSceneTransformHandles(app,{store,getState,view,showToast,render});
attachSceneCamera(app,{store,getState,view,render,commitCamera:commitSceneCamera});
window.addEventListener('resize',()=>{if(view.route==='desk')applyCameraToView(app,getState().scene.camera,true,getState().scene.objects);});
attachCatalogControls(app);attachBookPlacement(app,{store,getState,view,render,showToast,openNotebook});attachRoomRaster(app);attachThemeOnboarding(app,{store,getState,view,render,showToast});attachFixtureStyles(app,{store,getState,view,render,showToast});attachAmbientMotion(app);attachRoomAssets(app,{getState,updateScene:patch=>store.updateScene(patch),view,render,showToast});attachObjectEditor(app,{store,getState,view,render,showToast});

attachPageTurnGestures(app,{canTurn:d=>Boolean(pageTurnTarget(d)),turn:turnPage});

window.addEventListener('keydown', (event) => {
  if(['ArrowLeft','ArrowRight'].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.target?.matches?.('input,textarea,select,button,[contenteditable=true]')){
    if(turnPage(event.key==='ArrowRight'?1:-1)){event.preventDefault();return;}
  }
  if (event.key === 'Escape') { if (view.modal) closeModal(); else if (view.panel) { view.panel = null; render(); } else if (view.decorate) { view.decorate = false; view.selectedObjectId = null; render(); } else if(view.roomFocus){view.roomFocus=false;render();app.querySelector('.room-menu-trigger')?.focus?.();} }
});

store.subscribe(() => {
  // Do not replace the focused journal textarea while a debounced local save is running.
  if (!view.isDragging && !view.quietLifeUpdate && !document.activeElement?.matches('[data-diary-text]')) render();
});

render();




// Cache only the production app shell, never private data or weather requests.
if(import.meta.env?.PROD&&!nativeBridge()&&typeof navigator!=='undefined'&&'serviceWorker' in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}),{once:true});
}

// The future native wrapper may call this on Android Back; return false on the desk.
if(nativeBridge())globalThis.TrackerUIBack=()=>{
 if(view.modal){closeModal();return true;}
 if(view.panel){view.panel=null;render();return true;}
 if(view.decorate){view.decorate=false;view.selectedObjectId=null;render();return true;}
 if(view.route==='page'&&view.notebookId){openNotebook(view.notebookId);return true;}
 if(view.route==='notebook'){navigate('notebooks');return true;}
 if(view.route!=='desk'){navigate('desk');return true;}
 return false;
};
