/* DURIAN HOUSE — Service Worker: cangkang aplikasi (HTML/CSS/JS) dari cache → buka ulang instan.
 * Strategi stale-while-revalidate untuk berkas situs sendiri. Permintaan ke Google Apps Script, Drive, dan font TIDAK disentuh.
 * PENTING: naikkan VERSI setiap kali Anda mengubah berkas frontend agar semua pengguna mendapat versi terbaru. */
const VERSI = 'durian-house-v2-1';
const ASET = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/core.js', 'js/pelanggan.js', 'js/staf.js', 'js/staf2.js', 'js/main.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSI).then(async c => {
    const hit = await c.match(r);
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
