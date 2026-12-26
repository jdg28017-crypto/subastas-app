// Offline mínimo: los ficheros de la app en caché; siempre se intenta la red primero y la caché es el respaldo.
const V = "subastas-v4", FICHEROS = ["./", "index.html", "app.js", "estilo.css", "manifest.json", "icono.svg", "icono-192.png", "icono-512.png", "icono-180.png"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(FICHEROS))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("subastas-") && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;
  if (u.pathname.endsWith("data.json")) {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put("data.json", c)); }
      return r.ok ? r : caches.match("data.json").then((g) => g || r);
    }).catch(() => caches.match("data.json")));
  } else {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
  }
});
