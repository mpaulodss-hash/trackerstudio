import { icon, escapeHtml } from '../ui/icons.js';
import { formatLongDate } from '../core/date.js';
import {renderSceneTools,sceneBookDepth} from './scene-effects.js';
import { renderRoseBook } from '../ui/notebook-art.js';

export const HOTSPOT_META = {
  window: { label: 'Janela', icon: 'cloudSun', helper: 'Clima e paisagem' },
  shelf: { label: 'Estante', icon: 'library', helper: 'Sua biblioteca' },
  wall: { label: 'Parede', icon: 'image', helper: 'Fotos e inspirações' },
  plant: { label: 'Decoração', icon: 'leaf', helper: 'Objetos do ambiente' },
  clock: { label: 'Calendário', icon: 'calendar', helper: 'Datas e compromissos' }
};

function objectPosition(object) {
  return `left:${object.x}%;top:${object.y}%;transform:translate(-50%,-50%) rotate(${object.rotation || 0}deg) scale(${object.scale || 1});`;
}

function renderBookObject(book, object, selected = false, rose = false) {
  if(rose)return '<button class="scene-object notebook-object rose-scene-book '+(selected?'is-selected':'')+'" data-scene-object="'+escapeHtml(object.id)+'" data-object-kind="notebook" data-notebook-id="'+escapeHtml(book.id)+'" style="'+objectPosition(object)+sceneBookDepth(object)+'" aria-label="Abrir caderno '+escapeHtml(book.title)+'" title="'+escapeHtml(book.title)+'">'+renderRoseBook(book)+'<span class="notebook-name">'+escapeHtml(book.title)+'</span></button>';
  return `<button class="scene-object notebook-object ${selected ? 'is-selected' : ''}" data-scene-object="${escapeHtml(object.id)}" data-object-kind="notebook" data-notebook-id="${escapeHtml(book.id)}" style="${objectPosition(object)}--cover:${escapeHtml(book.cover)}" aria-label="Abrir caderno ${escapeHtml(book.title)}" title="${escapeHtml(book.title)}">
    <span class="notebook-pages"></span>
    <span class="notebook-face book-cover--${escapeHtml(book.coverStyle)}"><span class="notebook-motif">${escapeHtml(book.emoji)}</span><strong>${escapeHtml(book.title)}</strong><small>${escapeHtml(book.category)}</small><i class="notebook-elastic"></i></span>
    <span class="notebook-name">${escapeHtml(book.title)}</span>
  </button>`;
}

