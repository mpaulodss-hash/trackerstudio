import { escapeHtml as esc } from './icons.js';
import { normalizeCoverLayers, legacyLayers, renderCoverLayers } from './cover-layers.js';
import {renderAssetPicker} from '../features/life-assets.js';
import {normalizeBinding,bindingAttributes,renderBindingOverlay,renderBindingControls,bindingFromForm} from './book-binding.js';

export const COVER_FONTS={lettering:'Lettering manuscrito',classic:'Editorial',serif:'Clássica',sans:'Minimalista',mono:'Máquina de escrever'};
export const COVER_MOTIFS={icon:'Símbolo do caderno',bow:'Laço costurado',floral:'Flores bordadas',none:'Sem decoração'};
export const COVER_MATERIALS={linen:'Linho delicado',botanical:'Botânica',grid:'Grade discreta',paper:'Papel natural',plain:'Lisa',leather:'Couro macio',velvet:'Veludo',denim:'Tecido jeans',marbled:'Marmorizado'};
export const COVER_COLORS=['#d8b6aa','#899d8b','#a6a58a','#c8b79b','#a4afc1','#c9a7ae','#8d8d86','#e3b8bc','#f7e8d3','#b8adc9'];
const hex=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?v.toLowerCase():fallback;
const num=(v,min,max,fallback)=>v==null||v===''||!Number.isFinite(Number(v))?fallback:Math.max(min,Math.min(max,Number(v)));
const member=(v,choices,fallback)=>Object.hasOwn(choices,v)?v:fallback;
export function normalizeCoverDesign(raw={}) {
  return {font:member(raw?.font,COVER_FONTS,'lettering'),ink:hex(raw?.ink,'#4e3736'),motif:member(raw?.motif,COVER_MOTIFS,'icon'),
    motifX:num(raw?.motifX,24,64,43),motifY:num(raw?.motifY,19,66,32),motifSize:num(raw?.motifSize,12,44,29),
    titleY:num(raw?.titleY,12,70,51),titleSize:num(raw?.titleSize,4,14,8.5),...(Array.isArray(raw?.layers)?{layers:normalizeCoverLayers(raw.layers)}:{}),...(raw?.binding?{binding:normalizeBinding(raw.binding)}:{})};
}
export function renderRoseBook(book, editing=false, selected='') {
  const d=normalizeCoverDesign(book?.coverDesign), cover=hex(book?.cover,'#e3b8bc'),title=esc(book?.title||'Meu caderno');
  const style='--cover-paint:'+cover+';--cover-ink:'+d.ink+';--motif-x:'+d.motifX+'%;--motif-y:'+d.motifY+'%;--motif-size:'+d.motifSize+'%;--title-y:'+d.titleY+'%;--title-size:'+d.titleSize+'cqw';
  const motif=d.motif==='none'?'':d.motif==='icon'?'<span class="rose-book-motif rose-book-glyph">'+esc(book?.emoji||'✿')+'</span>':
    '<span class="rose-book-motif"><img src="./assets/rose-'+(d.motif==='bow'?'bow':'floral')+ '.svg" alt=""></span>';
  return '<span class="rose-book-shell"'+bindingAttributes(d.binding)+' style="'+style+'" ' + (editing ? '' : 'aria-hidden="true"') + '><img class="rose-book-base" src="./assets/rose-notebook.svg" alt="" draggable="false">'+
    '<span class="rose-book-pigment material-'+esc(Object.hasOwn(COVER_MATERIALS,book?.coverStyle)?book.coverStyle:'linen')+'"></span>'+renderBindingOverlay(d.binding,'cover')+
    (Array.isArray(d.layers)?renderCoverLayers(d.layers,book,editing,selected):motif+'<strong class="rose-book-title font-'+d.font+'">'+title+'</strong>')+'</span>';
}
const options=(values,selected)=>Object.entries(values).map(([value,label])=>'<option value="'+value+'"'+(selected===value?' selected':'')+'>'+esc(label)+'</option>').join('');
const field=(label,control)=>'<label class="form-field"><span>'+label+'</span>'+control+'</label>';
const range=(name,v,min,max,step=1)=>'<input type="number" name="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'">';
export function renderCoverControls(book,assets) {
  const d=normalizeCoverDesign(book?.coverDesign), custom=book?.cover&&!COVER_COLORS.includes(book.cover.toLowerCase());
  const layers=legacyLayers(book,d), preview={...book,coverDesign:{...d,layers}};
  return '<section class="cover-atelier" aria-label="Ateliê da capa">'+
    '<div class="atelier-heading"><span class="eyebrow">ATELIÊ ROSÉ</span><h3>Seu caderno, seu jeito.</h3><p>Arraste os elementos na capa, gire, redimensione e organize as camadas.</p></div>'+
    '<input type="hidden" name="coverLayers" value="'+esc(JSON.stringify(layers))+'">'+
    '<div class="atelier-workbench"><div class="atelier-canvas"><div class="atelier-canvas-top"><span>CAPA · PRÉVIA AO VIVO</span><div><button type="button" data-cover-command="undo" title="Desfazer">↶</button><button type="button" data-cover-command="redo" title="Refazer">↷</button></div></div><div class="rose-cover-preview" id="rose-cover-preview">'+renderRoseBook(preview,true)+'</div><small>Selecione um detalhe para editar. Arraste o canto para ajustar o tamanho.</small>'+
    '<div class="atelier-tools"><button type="button" data-cover-command="add-title">T Título</button><button type="button" data-cover-command="add-text">Aa Texto</button><button type="button" data-cover-command="add-symbol">♡ Símbolo</button><button type="button" data-cover-command="add-art">🎀 Laço</button><button type="button" data-cover-command="add-floral">✿ Floral</button><button type="button" data-cover-command="add-shape">◇ Forma</button><button type="button" data-cover-command="import-image">＋ Imagem</button><button type="button" data-cover-command="import-sticker">✂ Criar adesivo</button></div>'+renderAssetPicker(assets,'cover')+'<input type="file" id="cover-image-file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" hidden><p class="atelier-hint">O adesivo remove fundos uniformes a partir das bordas, sem enviar sua imagem pela internet.</p><p class="atelier-status" role="status" aria-live="polite"></p></div>'+
    '<aside class="atelier-inspector"><div class="atelier-tabs" role="group" aria-label="Painéis da capa"><button type="button" data-cover-command="tab-material" aria-pressed="true">Materiais</button><button type="button" data-cover-command="tab-layers" aria-pressed="false">Camadas</button></div><div data-cover-panel="material">'+
    field('Textura','<select name="coverStyle">'+options(COVER_MATERIALS,book.coverStyle||'linen')+'</select>')+
    '<div class="form-field"><span>Paleta de cores</span><div class="cover-colors">'+COVER_COLORS.map(c=>'<label><input type="radio" name="cover" value="'+c+'"'+(hex(book.cover,'#d8b6aa')===c?' checked':'')+'><i style="--swatch:'+c+'"></i></label>').join('')+'</div></div>'+
    '<label class="tracker-choice"><input type="checkbox" name="coverCustomEnabled" value="yes" '+(custom?'checked':'')+'> <span>Usar cor livre</span></label>'+field('Cor livre','<input type="color" name="coverCustom" value="'+hex(book?.cover,'#e3b8bc')+'">')+
    renderBindingControls(d.binding)+'<p class="atelier-hint">Luz, costura e relevo acompanham a capa.</p></div><div data-cover-panel="layers" hidden><div id="cover-layer-list"></div><div id="cover-layer-inspector"></div></div></aside></div></section>';
}
export function coverFromForm(form) {
  let layers;try{if(form.get('coverLayers')!=null)layers=JSON.parse(form.get('coverLayers'));}catch{}
  return {
    cover:hex(form.get('coverCustomEnabled')==='yes'?form.get('coverCustom'):form.get('cover'),'#e3b8bc'),
    coverDesign:normalizeCoverDesign({font:form.get('coverFont'),ink:form.get('coverInk'),motif:form.get('coverMotif'),
      motifX:form.get('coverMotifX'),motifY:form.get('coverMotifY'),motifSize:form.get('coverMotifSize'),titleY:form.get('coverTitleY'),titleSize:form.get('coverTitleSize'),layers,...(form.get('bindingType')!=null?{binding:bindingFromForm(form)}:{})})
  };
}
