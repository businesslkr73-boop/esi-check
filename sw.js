// 앱 파일을 모두 받아 두고 인터넷 없이도 연다. NAME과 FILES는 build-web.mjs가 채운다. 점검 기록은 여기를 지나지 않는다.
const NAME = 'esi-0.14.0-ff9b1a32da', FILES = ["./","app.css","app.js","bg.jpg","icon-180.png","icon-192.png","icon-512.png","logo.png","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('esi-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