const propArt = {
  window: `<svg viewBox="0 0 260 210" role="img" aria-label="Janela com vista para o jardim"><ellipse cx="130" cy="196" rx="118" ry="9" fill="#665D4E" opacity=".14"/><rect x="8" y="7" width="244" height="177" rx="9" fill="#9A866B"/><rect x="17" y="16" width="226" height="158" rx="4" fill="#F7F3E9"/><rect x="24" y="23" width="212" height="144" fill="#DCE8E4"/><circle cx="191" cy="55" r="17" fill="#E5C997"/><path d="M24 116c29-25 53-28 79-8 23-28 58-22 74-5 18-14 42-9 59 4v60H24v-51Z" fill="#B2C4AE"/><path d="M24 139c43-28 67-17 97-2 34-24 78-14 115 3v27H24v-28Z" fill="#8FA58B"/><path d="M119 23v144M24 93h212" stroke="#F8F5EC" stroke-width="9"/><path d="M119 23v144M24 93h212" stroke="#9B8B73" stroke-opacity=".65" stroke-width="2"/><rect x="0" y="177" width="260" height="12" rx="5" fill="#B79D7C"/><path d="M20 188h220" stroke="#8D785F" stroke-opacity=".35" stroke-width="3"/></svg>`,
  shelf: `<svg viewBox="0 0 280 340" role="img" aria-label="Estante com livros e objetos"><ellipse cx="140" cy="326" rx="128" ry="10" fill="#514636" opacity=".15"/><rect x="18" y="8" width="244" height="315" rx="9" fill="#A88F6F"/><rect x="30" y="19" width="220" height="293" rx="4" fill="#D7C7AD"/><rect x="30" y="108" width="220" height="10" rx="3" fill="#9E8464"/><rect x="30" y="207" width="220" height="10" rx="3" fill="#9E8464"/><rect x="30" y="302" width="220" height="10" rx="3" fill="#92795D"/><rect x="43" y="46" width="27" height="60" rx="3" fill="#899A86"/><rect x="74" y="34" width="25" height="72" rx="3" fill="#C6A48C"/><rect x="103" y="51" width="20" height="55" rx="3" fill="#A8B0B5"/><rect x="128" y="39" width="29" height="67" rx="3" fill="#C8B99A"/><rect x="163" y="45" width="23" height="61" rx="3" fill="#8F9D91"/><rect x="191" y="29" width="39" height="77" rx="3" fill="#B58D83"/><path d="M55 47v48m31-54v59m30-42v42m28-54v53m31-48v48m29-61v60" stroke="#F8F0E3" stroke-opacity=".32" stroke-width="2"/><rect x="43" y="129" width="43" height="77" rx="3" fill="#B6A58A"/><rect x="91" y="143" width="27" height="63" rx="3" fill="#9AA88E"/><rect x="123" y="132" width="36" height="74" rx="3" fill="#C58F83"/><rect x="165" y="149" width="26" height="57" rx="3" fill="#A6B2B4"/><rect x="197" y="137" width="34" height="69" rx="3" fill="#D1B58F"/><path d="M45 136h39m-39 8h39m-39 8h39m83-2h24m-24 8h24" stroke="#F6F0E7" stroke-opacity=".32" stroke-width="2"/><path d="M67 27c-3-12 4-17 12-20 2 10-1 16-12 20Zm-5 5c-11-8-18-6-23 2 9 6 17 5 23-2Z" fill="#80937D"/><path d="M65 31c-2 10-4 13-8 16" stroke="#71836E" stroke-width="2"/><path d="M203 280c-1-22 3-33 13-46m-13 34c-14-20-24-21-33-12 8 16 19 20 33 12Zm12-14c6-19 17-25 29-17-2 17-12 24-29 17Z" stroke="#758A73" stroke-width="4" stroke-linecap="round" fill="#9DAF98"/><path d="M187 280h55l-7 27h-41l-7-27Z" fill="#B67F6E"/><path d="M190 286h49" stroke="#D7B2A0" stroke-width="3"/></svg>`,
  wall: `<svg viewBox="0 0 260 180" role="img" aria-label="Quadros e fotografias na parede"><ellipse cx="130" cy="169" rx="118" ry="6" fill="#554A3A" opacity=".10"/><g transform="rotate(-4 76 82)"><rect x="9" y="12" width="126" height="146" rx="4" fill="#A28D70"/><rect x="16" y="19" width="112" height="132" fill="#F8F5EC"/><rect x="23" y="26" width="98" height="85" fill="#D9E3DD"/><circle cx="92" cy="45" r="12" fill="#DDBE8A"/><path d="M23 90c23-24 37-18 50-2 13-22 29-18 48-2v25H23V90Z" fill="#9EAE9B"/><path d="M23 101c28-17 53-12 98-2v12H23v-10Z" fill="#879A87"/><path d="M43 131h57" stroke="#D4CBB9" stroke-width="3"/></g><g transform="rotate(4 186 81)"><rect x="142" y="4" width="109" height="151" rx="4" fill="#B59D7D"/><rect x="149" y="11" width="95" height="137" fill="#F9F6EE"/><rect x="156" y="18" width="81" height="96" fill="#E9E4D7"/><path d="M195 99c-2-28-5-39-20-59m20 59c-2-25 9-43 25-57m-25 57c-13-16-23-17-30-10m30 10c11-20 22-22 32-13" stroke="#778B73" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M178 44c-10 0-14-9-8-15 8 0 12 6 8 15Zm16 0c1-11 8-15 15-12 0 8-7 14-15 12Zm-27 36c-10-2-12-10-5-15 9 2 11 8 5 15Zm47-4c5-10 13-11 18-5-4 9-11 11-18 5Z" fill="#9CAC92"/><path d="M166 130h59" stroke="#D4CBB9" stroke-width="3"/></g></svg>`,
  plant: `<svg viewBox="0 0 170 240" role="img" aria-label="Planta em vaso"><ellipse cx="85" cy="226" rx="72" ry="8" fill="#4D493C" opacity=".14"/><path d="M84 184c-1-43-4-83-17-122m17 122c-2-55 15-92 34-120m-34 120c-12-48-34-71-52-75m52 75c14-45 38-56 56-53" stroke="#6D826B" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M66 74C31 75 23 48 39 27c25 2 39 23 27 47Zm40-16c-2-35 22-51 44-39 2 26-17 42-44 39ZM45 122C14 109 11 83 29 67c25 9 34 33 16 55Zm76-17c11-31 36-35 52-17-9 24-31 34-52 17Z" fill="#8FA58B" stroke="#6E846D" stroke-width="2"/><path d="M84 48C68 17 83 2 101 9c13 19 5 34-17 39Z" fill="#A5B69D" stroke="#778C74" stroke-width="2"/><path d="M40 185h91l-11 42H51l-11-42Z" fill="#B78F79"/><path d="M36 183h99v14H36z" rx="4" fill="#C8A18A"/><path d="M52 207h66" stroke="#DDBBA7" stroke-width="3" opacity=".7"/></svg>`,
  clock: `<svg viewBox="0 0 170 170" role="img" aria-label="Relógio de parede"><circle cx="85" cy="88" r="76" fill="#695E4F" opacity=".12"/><circle cx="85" cy="81" r="72" fill="#A18F75"/><circle cx="85" cy="81" r="64" fill="#F7F3E9"/><circle cx="85" cy="81" r="56" fill="#FCFAF3" stroke="#D9D2C3" stroke-width="1.5"/><g stroke="#8B907E" stroke-width="2.5" stroke-linecap="round"><path d="M85 32v8m0 82v8M36 81h8m82 0h8M50 46l6 6m58 58 6 6M120 46l-6 6M56 110l-6 6"/></g><path d="M85 81V49" stroke="#63725F" stroke-width="4" stroke-linecap="round"/><path d="M85 81l24 15" stroke="#9A7E68" stroke-width="4" stroke-linecap="round"/><circle cx="85" cy="81" r="5" fill="#9A7E68"/><path d="M85 17v6" stroke="#EDE4D5" stroke-width="2"/></svg>`
};

