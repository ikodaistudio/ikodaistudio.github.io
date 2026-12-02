// AmpRack: funziona anche offline. Prima prova la rete (così prende sempre l'ultima versione), se manca usa la copia salvata.
const C='amprack-v1';
const SHELL=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png',
 'fonts/manrope-latin-400-normal.woff2','fonts/manrope-latin-500-normal.woff2','fonts/manrope-latin-600-normal.woff2','fonts/manrope-latin-700-normal.woff2','fonts/manrope-latin-800-normal.woff2',
 'fonts/dm-mono-latin-400-normal.woff2','fonts/dm-mono-latin-500-normal.woff2','fonts/saira-stencil-one-latin-400-normal.woff2'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('/note.json')) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const cp=r.clone(); caches.open(C).then(c=>c.put(e.request,cp)); } return r; })
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
