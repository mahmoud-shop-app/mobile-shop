/* ستوك — service worker (18.07)
   index.html: network-first (لو النت قطع يرجّع النسخة المحفوظة)
   الباقي: cache-first
   أي طلب لجوجل / Apps Script / engine / ملفات الاختبار: شبكة بس ومش بيتكاش */
const CACHE = 'ms-v2026-12-18.07';
const SHELL = ['./index.html', './'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        /* كل ملف لوحده: لو واحد ناقص الباقي يتكاش عادي */
        return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        /* بيمسح كاشات النسخ بتاعتنا بس (ms-v*) — مش كاشات التطبيق نفسه (ms-id / ms-ocr-v1) */
        return Promise.all(keys.filter(function (k) { return k.indexOf('ms-v') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return caches.open(CACHE); })
      .then(function (c) { return c.match('./index.html').then(function (m) { return m || c.add('./index.html').catch(function () {}); }); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;                 /* جوجل / Apps Script: شبكة بس */
  if (/\/engine\//.test(url.pathname)) return;                    /* محرك OCR: شبكة بس */
  if (/\/(test-[^/]*\.html|backup\.html|index-test\.html|index-backup-before-drive\.html)$/.test(url.pathname)) return;
  if (/\/board\//.test(url.pathname)) return;

  const isDoc = req.mode === 'navigate' || /\/$/.test(url.pathname) || /index\.html$/.test(url.pathname);
  if (isDoc) {
    e.respondWith(
      fetch(req).then(function (r) {
        const cp = r.clone();
        /* waitUntil عشان الكتابة تخلص قبل ما الـworker يتقفل */
        e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, cp); }).catch(function () {}));
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('./index.html'); });
      })
    );
    return;
  }
  e.respondWith(caches.match(req).then(function (m) { return m || fetch(req); }));
});
