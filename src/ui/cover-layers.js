import {escapeHtml as esc} from './icons.js';
import {imageRatio} from '../core/image-geometry.js';

export const COVER_LAYER_MAX = 48;
export const COVER_IMAGE_MAX = 280000;
const SAFE_IMAGE = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
export const clamp = (v,min,max,fallback) => v==null||v===''||!Number.isFinite(Number(v)) ? fallback : Math.max(min,Math.min(max,Number(v)));
const ink = (v,fallback='#4e3736') => /^#[0-9a-f]{6}$/i.test(String(v||'')) ? v.toLowerCase() : fallback;
const font = v => ['lettering','classic','serif','sans','mono'].includes(v) ? v : 'lettering';
const kind = v => ['title','text','symbol','art','image','shape'].includes(v) ? v : 'text';
const art = v => ['bow','floral'].includes(v) ? v : 'bow';
const shape = v => ['heart','circle','oval','label','star'].includes(v) ? v : 'heart';
const unique = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
export function normalizeCoverLayers(raw) {
  if (!Array.isArray(raw)) return null;
  const seen=new Set(), layers=[];
  for(const value of raw) {
    if(!value || typeof value!=='object') continue;
    const id=String(value.id||unique()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80)||unique();
    if(seen.has(id))continue;
    const type=kind(value.kind), src=String(value.src||'');
    if(type==='image'&&(src.length>COVER_IMAGE_MAX||!SAFE_IMAGE.test(src))) continue;
    const min=type==='image'?.01:6,w=clamp(value.w,min,100,35),h=clamp(value.h,min,100,25);
    const layer={id,kind:type,x:clamp(value.x,0,100-w,30),y:clamp(value.y,0,100-h,30),w,h,
      rotate:clamp(value.rotate,-180,180,0),opacity:clamp(value.opacity,0,100,100),ink:ink(value.ink),font:font(value.font),
      size:clamp(value.size,2,32,10),text:String(value.text||'').slice(0,120),
      art:art(value.art),shape:shape(value.shape),sticker:value.sticker===true,hidden:value.hidden===true};
    layer.x=clamp(layer.x,0,100-w,Math.min(30,100-w));layer.y=clamp(layer.y,0,100-h,Math.min(30,100-h));
    if(type==='image'){layer.src=src;if(value.imageRatio!=null&&Number.isFinite(Number(value.imageRatio)))layer.imageRatio=imageRatio(value.imageRatio);}
    layers.push(layer);seen.add(id);if(layers.length>=COVER_LAYER_MAX)break;
  }
  return layers;
}
export const coverImageChars = design => (Array.isArray(design?.layers)?design.layers:[]).reduce((n,l)=>n+(l?.kind==='image'&&typeof l.src==='string'?l.src.length:0),0);
export function legacyLayers(book, d) {
  if(Array.isArray(d.layers))return normalizeCoverLayers(d.layers);
  const layers=[];
  if(d.motif!=='none'){
    const w=d.motifSize/0.797,h=d.motifSize/0.772;
    layers.push({id:'motif',kind:d.motif==='icon'?'symbol':'art',text:book.emoji||'✿',art:d.motif,x:(d.motifX-9.8)/.797-w/2,y:(d.motifY-4.6)/.772-h/2,w,h,ink:d.ink,size:16});
  }
  layers.push({id:'title',kind:'title',x:2.13,y:(d.titleY-4.6)/.772-12,w:79.05,h:24,font:d.font,ink:d.ink,size:d.titleSize});
  return normalizeCoverLayers(layers);
}
export function newCoverLayer(kind,patch={}) {
  const defaults=kind==='text'?{text:'Seu texto',w:70,h:19,size:9,x:15,y:40}:kind==='symbol'?{text:'♡',size:20}:kind==='shape'?{shape:'heart',ink:'#d6a1ad'}:{};
  return normalizeCoverLayers([{id:unique(),kind,...defaults,...patch}])[0];
}
const shapePath={heart:'M50 86C40 76 6 55 6 30 6 5 35 1 50 24 65 1 94 5 94 30 94 55 60 76 50 86Z',star:'M50 2 62 36 98 36 69 58 80 94 50 72 20 94 31 58 2 36 38 36Z'};
export function layerContent(layer,book) {
  if(layer.kind==='image')return '<img alt="" draggable="false" class="'+(layer.sticker?'cover-sticker':'')+'" src="'+esc(layer.src)+'">';
  if(layer.kind==='art')return '<img alt="" draggable="false" src="./assets/rose-'+layer.art+'.svg">';
  if(layer.kind==='shape'){
    if(shapePath[layer.shape])return '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="'+shapePath[layer.shape]+'"/></svg>';
    return '<span class="cover-shape cover-shape-'+layer.shape+'"></span>';
  }
  return '<span class="cover-layer-text font-'+layer.font+'">'+esc(layer.kind==='title'?(book.title||'Meu caderno'):layer.text)+'</span>';
}
export function coverLayerStyle(l) {
  return '--cx:'+l.x+'%;--cy:'+l.y+'%;--cw:'+l.w+'%;--ch:'+l.h+'%;--cr:'+l.rotate+'deg;--co:'+l.opacity/100+';--ci:'+l.ink+';--cs:'+l.size+'cqw';
}
export function renderCoverLayers(layers,book,editing=false,selected='') {
  return '<span class="cover-layer-surface'+(editing?' cover-layer-surface-edit':'')+'">'+(layers||[]).filter(l=>editing||!l.hidden).map(l=>{
    const sel=editing&&selected===l.id;
    const content=layerContent(l,book);
    return '<span class="cover-layer'+(sel?' is-selected':'')+(l.hidden?' is-hidden':'')+'" style="'+coverLayerStyle(l)+'"'+(editing?' data-cover-layer="'+esc(l.id)+'" tabindex="0" role="button" aria-label="Selecionar elemento"':'')+'>'+content+(sel?'<i class="cover-handle cover-handle-rotate" data-cover-handle="rotate" aria-label="Girar"></i><i class="cover-handle cover-handle-size" data-cover-handle="size" aria-label="Redimensionar"></i>':'')+'</span>';
  }).join('')+'</span>';
}

