import {escapeHtml as esc} from '../ui/icons.js';
import {ASSET_MAX_CHARS} from '../features/life-assets.js';
import {catalogPictureFrame,catalogPictureMarkup} from './catalog-picture.js';

const SAFE=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const number=(v,min,max,fallback)=>v!=null&&v!==''&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):Math.max(min,Math.min(max,fallback));
const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||'')?value.toLowerCase():fallback;
export const PICTURE_FINISHES=Object.freeze({matte:'Liso',wood:'Madeira',metal:'Metal acetinado',double:'Friso duplo',linen:'Tecido'});
export const PICTURE_FITS=Object.freeze({cover:'Preencher abertura',contain:'Imagem inteira'});
export const DEFAULT_PICTURE_DESIGN=Object.freeze({finish:'wood',color:'#b48c70',thickness:7,radius:4});
export const DEFAULT_PICTURE_APERTURE=Object.freeze({left:15,top:15,right:15,bottom:15});
export function normalizePictureDesign(raw){
  return {finish:Object.hasOwn(PICTURE_FINISHES,raw?.finish)?raw.finish:DEFAULT_PICTURE_DESIGN.finish,color:color(raw?.color,DEFAULT_PICTURE_DESIGN.color),
    thickness:number(raw?.thickness,1,24,DEFAULT_PICTURE_DESIGN.thickness),radius:number(raw?.radius,0,48,DEFAULT_PICTURE_DESIGN.radius)};
}
// Margins are independent percentages of the uploaded frame graphic, not of the photo.
export function normalizePictureAperture(raw){
  const left=number(raw?.left,0,75,15),top=number(raw?.top,0,75,15);
  const right=number(raw?.right,0,Math.min(75,88-left),15),bottom=number(raw?.bottom,0,Math.min(75,88-top),15);
  return {left,top,right,bottom};
}
export function normalizePictureArtwork(raw){
  if(!raw||typeof raw.src!=='string'||raw.src.length>ASSET_MAX_CHARS||!SAFE.test(raw.src))return null;
  return {src:raw.src,ratio:number(raw.ratio,.02,50,1),aperture:normalizePictureAperture(raw.aperture),fit:Object.hasOwn(PICTURE_FITS,raw.fit)?raw.fit:'cover'};
}
export const frameArtworkChars=raw=>typeof raw?.src==='string'?raw.src.length:0;
export function pictureFrameRatio(image){
  if(image?.frame==='catalog'){const meta=catalogPictureFrame(image.catalogFrameArt);if(meta)return meta.ratio;}
  const source=image?.frame==='art'?normalizePictureArtwork(image.frameArtwork):null;return source?.ratio||number(image?.ratio,.02,50,1);
}
export function pictureFrameStyle(image){
  const design=normalizePictureDesign(image?.frameDesign),artwork=normalizePictureArtwork(image?.frameArtwork);
  const margin=artwork?.aperture||DEFAULT_PICTURE_APERTURE;
  return '--picture-ratio:'+pictureFrameRatio(image)+';--picture-color:'+design.color+';--picture-width:'+design.thickness+';--picture-radius:'+design.radius+'%;--picture-left:'+margin.left+'%;--picture-top:'+margin.top+'%;--picture-right:'+margin.right+'%;--picture-bottom:'+margin.bottom+'%;--picture-fit:'+(artwork?.fit||'cover')+';';
}
// Discover the transparency component that actually contains the center pixel.
// Its bounds guide the initial opening, while the user can adjust each margin.
export function detectPictureAperture(pixels,width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width*height>65536||pixels?.length!==width*height*4)return {status:'unknown',aperture:null};
  const center=Math.floor(height/2)*width+Math.floor(width/2),transparent=i=>pixels[i*4+3]<=32;
  if(!transparent(center))return {status:'opaque',aperture:null};
  const seen=new Uint8Array(width*height),queue=new Int32Array(width*height);let first=0,last=1;
  queue[0]=center;seen[center]=1;let left=width,top=height,right=-1,bottom=-1,openEdge=false;
  while(first<last){
    const i=queue[first++],x=i%width,y=Math.floor(i/width);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    if(x===0||x===width-1||y===0||y===height-1)openEdge=true;
    for(const j of [...(x>0?[i-1]:[]),...(x<width-1?[i+1]:[]),...(y>0?[i-width]:[]),...(y<height-1?[i+width]:[])])if(!seen[j]&&transparent(j)){seen[j]=1;queue[last++]=j;}
  }
  if(openEdge||(right-left+1)/width<.12||(bottom-top+1)/height<.12)return {status:'manual',aperture:null};
  // Include one neighbouring pixel so the photo extends underneath anti-aliased edges.
  const aperture=normalizePictureAperture({left:Math.round(Math.max(0,left-1)*100/width),right:Math.round(Math.max(0,width-2-right)*100/width),top:Math.round(Math.max(0,top-1)*100/height),bottom:Math.round(Math.max(0,height-2-bottom)*100/height)});
  return {status:'detected',aperture};
}
export async function analyzePictureArtwork(image){
  if(!image?.hasAlpha)throw Error('A arte da moldura precisa de transparência. Use PNG ou WebP com centro vazado.');
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Não consegui abrir a arte da moldura.'));img.src=image.src;});
  const scale=Math.min(1,200/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(2,Math.round(img.naturalWidth*scale));canvas.height=Math.max(2,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Não consegui inspecionar a abertura da moldura.');
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const result=detectPictureAperture(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  if(result.status==='opaque')throw Error('O centro da arte não está transparente. Use uma moldura com centro vazado; para uma imagem inteira, escolha Enviar foto ou desenho.');
  return result;
}
export function renderPictureFrame(image){
  if(!image||typeof image.src!=='string'||!SAFE.test(image.src))return '';
  const design=normalizePictureDesign(image.frameDesign),artwork=normalizePictureArtwork(image.frameArtwork);
  if(image.frame==='catalog'&&catalogPictureFrame(image.catalogFrameArt))return catalogPictureMarkup(image);
  const frame=['none','sticker','wood','paper','custom','art'].includes(image.frame)?image.frame==='art'&&!artwork?'custom':image.frame:'none';
  const imageMarkup='<img class="room-frame-photo" src="'+esc(image.src)+'" alt="" draggable="false">';
  const content=frame==='art'?'<span class="room-frame-opening">'+imageMarkup+'</span><img class="room-frame-overlay" data-room-frame-overlay src="'+esc(artwork.src)+'" alt="" draggable="false">':imageMarkup;
  return '<span class="room-image-art room-frame-'+esc(frame)+'" data-picture-finish="'+design.finish+'" style="--room-image-ratio:'+pictureFrameRatio(image)+';'+pictureFrameStyle(image)+'">'+content+'</span>';
}
const options=(entries,value)=>Object.entries(entries).map(([key,label])=>'<option value="'+key+'"'+(key===value?' selected':'')+'>'+esc(label)+'</option>').join('');
const range=(key,label,min,max,value,unit='%')=>'<label class="room-picture-range"><span>'+label+' <output data-room-picture-value="'+key+'">'+value+unit+'</output></span><input type="range" min="'+min+'" max="'+max+'" step="1" data-room-picture-field="'+key+'" value="'+value+'" aria-label="'+label+'"></label>';
export function renderPictureEditor(image,frames,{items=[],creating=false,catalogFrameArt,previewVisual={}}={}){
  const d=normalizePictureDesign(image?.frameDesign),art=normalizePictureArtwork(image?.frameArtwork),a=art?.aperture||DEFAULT_PICTURE_APERTURE;
  const catalog=catalogPictureFrame(catalogFrameArt||image?.catalogFrameArt),frame=image?.frame||(catalog?'catalog':'custom'),photoLibrary=items.length?'<label>Ou escolha da sua biblioteca<select data-room-picture-library="photo"><option value="">Selecione uma imagem</option>'+items.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('')+'</select></label>':'';
  const frameItems=items.filter(item=>item.kind==='sticker'),artLibrary=frameItems.length?'<label>Ou escolha um adesivo da biblioteca<select data-room-picture-library="art"><option value="">Selecione uma arte</option>'+frameItems.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('')+'</select></label>':'';
  return '<div data-room-picture-editor class="room-picture-editor">'+
    '<div class="room-picture-head"><strong>'+ (creating?'Monte seu quadro':'Personalize a moldura')+'</strong><small>Os ajustes e imagens ficam neste aparelho.</small></div>'+
    '<div class="room-picture-preview '+esc(previewVisual.classes||'')+'" style="'+esc(previewVisual.style||'')+'" data-room-picture-preview role="img" aria-label="Prévia da moldura">'+(image?'<div class="room-picture-preview-shape" style="--preview-ratio:'+pictureFrameRatio(image)+';--preview-width:'+Math.min(1,pictureFrameRatio(image))+'">'+renderPictureFrame(image)+'</div>':(catalog?'<div class="room-picture-preview-shape" style="--preview-ratio:'+catalog.ratio+';--preview-width:'+Math.min(1,catalog.ratio)+'">'+catalogPictureMarkup(null,catalogFrameArt)+'</div>':'<span class="room-picture-placeholder"><b>＋</b> Escolha uma foto para ver sua moldura aqui.</span>'))+'</div>'+
    '<label>Foto ou desenho'+(image?' (trocar é opcional)':'')+'<input type="file" data-room-picture-file="photo" accept="image/png,image/jpeg,image/webp"></label>'+photoLibrary+
    '<label>Tipo de moldura<select data-room-picture-field="frame" data-room-object-field="frame">'+options(frames,frame)+'</select></label>'+
    (catalog?'<div data-room-picture-mode="catalog"'+(frame==='catalog'?'':' hidden')+'><label>Encaixe da foto<select data-room-picture-field="catalogFit">'+options(PICTURE_FITS,image?.catalogFit||'cover')+'</select></label><small>A foto mantém as proporções e acompanha esta moldura.</small></div><button type="button" class="button button-ghost button-small" data-room-asset-action="forget-photo"'+(image?'':' hidden')+'>Retirar foto desta moldura</button>':'')+
    '<div data-room-picture-mode="custom"'+(frame==='custom'?'':' hidden')+'><div class="room-picture-settings"><label>Acabamento<select data-room-picture-field="finish">'+options(PICTURE_FINISHES,d.finish)+'</select></label><label>Cor da moldura<input type="color" data-room-picture-field="color" value="'+d.color+'"></label></div>'+
    range('thickness','Espessura',1,24,d.thickness)+range('radius','Arredondamento',0,48,d.radius)+'</div>'+
    '<div data-room-picture-mode="art"'+(frame==='art'?'':' hidden')+'><p>Envie a arte da moldura em PNG ou WebP com o centro transparente. Sua foto fica por baixo. Não precisa ter a mesma proporção da foto.</p>'+
    '<label>Arquivo da moldura<input type="file" data-room-picture-file="art" accept="image/png,image/webp"></label>'+artLibrary+
    '<div class="room-picture-art-indicator" data-room-picture-art-indicator>'+ (art?'Arte própria carregada':'Nenhuma arte carregada')+'</div>'+
    '<div class="room-picture-opening"><strong>Ajustar a abertura</strong><p>A abertura é detectada quando possível. Regule as margens da janela onde aparece a foto.</p><div class="room-picture-settings">'+range('left','Margem esquerda',0,75,a.left)+range('right','Margem direita',0,75,a.right)+range('top','Margem superior',0,75,a.top)+range('bottom','Margem inferior',0,75,a.bottom)+'</div><label>Encaixe da foto<select data-room-picture-field="fit">'+options(PICTURE_FITS,art?.fit||'cover')+'</select></label></div>'+
    '<button type="button" class="button button-ghost button-small" data-room-asset-action="forget-art"'+(art?'':' hidden')+'>Remover arte da moldura</button></div>'+
    (!creating&&art&&frame!=='art'?'<small>A arte própria permanece disponível se você voltar a esse estilo.</small>':'')+
    '<p class="room-picture-status" data-room-picture-status role="status" aria-live="polite"></p></div>';
}
export function readPictureFields(editor){
  const fields=Object.fromEntries([...editor.querySelectorAll('[data-room-picture-field]')].map(input=>[input.dataset.roomPictureField,input.value]));
  return {frame:fields.frame,frameDesign:normalizePictureDesign(fields),aperture:normalizePictureAperture(fields),fit:Object.hasOwn(PICTURE_FITS,fields.fit)?fields.fit:'cover',catalogFit:Object.hasOwn(PICTURE_FITS,fields.catalogFit)?fields.catalogFit:'cover'};
}
