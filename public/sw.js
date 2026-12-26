/* Tracker Living Desk. App-shell assets only; personal records remain in local storage. */
const CACHE='tracker-living-desk-shell-20261226-pictorial-v3';
const SCOPE=new URL('./',self.registration.scope);
const INDEX=new URL('index.html',SCOPE).href;
const LOCAL_ASSET=/\.(?:js|css|svg|webp|png|jpg|jpeg|woff2?|webmanifest)$/i;
const isLocal=url=>url.origin===SCOPE.origin&&url.pathname.startsWith(SCOPE.pathname);
function localResources(html){
  const found=new Set([INDEX,new URL('manifest.webmanifest',SCOPE).href]);
  for(const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)){
    try{const u=new URL(match[1],INDEX);if(isLocal(u)&&LOCAL_ASSET.test(u.pathname))found.add(u.href);}catch{}
  }
  for(const name of ['icon-192.png','tracker-icon-original.png','rose-room.webp','rose-notebook.svg','rose-bow.svg','rose-floral.svg','room-clean-base.webp','room-decor-book-stack.webp','room-decor-candle.webp','room-decor-flower-tulip.webp','room-decor-mug.webp','room-decor-pencil-holder.webp','room-decor-plant-succulent.webp','room-magic-base.webp','room-medieval-base.webp','room-pictorial-base.webp','room-pictorial-clock.webp','room-pictorial-plant.webp','room-pictorial-shelf.webp','room-pictorial-wall.webp','room-pictorial-window.webp','room-view-beach-night.webp','room-view-beach.webp','room-view-city-night.webp','room-view-city.webp','room-view-field-night.webp','room-view-field.webp','room-view-magic-night.webp','room-view-magic.webp'])found.add(new URL('assets/'+name,SCOPE).href);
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
