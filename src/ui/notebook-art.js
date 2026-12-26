import { escapeHtml as esc } from './icons.js';

export const COVER_FONTS={lettering:'Lettering manuscrito',classic:'Editorial',serif:'Clássica',sans:'Minimalista',mono:'Máquina de escrever'};
export const COVER_MOTIFS={icon:'Símbolo do caderno',bow:'Laço costurado',floral:'Flores bordadas',none:'Sem decoração'};
export const COVER_COLORS=['#d8b6aa','#899d8b','#a6a58a','#c8b79b','#a4afc1','#c9a7ae','#8d8d86','#e3b8bc','#f7e8d3','#b8adc9'];
const hex=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?v.toLowerCase():fallback;
const num=(v,min,max,fallback)=>v==null||v===''||!Number.isFinite(Number(v))?fallback:Math.max(min,Math.min(max,Number(v)));
const member=(v,choices,fallback)=>Object.hasOwn(choices,v)?v:fallback;
export function normalizeCoverDesign(raw={}) {
  return {font:member(raw?.font,COVER_FONTS,'lettering'),ink:hex(raw?.ink,'#4e3736'),motif:member(raw?.motif,COVER_MOTIFS,'icon'),
    motifX:num(raw?.motifX,24,64,43),motifY:num(raw?.motifY,19,66,32),motifSize:num(raw?.motifSize,12,44,29),
    titleY:num(raw?.titleY,12,70,51),titleSize:num(raw?.titleSize,4,14,8.5)};
}
export function renderRoseBook(book) {
  const d=normalizeCoverDesign(book?.coverDesign), cover=hex(book?.cover,'#e3b8bc'),title=esc(book?.title||'Meu caderno');
  const style='--cover-paint:'+cover+';--cover-ink:'+d.ink+';--motif-x:'+d.motifX+'%;--motif-y:'+d.motifY+'%;--motif-size:'+d.motifSize+'%;--title-y:'+d.titleY+'%;--title-size:'+d.titleSize+'cqw';
  const motif=d.motif==='none'?'':d.motif==='icon'?'<span class="rose-book-motif rose-book-glyph">'+esc(book?.emoji||'✿')+'</span>':
    '<span class="rose-book-motif"><img src="./assets/rose-'+(d.motif==='bow'?'bow':'floral')+ '.svg" alt=""></span>';
  return '<span class="rose-book-shell" style="'+style+'" aria-hidden="true"><img class="rose-book-base" src="./assets/rose-notebook.svg" alt="" draggable="false">'+
    '<span class="rose-book-pigment material-'+esc(['linen','botanical','grid','paper','plain'].includes(book?.coverStyle)?book.coverStyle:'linen')+'"></span>'+
    motif+'<strong class="rose-book-title font-'+d.font+'">'+title+'</strong></span>';
}
const options=(values,selected)=>Object.entries(values).map(([value,label])=>'<option value="'+value+'"'+(selected===value?' selected':'')+'>'+esc(label)+'</option>').join('');
const field=(label,control)=>'<label class="form-field"><span>'+label+'</span>'+control+'</label>';
const range=(name,v,min,max,step=1)=>'<input type="number" name="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'">';
export function renderCoverControls(book) {
  const d=normalizeCoverDesign(book?.coverDesign),custom=book?.cover&&!COVER_COLORS.includes(book.cover.toLowerCase());
  return '<h3 class="subsection-title">Design da capa Rosé</h3><div class="rose-cover-preview" id="rose-cover-preview">'+renderRoseBook(book)+'</div>'+
    field('Fonte do título','<select name="coverFont">'+options(COVER_FONTS,d.font)+'</select>')+
    '<div class="form-grid">'+field('Cor do título','<input name="coverInk" type="color" value="'+d.ink+'">')+field('Tamanho do título',range('coverTitleSize',d.titleSize,4,14,.5))+'</div>'+
    field('Adorno da capa','<select name="coverMotif">'+options(COVER_MOTIFS,d.motif)+'</select>')+
    '<div class="form-grid">'+field('Posição horizontal do adorno (%)',range('coverMotifX',d.motifX,24,64))+field('Posição vertical do adorno (%)',range('coverMotifY',d.motifY,19,66))+
    field('Tamanho do adorno (%)',range('coverMotifSize',d.motifSize,12,44))+field('Posição vertical do título (%)',range('coverTitleY',d.titleY,12,70))+'</div>'+
    '<label class="tracker-choice"><input name="coverCustomEnabled" type="checkbox" value="yes" '+(custom?'checked':'')+'> <span>Escolher uma cor livre para a capa</span></label>'+
    field('Cor livre','<input type="color" name="coverCustom" value="'+hex(book?.cover,'#e3b8bc')+'">');
}
export function coverFromForm(form) {
  return {
    cover:hex(form.get('coverCustomEnabled')==='yes'?form.get('coverCustom'):form.get('cover'),'#e3b8bc'),
    coverDesign:normalizeCoverDesign({font:form.get('coverFont'),ink:form.get('coverInk'),motif:form.get('coverMotif'),
      motifX:form.get('coverMotifX'),motifY:form.get('coverMotifY'),motifSize:form.get('coverMotifSize'),titleY:form.get('coverTitleY'),titleSize:form.get('coverTitleSize')})
  };
}