function renderHotspot(id, object, decorate, selected = false, rose = false) {
  const meta = HOTSPOT_META[id];
  if (!meta || !object?.visible) return '';
  if(rose&&decorate)return '';
  return `<button class="scene-object scene-hotspot prop-${id} ${rose ? 'is-embedded' : ''} ${decorate ? 'is-editable' : ''} ${selected ? 'is-selected' : ''}" data-scene-object="${id}" data-object-kind="hotspot" style="${objectPosition(object)}" aria-label="Abrir ${meta.label}" title="${meta.label}">
    <span class="prop-art">${propArt[id]}</span>
    <span class="hotspot-label">${meta.label}</span>
  </button>`;
}

function renderCustomObject(object, selected = false) {
  if (!object.visible) return '';
  const art=['rose-bow','rose-floral'].includes(object.art)?'<img src="./assets/'+object.art+'.svg" alt="" draggable="false">':escapeHtml(object.emoji||'✿');
  return `<button class="scene-object custom-scene-object ${selected ? 'is-selected' : ''}" data-scene-object="${escapeHtml(object.id)}" data-object-kind="custom" style="${objectPosition(object)}" aria-label="${escapeHtml(object.label)}" title="${escapeHtml(object.label)}"><span class="custom-object-art">${art}</span><small>${escapeHtml(object.label)}</small></button>`;
}

