/* يحفظ ملفات التطبيق ليفتح بسرعة، ويعرض إشعارات الجوال حتى والتطبيق مقفل.
   يجلب دائماً أحدث نسخة أولاً، فأي تحديث تنشره يظهر للجميع مباشرة. */
const C = 'tv-v2';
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
/* إشعار من Firebase Cloud Messaging */
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { p = { notification: { body: e.data ? e.data.text() : '' } }; }
  const n = p.notification || {}, d = p.data || {};
  const title = n.title || d.title || 'ترافليانو';
  e.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || '',
    icon: 'icon-192.png', badge: 'icon-192.png',
    tag: d.id || n.tag || 'tv', renotify: true,
    dir: 'auto', lang: 'ar',
    data: { link: (p.fcmOptions && p.fcmOptions.link) || d.link || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if ('focus' in w) { w.navigate && w.url !== link ? w.focus() : w.focus(); return; } }
    return self.clients.openWindow(link);
  }));
});
