/* USAR COL-18 (versión Firebase) · guarda la app en el celular para que abra rápido y sin señal.
   Siempre pide primero a internet la última versión; si no hay señal, usa la guardada.
   Los datos NO pasan por aquí: Firebase tiene su propia copia sin conexión. */
const CACHE = "usar-col18-fb-v1";
const BASE = ["./", "index.html", "fb-config.js", "fb-api.js", "manifest.webmanifest",
  "lib/firebase-app-compat.js", "lib/firebase-auth-compat.js", "lib/firebase-firestore-compat.js",
  "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("usar-col18-fb") && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const propio = u.origin === location.origin && u.pathname.startsWith(new URL("./", location).pathname);
  const cdn = u.hostname === "cdn.jsdelivr.net";
  if (!propio && !cdn) return;               // Firebase y Google se manejan solos
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || (propio ? caches.match("index.html") : undefined)))
  );
});
