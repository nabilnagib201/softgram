/* SoftWeb service worker — بيخلي التطبيق يفتح بسرعة وبدون نت */
const CACHE = 'softweb-v6';
const SHELL = [
  './',
  'index.html',
  'login.html',
  'explore.html',
  'messages.html',
  'chat.html',
  'notifications.html',
  'profile.html',
  'post.html',
  'style.css',
  'icons.js',
  'ui.js',
  'features.js',
  'app.js',
  'auth.js',
  'messages.js',
  'chat.js',
  'manifest.json',
  'icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // البيانات دايمًا من الشبكة

  // صفحات: نجرب الشبكة الأول، ولو مفيش نت نرجع النسخة المحفوظة
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('index.html')))
    );
    return;
  }

  // ملفات ثابتة: الشبكة الأول (عشان أي تحديث يوصل من أول تحميل)
  // ولو مفيش نت نرجع النسخة المحفوظة
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('index.html')))
  );
});
