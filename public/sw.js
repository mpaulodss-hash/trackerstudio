/* Tracker Living Desk. App-shell assets only; personal records remain in local storage. */
const CACHE='tracker-living-desk-shell-20261226-experience-v8';
const SCOPE=new URL('./',self.registration.scope);
const INDEX=new URL('index.html',SCOPE).href;
const LOCAL_ASSET=/\.(?:js|css|svg|webp|png|jpg|jpeg|woff2?|webmanifest)$/i;
const isLocal=url=>url.origin===SCOPE.origin&&url.pathname.startsWith(SCOPE.pathname);
function localResources(html){
  const found=new Set([INDEX,new URL('manifest.webmanifest',SCOPE).href]);
  for(const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)){
    try{const u=new URL(match[1],INDEX);if(isLocal(u)&&LOCAL_ASSET.test(u.pathname))found.add(u.href);}catch{}
  }
  for(const name of ['icon-192.png','tracker-icon-original.png','rose-room.webp','rose-notebook.svg','rose-bow.svg','rose-floral.svg','room-christmas-base.webp','room-clean-base.webp','room-decor-book-stack.webp','room-decor-candle.webp','room-decor-flower-tulip.webp','room-decor-mug.webp','room-decor-pencil-holder.webp','room-decor-plant-succulent.webp','room-extra-coquette-heart-mirror.webp','room-extra-coquette-jewelry-dish.webp','room-extra-coquette-matcha.webp','room-extra-coquette-music-box.webp','room-extra-coquette-perfume.webp','room-extra-coquette-velvet-bow.webp','room-extra-garden-bonsai.webp','room-extra-garden-fern-trailing.webp','room-extra-garden-ficus-large.webp','room-extra-garden-hydrangea.webp','room-extra-garden-ivy-trailing.webp','room-extra-garden-lavender.webp','room-extra-garden-macrame.webp','room-extra-garden-monstera-large.webp','room-extra-garden-orchid.webp','room-extra-garden-pearls-trailing.webp','room-extra-garden-pothos-trailing.webp','room-extra-garden-tradescantia-trailing.webp','room-extra-shelf-basket-linen.webp','room-extra-shelf-books-rose.webp','room-extra-shelf-books-vintage.webp','room-extra-shelf-cat-bookend.webp','room-extra-shelf-lamp-pleated.webp','room-extra-shelf-moon-bookends.webp','room-fixture-clock-bow.webp','room-fixture-clock-celestial.webp','room-fixture-clock-flip.webp','room-fixture-clock-floral.webp','room-fixture-clock-heart.webp','room-fixture-clock-mint.webp','room-fixture-clock-rose.webp','room-fixture-shelf-arch.webp','room-fixture-shelf-cottage.webp','room-fixture-wall-blush.webp','room-fixture-wall-brass.webp','room-fixture-wall-floral.webp','room-fixture-wall-pearl.webp','room-fixture-wall-velvet.webp','room-fixture-window-arch.webp','room-fixture-window-bronze.webp','room-magic-base.webp','room-medieval-base.webp','room-pictorial-base.webp','room-pictorial-clock.webp','room-pictorial-plant.webp','room-pictorial-shelf.webp','room-pictorial-wall.webp','room-pictorial-window.webp','room-polish-atelier-amber-warmer.webp','room-polish-atelier-book-nook.webp','room-polish-atelier-fairy-lights.webp','room-polish-atelier-floral-tea-set.webp','room-polish-atelier-linen-mat.webp','room-polish-atelier-paper-basket.webp','room-polish-atelier-ribbon-bookmark.webp','room-polish-atelier-sheer-curtain.webp','room-polish-atelier-stationery-tray.webp','room-polish-atelier-woven-coaster.webp','room-refined-book-upright.webp','room-refined-flower-daisy.webp','room-refined-flower-lavender.webp','room-refined-flower-rose.webp','room-refined-photo-frame.webp','room-refined-plant-monstera.webp','room-refined-plant-snake.webp','room-refined-vase-ceramic.webp','room-theme-christmas-garland.webp','room-theme-christmas-gifts.webp','room-theme-christmas-lantern.webp','room-theme-christmas-snow-globe.webp','room-theme-christmas-tree.webp','room-theme-christmas-wreath.webp','room-theme-clean-eucalyptus.webp','room-theme-clean-teacup.webp','room-theme-clean-travertine.webp','room-theme-magic-celestial-globe.webp','room-theme-magic-crystal.webp','room-theme-magic-lantern.webp','room-theme-magic-mushrooms.webp','room-theme-magic-potion.webp','room-theme-magic-spellbooks.webp','room-theme-medieval-hourglass.webp','room-theme-medieval-quill.webp','room-theme-medieval-scroll.webp','room-view-beach-night.webp','room-view-beach.webp','room-view-city-night.webp','room-view-city.webp','room-view-field-night.webp','room-view-field.webp','room-view-forest-night.webp','room-view-forest.webp','room-view-garden-night.webp','room-view-garden.webp','room-view-magic-night.webp','room-view-magic.webp','room-view-winter-night.webp','room-view-winter.webp'])found.add(new URL('assets/'+name,SCOPE).href);
  return [...found];
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const response=await fetch(INDEX,{cache:'reload'});if(!response.ok)throw Error('App shell unavailable');
    const resources=localResources(await response.clone().text()),cache=await caches.open(CACHE);
    await cache.put(INDEX,response);
    await Promise.all(resources.filter(url=>url!==INDEX).map(async url=>{
      const r=await fetch(url,{cache:'reload'});if(r.ok)await cache.put(url,r);
      // Core compiled script and stylesheet must be present before offline is advertised.
      if(!r.ok&&/\.(js|css)$/i.test(new URL(url).pathname))throw Error('Core asset unavailable');
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const cache of await caches.keys())if(cache.startsWith('tracker-living-desk-shell-')&&cache!==CACHE)await caches.delete(cache);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;if(request.method!=='GET')return;
  const url=new URL(request.url);
  // Do not intercept Open-Meteo, external resources, forms, backups, or private records.
  if(!isLocal(url))return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const fresh=await fetch(request);if(fresh.ok&&fresh.headers.get('content-type')?.includes('text/html'))await cache.put(INDEX,fresh.clone());return fresh;}catch{return await cache.match(INDEX)||Response.error();}})());return;
  }
  if(!LOCAL_ASSET.test(url.pathname))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const stored=await cache.match(request);if(stored)return stored;const fresh=await fetch(request);if(fresh.ok&&fresh.type!=='opaque')await cache.put(request,fresh.clone());return fresh;})());
});
