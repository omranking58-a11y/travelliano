/* يحفظ ملفات التطبيق ليفتح بسرعة ويعمل لحظات انقطاع الإنترنت.
   يجلب دائماً أحدث نسخة أولاً، فأي تحديث تنشره يظهر للجميع مباشرة. */
const C = 'tv-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
