// Service worker Kelasku. PRIVASI: halaman/RSC yang butuh login TIDAK pernah disimpan (perangkat sekolah dipakai bergantian).
// Yang di-cache hanya aset statis publik (build Next, ikon, font) + halaman offline. Navigasi gagal → offline.html.
const CACHE = "kelasku-v2"; // v1 menyimpan halaman terautentikasi → dihapus saat activate
const OFFLINE = "/offline.html";
const STATIC = /^\/(_next\/static\/|icons\/|icon\.svg$|apple-icon\.png$|favicon\.ico$)/;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("message", (e) => { if (e.data === "clear") e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k))))); });
self.addEventListener("fetch", (e) => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (STATIC.test(url.pathname)) { // aset ber-hash: cache-first
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })));
    return;
  }
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => caches.match(OFFLINE))); // tanpa menyimpan halaman
});
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || "Kelasku", { body: d.body || "", data: { href: d.href || "/" }, icon: "/icons/icon-192.png" }));
});
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil(self.clients.openWindow(e.notification.data.href)); });
