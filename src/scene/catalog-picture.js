import {escapeHtml as esc} from '../ui/icons.js';

// The current original raster has a painted paper center and an external alpha
// mask. Crop photographs to the actual perspective aperture without stretching.
export const CATALOG_PICTURE_FRAMES=Object.freeze({
  'photo-frame':Object.freeze({file:'room-refined-photo-frame.webp',ratio:473/528,left:12,top:10,width:74,height:80,clip:'polygon(13.5% 0%,100% 1%,84.5% 100%,0% 96%)',label:'Moldura de madeira'})
});
export const catalogPictureFrame=art=>Object.hasOwn(CATALOG_PICTURE_FRAMES,art)?CATALOG_PICTURE_FRAMES[art]:null;
export function catalogPictureMarkup(image,art){
  const meta=catalogPictureFrame(image?.catalogFrameArt||art);if(!meta)return '';
  const safeSrc=typeof image?.src==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.src)?image.src:'';
  const fit=image?.catalogFit==='contain'?'contain':'cover';
  return '<span class="room-image-art room-catalog-frame" style="--catalog-ratio:'+meta.ratio+';--catalog-left:'+meta.left+'%;--catalog-top:'+meta.top+'%;--catalog-width:'+meta.width+'%;--catalog-height:'+meta.height+'%;--catalog-clip:'+meta.clip+';--catalog-fit:'+fit+'">'+
    '<img class="room-catalog-frame-art" src="./assets/'+meta.file+'" alt="" draggable="false">'+
    (safeSrc?'<span class="room-catalog-picture-opening"><img src="'+esc(safeSrc)+'" alt="" draggable="false"></span>':'')+'</span>';
}
