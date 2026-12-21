"use strict";
const CACHE = "meu-aluguel-tenant-v18";
const FILES = ["./", "./index.html", "./portal.js", "./payment-alerts.js", "./tenant-invitations.js?v=18", "./late-charge-calculations.js?v=1", "./portal.css", "./manifest.webmanifest?v=18", "./192.png", "./512.png"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith("meu-aluguel-demo-v") || key.startsWith("meu-aluguel-tenant-v")) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || !FILES.map(path => new URL(path, self.registration.scope).href).includes(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match(event.request))));
});
