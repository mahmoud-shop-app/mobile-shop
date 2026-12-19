/* ستوك — service worker
   index.html: network-first (لو النت قطع يرجّع النسخة المحفوظة)
   الباقي: cache-first
   أي طلب لجوجل / Apps Script / engine / ملفات الاختبار: شبكة بس ومش بيتكاش */
const CACHE = 'ms-v2026-12-18.06';
const SHELL = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        /* كل ملف لوحده: لو واحد ناقص (زي manifest على البريفيو) الباقي يتكاش عادي */
        return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;                 /* جوجل / Apps Script: شبكة بس */
  if (/\/engine\//.test(url.pathname)) return;                    /* محرك OCR 15 ميجا: شبكة بس */
  if (/\/(test-[^/]*\.html|board\/.*|backup\.html|index-test\.html|index-backup-before-drive\.html)$/.test(url.pathname)) return;

  const isDoc = req.mode === 'navigate' || /\/$/.test(url.pathname) || /index\.html$/.test(url.pathname);
  if (isDoc) {
    e.respondWith(
      fetch(req).then(function (r) {
        const cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('./index.html'); });
      })
    );
    return;
  }
  e.respondWith(caches.match(req).then(function (m) { return m || fetch(req); }));
});