// Remove only background pixels connected to the outer edges and matching a corner.
// Local, deterministic and reversible by the editor history. Not an AI segmentation model.
export function removeEdgeBackground(data,width,height,tolerance=42) {
  const total=width*height, seen=new Uint8Array(total),queue=new Int32Array(total);
  const anchors=[0,width-1,(height-1)*width,total-1].filter(i=>data[i*4+3]>0).map(i=>[data[i*4],data[i*4+1],data[i*4+2]]);
  let tail=0,head=0;
  const matches=i=>{
    const n=i*4;
    return data[n+3]===0||anchors.some(a=>Math.hypot(data[n]-a[0],data[n+1]-a[1],data[n+2]-a[2])<=tolerance);
  };
  const push=i=>{if(!seen[i]){seen[i]=1;if(matches(i))queue[tail++]=i;}};
  for(let x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(let y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(head<tail){const i=queue[head++],x=i%width;data[i*4+3]=0;if(x>0)push(i-1);if(x<width-1)push(i+1);if(i>=width)push(i-width);if(i<total-width)push(i+width);}
  return data;
}
// Bounding rectangle of visible pixels (not a generic square). Anti-aliased
// edges count as content so remnant transparent space never limits sticker resizing.
export function imageAlphaBounds(data,width,height){
  let left=width,top=height,right=-1,bottom=-1,hasAlpha=false;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=data[(y*width+x)*4+3];if(a<255)hasAlpha=true;
    if(a>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  }
  if(right<0)return {hasAlpha:true,empty:true,x:0,y:0,w:0,h:0};
  return {hasAlpha,empty:false,x:left,y:top,w:right-left+1,h:bottom-top+1};
}
export async function makeCoverImage(fileOrSrc,{cutout=false,tolerance=42,maxChars=COVER_IMAGE_MAX,maxDimension=1400,trimAlpha=true}={}) {
  const local=typeof fileOrSrc!=='string';
  if(local&&(!/^image\/(png|jpeg|webp|gif|bmp|avif)$/.test(fileOrSrc.type)||fileOrSrc.size>30*1024*1024))throw Error('Escolha PNG, JPG ou WebP de até 30 MB.');
  if(!local&&!SAFE_IMAGE.test(fileOrSrc))throw Error('Imagem não suportada.');
  const src=local?URL.createObjectURL(fileOrSrc):fileOrSrc;
  maxChars=clamp(maxChars,4000,COVER_IMAGE_MAX,COVER_IMAGE_MAX);
  maxDimension=clamp(maxDimension,220,1600,1400);
  try{
    const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Não consegui abrir esta imagem.'));image.src=src;});
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>80000000)throw Error('A imagem tem dimensões muito grandes. Experimente uma foto menor.');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw Error('Não consegui processar esta imagem.');
    for(const max of [...new Set([maxDimension,1000,800,640,480,360,256,160].map(a=>Math.min(maxDimension,a)))]){
      const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
      // Existing transparent PNG/WebP art retains its silhouette. Remove a
      // uniform background only when the source has no transparent pixels.
      const original=imageAlphaBounds(pixels.data,canvas.width,canvas.height);
      if(cutout&&!original.hasAlpha){removeEdgeBackground(pixels.data,canvas.width,canvas.height,tolerance);ctx.putImageData(pixels,0,0);}
      const bounds=cutout&&!original.hasAlpha?imageAlphaBounds(pixels.data,canvas.width,canvas.height):original;
      if(bounds.empty)throw Error('O recorte deixou a imagem vazia. Diminua a sensibilidade ou mantenha o fundo.');
      let output=canvas;
      if(trimAlpha&&bounds.hasAlpha&&(bounds.w!==canvas.width||bounds.h!==canvas.height)){
        output=document.createElement('canvas');output.width=bounds.w;output.height=bounds.h;
        const outCtx=output.getContext('2d');if(!outCtx)throw Error('Não consegui recortar a imagem.');
        outCtx.drawImage(canvas,bounds.x,bounds.y,bounds.w,bounds.h,0,0,bounds.w,bounds.h);
      }
      for(const q of [.88,.76,.62,.46,.32]){const out=output.toDataURL('image/webp',q);if(SAFE_IMAGE.test(out)&&out.length<=maxChars)return {src:out,ratio:output.width/output.height,hasAlpha:bounds.hasAlpha};}
    }
    throw Error('Imagem grande demais para o armazenamento local.');
  } finally {if(local)URL.revokeObjectURL(src);}
}
