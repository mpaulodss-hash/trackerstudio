import {isValidDateKey} from './tracker-engine.js';
import {NOTEBOOK_PAGE_TYPES as pageTypes} from './notebook-types.js';
import {escapeHtml as esc,icon} from '../ui/icons.js';
import {renderPageSymbol} from './journal-editor.js';

export const BOOK_KINDS=Object.freeze({
  free:{label:'Caderno livre',description:'Combine trackers, notas e outras folhas.',defaultCount:0,pageType:'notes'},
  diary:{label:'Diário',description:'Um lugar para suas histórias, ideias e dias.',defaultCount:30,pageType:'diary'},
  album:{label:'Álbum de fotos',description:'Fotos, colagens, adesivos e páginas de memórias.',defaultCount:8,pageType:'gallery'}
});
export const MAX_PAGE_BATCH=1000; // guard a single transaction, not the number of pages in a notebook
export const INDEX_PAGE_SIZE=50;
export const normalizeBookKind=book=>Object.hasOwn(BOOK_KINDS,book?.kind)?book.kind:book?.id==='book-diary'?'diary':'free';
export const normalizePageDate=value=>isValidDateKey(value)?value:'';
export function normalizePageMeta(raw={}){
 const out={};const topic=String(raw.topic??'').trim().slice(0,90);
 if(topic)out.topic=topic;
 for(const field of ['writtenDate','referenceDate']){const date=normalizePageDate(raw[field]);if(date)out[field]=date;}
 return out;
}
export function pageDateLabel(date){const valid=normalizePageDate(date);if(!valid)return '';const [y,m,d]=valid.split('-');return d+'/'+m+'/'+y;}
export function localPageDate(now=new Date()){const key=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');return normalizePageDate(key);}
export function addCalendarDays(date,days){const valid=normalizePageDate(date);if(!valid)return '';const d=new Date(valid+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return normalizePageDate(d.toISOString().slice(0,10));}
export function pageBatchCount(value,{allowZero=false}={}){
 const n=Number(value);
 if(value===''||!Number.isSafeInteger(n)||n<(allowZero?0:1)||n>MAX_PAGE_BATCH)throw Error('Escolha entre '+(allowZero?'0':'1')+' e '+MAX_PAGE_BATCH+' folhas por vez. Você pode acrescentar novos lotes depois.');
 return n;
}
export function pageBatchSpecs(input={},count=1,{start=0}={}){
 const n=pageBatchCount(count,{allowZero:true}),type=Object.hasOwn(pageTypes,input.type)?input.type:'notes';
 const base=String(input.title||(type==='diary'?'Meu dia':type==='gallery'?'Minhas memórias':'Nova página')).trim().slice(0,75);
 return Array.from({length:n},(_,i)=>{
   const date=input.referenceDate?addCalendarDays(input.referenceDate,i):'';
   if(input.referenceDate&&!date)throw Error('A sequência de datas ultrapassa o período aceito. Selecione uma data inicial diferente.');
   return {...input,type,title:n===1?String(input.title||base).slice(0,90):base+' · '+(start+i+1),referenceDate:date};
 });
}
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function searchNotebookPages(book,query=''){
 const words=fold(query).trim().split(/\s+/).filter(Boolean);
 return (book?.pages||[]).map((page,index)=>({page,index})).filter(({page,index})=>{
   if(!words.length)return true;
   const hay=fold([page.title,page.subtitle,page.topic,page.writtenDate,page.referenceDate,pageDateLabel(page.writtenDate),pageDateLabel(page.referenceDate),pageTypes[page.type]?.label,index+1].join(' '));
   return words.every(word=>hay.includes(word));
 });
}
export function renderNotebookKindFields(book){
 const kind=normalizeBookKind(book),option=key=>'<option value="'+key+'"'+(kind===key?' selected':'')+'>'+esc(BOOK_KINDS[key].label)+'</option>';
 return '<section class="notebook-kind-fields"><label class="form-field"><span>Modelo do caderno</span><select name="bookKind" data-book-kind>'+Object.keys(BOOK_KINDS).map(option).join('')+'</select></label><small data-book-kind-description>'+esc(BOOK_KINDS[kind].description)+'</small>'+
 (!book?'<div class="notebook-initial-pages"><label class="form-field"><span>Quantidade inicial de folhas</span><input type="number" name="initialCount" data-initial-page-count min="0" max="'+MAX_PAGE_BATCH+'" step="1" value="'+BOOK_KINDS[kind].defaultCount+'" required></label><label class="form-field"><span>Data inicial de referência (opcional)</span><input type="date" name="initialReferenceDate" min="1900-01-01" max="2100-12-31"></label><p>Escolha quantas folhas quiser neste lote; acrescente outras no sumário. As datas, os títulos e os tópicos são editáveis depois.</p></div>':'<small>O modelo orienta as novas folhas. As existentes não serão convertidas nem apagadas.</small>')+'</section>';
}
export function renderPageCreationFields(){
 return '<div class="page-metadata-fields"><label class="form-field"><span>Tópico ou assunto (opcional)</span><input type="text" name="pageTopic" maxlength="90" placeholder="Ex.: viagens, conquistas"></label><label class="form-field"><span>Data de escrita (opcional)</span><input type="date" name="writtenDate" min="1900-01-01" max="2100-12-31"></label><label class="form-field"><span>Data de referência (opcional)</span><input type="date" name="referenceDate" min="1900-01-01" max="2100-12-31"></label><label class="form-field"><span>Quantidade de folhas</span><input type="number" name="pageCount" min="1" max="'+MAX_PAGE_BATCH+'" step="1" value="1" required></label><p>Em lote, as folhas recebem numeração e a data de referência avança um dia; você pode alterar tudo individualmente depois.</p></div>';
}
export function renderPageMetadata(page){
 const dates=[page.writtenDate?'Escrita em '+pageDateLabel(page.writtenDate):'',page.referenceDate?'Referente a '+pageDateLabel(page.referenceDate):''].filter(Boolean);
 return '<details class="page-meta-card"><summary><span><strong>'+esc(page.topic||'Título, tópico e datas')+'</strong><small>'+esc(dates.join(' · ')||'Sem datas definidas')+'</small></span><span class="page-meta-edit">'+icon('edit',14)+' Editar informações</span></summary><form id="page-metadata-form" data-page-id="'+esc(page.id)+'"><label class="form-field"><span>Título</span><input name="pageTitle" maxlength="90" value="'+esc(page.title)+'" required></label><label class="form-field"><span>Tópico</span><input name="pageTopic" maxlength="90" value="'+esc(page.topic||'')+'" placeholder="Como gostaria de agrupar esta folha?"></label><label class="form-field"><span>Data de escrita</span><input type="date" name="writtenDate" min="1900-01-01" max="2100-12-31" value="'+esc(page.writtenDate||'')+'"></label><label class="form-field"><span>Data de referência</span><input type="date" name="referenceDate" min="1900-01-01" max="2100-12-31" value="'+esc(page.referenceDate||'')+'"></label><p>São datas independentes. Por exemplo, escreva hoje sobre uma viagem de outro dia.</p><button class="button button-primary button-small" type="submit">Salvar informações</button></form></details>';
}
export function indexState(view,book){
 if(view.pageIndexBook!==book.id){view.pageIndexBook=book.id;view.pageIndexQuery='';view.pageIndexOffset=0;}
 return view;
}
export function renderIndexResults(book,view={}){
 const all=searchNotebookPages(book,view.pageIndexQuery),offset=Math.max(0,Math.min(Math.floor(Number(view.pageIndexOffset)||0),Math.max(0,Math.floor((all.length-1)/INDEX_PAGE_SIZE)*INDEX_PAGE_SIZE)));
 const chunk=all.slice(offset,offset+INDEX_PAGE_SIZE);
 const rows=chunk.map(({page,index})=>{
   const meta=pageTypes[page.type]||pageTypes.notes,dates=[page.topic,page.writtenDate?'Escrita '+pageDateLabel(page.writtenDate):'',page.referenceDate?'Ref. '+pageDateLabel(page.referenceDate):''].filter(Boolean).join(' · ');
   return '<div class="page-list-row"><button class="page-list-item" data-action="open-page" data-book-id="'+esc(book.id)+'" data-page-id="'+esc(page.id)+'"><span class="page-index-number">'+String(index+1).padStart(2,'0')+'</span><span class="page-kind-icon kind-'+esc(page.type)+'">'+renderPageSymbol(page,meta.icon,18)+'</span><span class="page-list-copy"><strong>'+esc(page.title)+'</strong><small>'+esc(dates||page.subtitle||meta.desc)+'</small></span><span class="page-type-label">'+meta.label+'</span>'+icon('arrow',15)+'</button>'+
   (view.pageManagement?'<div class="page-order-controls"><button data-action="move-page" data-id="'+esc(page.id)+'" data-delta="-1" '+(index===0?'disabled':'')+' aria-label="Mover para cima">↑</button><button data-action="move-page" data-id="'+esc(page.id)+'" data-delta="1" '+(index===book.pages.length-1?'disabled':'')+' aria-label="Mover para baixo">↓</button><button data-action="duplicate-page" data-id="'+esc(page.id)+'" aria-label="Duplicar página sem registros">⧉</button><button data-action="delete-page" data-id="'+esc(page.id)+'" aria-label="Excluir página">×</button></div>':'')+'</div>';
 }).join('');
 return '<div class="page-index-summary" aria-live="polite">'+(all.length?('Folhas '+(offset+1)+'–'+(offset+chunk.length)+' de '+all.length+(all.length!==book.pages.length?' encontradas':'')):'Nenhuma folha encontrada.')+'</div><div class="page-list">'+rows+'</div>'+
 (all.length>INDEX_PAGE_SIZE?'<div class="page-index-pagination"><button class="button button-soft button-small" data-index-step="-1" '+(offset===0?'disabled':'')+'>‹ Anteriores</button><button class="button button-soft button-small" data-index-step="1" '+(offset+chunk.length>=all.length?'disabled':'')+'>Próximas ›</button></div>':'');
}
export function renderNotebookIndex(book,view){
 indexState(view,book);
 return '<section class="notebook-index" aria-label="Sumário do caderno"><label class="notebook-index-search"><span>'+icon('search',16)+' Buscar no sumário</span><input type="search" data-page-search placeholder="Título, tópico, data ou nº da folha" value="'+esc(view.pageIndexQuery||'')+'"></label><div data-page-index-results>'+renderIndexResults(book,view)+'</div></section>';
}
export function renderQuickJump(book,index){
 return '<form class="page-jump-form" id="page-jump-form" data-book-id="'+esc(book.id)+'"><label for="page-jump-number">Ir à folha</label><input id="page-jump-number" name="number" type="number" min="1" max="'+book.pages.length+'" value="'+(index+1)+'" required aria-label="Número da folha"><button type="submit" class="button button-soft button-small">Ir</button></form>';
}
export function attachNotebookPages(app,{getState,getNotebook,store,view,render,openPage,showToast}){
 const updateIndex=()=>{
   const book=getNotebook(view.notebookId),result=app.querySelector('[data-page-index-results]');if(!book||!result)return;
   const total=searchNotebookPages(book,view.pageIndexQuery).length;view.pageIndexOffset=Math.max(0,Math.min(view.pageIndexOffset||0,Math.max(0,Math.floor((total-1)/INDEX_PAGE_SIZE)*INDEX_PAGE_SIZE)));
   result.innerHTML=renderIndexResults(book,view);
 };
 app.addEventListener('input',event=>{if(event.target.matches('[data-page-search]')){view.pageIndexQuery=event.target.value;view.pageIndexOffset=0;updateIndex();}});
 app.addEventListener('click',event=>{const step=event.target.closest?.('[data-index-step]');if(!step)return;event.preventDefault();view.pageIndexOffset=(view.pageIndexOffset||0)+Number(step.dataset.indexStep)*INDEX_PAGE_SIZE;updateIndex();});
 app.addEventListener('change',event=>{const input=event.target;if(!input.matches('[data-book-kind]'))return;const next=BOOK_KINDS[input.value],form=input.form;if(!next||!form)return;const description=form.querySelector('[data-book-kind-description]');if(description)description.textContent=next.description;const count=form.querySelector('[data-initial-page-count]');if(count)count.value=String(next.defaultCount);});
 app.addEventListener('submit',event=>{
   const form=event.target;
   if(form.id==='page-metadata-form'){
     event.preventDefault();const data=new FormData(form);
     try{store.updatePageMetadata(view.notebookId,form.dataset.pageId,{title:data.get('pageTitle'),topic:data.get('pageTopic'),writtenDate:data.get('writtenDate'),referenceDate:data.get('referenceDate')});showToast('Informações da folha guardadas.');}
     catch(e){showToast(e.message);}
   }else if(form.id==='page-jump-form'){
     event.preventDefault();const book=getNotebook(form.dataset.bookId),n=Number(new FormData(form).get('number'));
     if(!book||!Number.isSafeInteger(n)||!book.pages[n-1])return;openPage(book.id,book.pages[n-1].id);
   }
 });
}
