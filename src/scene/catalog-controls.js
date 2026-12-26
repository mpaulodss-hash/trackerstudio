import {escapeHtml as esc,icon} from '../ui/icons.js';

export function catalogKey(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
export function catalogItemMatches(item,{category='all',query=''}={}){
  const key=catalogKey(query);
  return (category==='all'||category===item.category)&&(!key||catalogKey([item.label,item.category,item.art,item.kit,item.emoji].join(' ')).includes(key));
}
export function renderCatalogControls(categories,total){
  return '<div class="decor-catalog-toolbar"><label class="decor-search">'+icon('search',17)+'<input type="search" data-decor-search placeholder="Buscar plantas, livros, enfeites…" aria-label="Buscar objeto"></label><div class="decor-category-list" role="group" aria-label="Filtrar coleção"><button type="button" data-decor-category="all" aria-pressed="true">Todos</button>'+categories.map(c=>'<button type="button" data-decor-category="'+esc(c)+'" aria-pressed="false">'+esc(c)+'</button>').join('')+'</div><p class="decor-catalog-count" data-decor-count aria-live="polite">'+total+' objetos</p></div>';
}
export function attachCatalogControls(app){
  function filter(root){
    const query=root.querySelector('[data-decor-search]')?.value||'',category=root.querySelector('[data-decor-category][aria-pressed=true]')?.dataset.decorCategory||'all';let count=0;
    for(const group of root.querySelectorAll('section[data-decor-group]')){
      let visible=0;
      for(const button of group.querySelectorAll('[data-decor-item]')){
        const info={label:button.dataset.label,category:button.dataset.decorGroup,art:button.dataset.art,kit:button.dataset.kit,emoji:button.dataset.emoji};
        const match=catalogItemMatches(info,{category,query});button.hidden=!match;if(match){count++;visible++;}
      }
      group.hidden=visible===0;
    }
    const total=root.querySelector('[data-decor-count]');if(total)total.textContent=count+(count===1?' objeto':' objetos');
    const empty=root.querySelector('[data-decor-empty]');if(empty)empty.hidden=count>0;
  }
  app.addEventListener('input',event=>{const input=event.target.closest?.('[data-decor-search]');if(input)filter(input.closest('[data-decor-catalog]'));});
  app.addEventListener('click',event=>{const button=event.target.closest?.('[data-decor-category]');if(!button)return;event.preventDefault();const root=button.closest('[data-decor-catalog]');if(!root)return;for(const b of root.querySelectorAll('[data-decor-category]'))b.setAttribute('aria-pressed',String(b===button));filter(root);});
}
