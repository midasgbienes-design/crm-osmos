// Permite abrir el sistema sin señal (sótanos, cuartos de bombas).
// Siempre intenta primero la red, así una versión nueva se ve de inmediato;
// lo guardado solo se usa cuando no hay conexión. Nunca guarda datos de Supabase.
const CACHE = "osmos-1";
const PANTALLAS = ["/", "/campo/", "/campo/visita/", "/config.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(PANTALLAS.map((p) => c.add(p)))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Si el navegador termina abriendo el archivo interno de una pantalla, se lleva a la pantalla.
  if (e.request.mode === "navigate" && url.pathname.endsWith("/index.txt")) {
    url.searchParams.delete("_rsc");
    e.respondWith(Response.redirect(url.origin + url.pathname.slice(0, -9) + url.search));
    return;
  }
  const clave = url.origin + url.pathname; // las pantallas no cambian con ?id=
  const guardar = (r) => {
    if (r.ok && r.status === 200 && !r.redirected) {
      const copia = r.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(clave, copia)).catch(() => {}));
    }
    return r;
  };
  // Archivos con hash: no cambian nunca.
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(clave).then((r) => r || fetch(e.request).then(guardar)));
    return;
  }
  e.respondWith(
    fetch(e.request).then(guardar).catch(async () => (await caches.match(clave)) || (e.request.mode === "navigate" && (await caches.match(self.location.origin + "/campo/"))) || Response.error()),
  );
});