export function renderScene(state, view, getNotebook) {
  const objects = state.scene.objects;
  const rose = state.scene.theme !== 'classic';
  const bookObjects = state.notebooks.map(book => {
    const object = Object.values(objects).find(item => item.notebookId === book.id);
    return object && object.visible ? renderBookObject(book, object, view.selectedObjectId === object.id, rose) : '';
  }).join('');
  const hotspots = Object.entries(HOTSPOT_META).map(([id]) => renderHotspot(id, objects[id], view.decorate, view.selectedObjectId === id, rose)).join('');
  const custom = state.scene.customObjects.map(object => renderCustomObject(object, view.selectedObjectId === object.id)).join('');
  const selected = view.selectedObjectId ? (objects[view.selectedObjectId] || state.scene.customObjects.find(object => object.id === view.selectedObjectId)) : null;
  const selectedLabel = selected?.notebookId ? getNotebook(selected.notebookId)?.title : HOTSPOT_META[view.selectedObjectId]?.label || state.scene.customObjects.find(item => item.id === view.selectedObjectId)?.label || 'Objeto';
  return `<section class="room-card" aria-label="Mesa virtual">
    <div class="room-toolbar">
      <div class="room-breadcrumb"><span class="room-kicker">SEU ESPAÇO</span><span class="room-dot"></span><span class="room-date">${formatLongDate()}</span></div>
      <div class="room-actions"><span class="save-indicator"><i></i> Salvo neste aparelho</span><button class="button ${view.decorate ? 'button-dark' : 'button-soft'} button-small" data-action="toggle-decorate">${icon('edit', 15)} ${view.decorate ? 'Concluir' : 'Decorar mesa'}</button><button class="button button-soft button-small" data-action="create-notebook">+ Caderno</button></div>
    </div>
    <div class="scene-stage ${rose?'scene-theme-rose':'scene-theme-classic'} tone-${escapeHtml(state.scene.tone)} wall-${escapeHtml(state.scene.wall)} wood-${escapeHtml(state.scene.wood)} ${view.decorate ? 'is-decorating' : ''}" id="scene-stage" aria-label="Cenário interativo da mesa">
      <div class="scene-photo" ${rose?'style="background-image:url(./assets/rose-room.webp)"':''} role="img" aria-label="Mesa de trabalho iluminada, com estante, janela e decoração minimalista"></div>
      ${rose?'<div class="scene-material-wall" style="background-image:url(./assets/rose-room.webp)" aria-hidden="true"></div><div class="scene-material-wood" style="background-image:url(./assets/rose-room.webp)" aria-hidden="true"></div>':''}
      <div class="scene-soft-overlay"></div>
      <div class="scene-greeting"><span class="greeting-overline">UM ESPAÇO PARA VOCÊ</span><strong>Que bom ter você aqui.</strong><small>Um passo de cada vez.</small></div>
      <button class="scene-weather" data-action="open-panel" data-panel="window"><span class="weather-symbol">☀</span><span><strong>26°</strong><small>Ensolarado</small></span></button>
      ${hotspots}${bookObjects}${custom}
      ${view.decorate ? '<div class="scene-edit-hint">Arraste os objetos para reorganizar a mesa</div>' : '<div class="scene-tap-hint">Toque em um objeto para explorar <span>↗</span></div>'}
      ${view.decorate && view.selectedObjectId ? `<div class="selection-toolbar" id="selection-toolbar"><strong>${escapeHtml(selectedLabel)}</strong><button data-action="object-smaller" aria-label="Diminuir objeto">−</button><button data-action="object-bigger" aria-label="Aumentar objeto">+</button><button data-action="object-rotate" aria-label="Girar objeto">${icon('rotate', 14)}</button><button data-action="object-hide" aria-label="Ocultar objeto">${icon('close', 14)}</button><button data-action="object-deselect" aria-label="Desselecionar">${icon('check', 14)}</button></div>` : ''}
    </div>
    ${view.decorate ? `<div class="decoration-dock"><div><strong>Modo de decoração</strong><small>${rose?'Mova seus cadernos e objetos. A arquitetura pertence ao cenário Rosé.':'Personalize a posição do que aparece na sua mesa.'}</small></div><div class="dock-actions"><button class="button button-ghost button-small" data-action="add-room-object">${icon('plus', 15)} Adicionar objeto</button><button class="button button-ghost button-small" data-action="open-panel" data-panel="objects">${icon('layers', 15)} Elementos</button><button class="button button-ghost button-small" data-action="reset-scene">Restaurar posição</button></div></div>` : ''}
    ${view.decorate ? renderSceneTools(state.scene) : ''}
  </section>
  <section class="below-room-grid">
    <article class="content-card today-card"><div class="card-heading"><div><span class="eyebrow">PEQUENOS REGISTROS</span><h2>Seu dia, até aqui</h2></div><button class="text-action" data-action="navigate" data-route="notebooks">Ver cadernos ${icon('arrow', 13)}</button></div>
      <div class="today-trackers">${state.sampleData.trackers.map(item => `<button class="today-tracker" data-action="open-tracker" data-tracker="${escapeHtml(item.id)}"><span class="tracker-dot" style="--dot:${escapeHtml(item.color)}">${escapeHtml(item.emoji)}</span><span class="tracker-label">${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></button>`).join('')}</div>
    </article>
    <article class="content-card agenda-card"><div class="card-heading"><div><span class="eyebrow">NA SUA AGENDA</span><h2>Próximos momentos</h2></div><button class="icon-plain" data-action="open-panel" data-panel="clock" aria-label="Abrir calendário">${icon('calendar', 18)}</button></div>
      <div class="agenda-list">${state.sampleData.upcoming.map(item => `<div class="agenda-item"><span class="agenda-pin" style="--pin:${escapeHtml(item.color)}"></span><span class="agenda-date">${escapeHtml(item.date)}</span><strong>${escapeHtml(item.title)}</strong></div>`).join('')}</div>
    </article>
  </section>`;
}

