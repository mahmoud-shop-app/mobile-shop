/* ستوك — service worker (18.08)
   index.html: network-first، ولو النت قطع بيرجّع النسخة المحفوظة (بيدوّر على /mobile-shop/ و /mobile-shop/index.html)
   الباقي: cache-first
   أي طلب مش من نفس الأصل (جوجل / Apps Script): شبكة بس ومش بيتكاش */
const CACHE = 'ms-v2026-12-21.03';
/* بنجيب الـscope وقت الحاجة (مش وقت تحميل الملف) عشان مفيش أي اعتماد على globals وقت التحميل */
function scopeOf() { return (self.registration && self.registration.scope) || './'; }
function shell() { var s = scopeOf(); return [s, s + 'index.html']; }

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return Promise.all(shell().concat([scopeOf() + 'manifest.webmanifest']).map(function (u) {
          return c.add(u).catch(function () {});
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        /* بيمسح كاشات النسخ بتاعتنا بس (ms-v*) — مش كاشات التطبيق (ms-id / ms-ocr-v1) */
        return Promise.all(keys.filter(function (k) { return k.indexOf('ms-v') === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return caches.open(CACHE); })
      .then(function (c) { return c.add(scopeOf() + 'index.html').catch(function () {}); })
      .then(function () { return self.clients.claim(); })
  );
});

function fromCache(req) {
  var s = scopeOf();
  return caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true })
      .then(function (m) { return m || c.match(s) || c.match(s + 'index.html') || c.match('./') || c.match('./index.html'); })
      .catch(function () { return null; });
  });
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;                 /* جوجل / Apps Script: شبكة بس */
  if (/\/engine\//.test(url.pathname)) return;                    /* محرك OCR: شبكة بس */
  if (/\/(test-[^/]*\.html|backup\.html|index-test\.html|index-backup-before-drive\.html)$/.test(url.pathname)) return;
  if (/\/board\//.test(url.pathname)) return;

  const isDoc = req.mode === 'navigate' || req.destination === 'document' ||
                url.pathname === new URL(scopeOf(), self.location.href).pathname || /\/$/.test(url.pathname) || /index\.html$/.test(url.pathname);

  if (isDoc) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) {
          const cp = r.clone();
          e.waitUntil(caches.open(CACHE).then(function (c) {
            var s = scopeOf();
          return Promise.all([c.put(req, cp.clone()), c.put(s, cp.clone()), c.put(s + 'index.html', cp)]);
          }).catch(function () {}));
        }
        return r;
      }).catch(function () {
        return fromCache(req).then(function (m) {
          return m || new Response('<h1>offline</h1>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      })
    );
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (m) { return m || fetch(req); }));
});
