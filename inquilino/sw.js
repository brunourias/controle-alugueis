// Somente recursos estáticos do portal. Dados do contrato exigem conexão.
const cacheName='meu-aluguel-v1';
const files=['./','./portal.js','./manifest.webmanifest','./192.png','./512.png'].map(path=>new URL(path,self.registration.scope).href);
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
self.onfetch=e=>{
  if(files.includes(e.request.url)) e.respondWith(fetch(e.request).catch(()=>caches.open(cacheName).then(cache=>cache.match(e.request))));
};
