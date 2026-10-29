// Service Worker برنامه‌ی Smart-Planner
// ۱) نمایش نوتیف (در اندروید و کروم جدید نوتیف مستقیم از صفحه کار نمی‌کنه) و باز کردن برنامه با کلیک روی نوتیف.
// ۲) آفلاین: خود برنامه و کتابخونه‌ها (پوشه‌ی lib) توی گوشی کش می‌شن تا بدون اینترنت هم باز بشه.
//    - lib/ : اول از کش (تغییر نمی‌کنن). اگه یه روز کتابخونه‌ای عوض شد، عدد CACHE رو بالا ببر.
//    - صفحه‌ی اصلی و بقیه: اول اینترنت (تا ۴ ثانیه)، اگه نبود یا کند بود از کش. پس آپدیت‌ها خودکار می‌رسن.

const CACHE = 'smart-planner-v1';
const PRECACHE = [
  'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'lib/jquery.min.js', 'lib/persian-date.min.js', 'lib/persian-datepicker.min.js', 'lib/persian-datepicker.min.css',
  'lib/sweetalert2.all.min.js', 'lib/Vazirmatn.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // هر فایل جدا؛ اگه یکی (مثلاً آیکون) روی سرور نبود، نصب خراب نشه
    await Promise.all(PRECACHE.map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('smart-planner-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req, { ignoreSearch: true });
  const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; });
  net.catch(() => {});
  if (!cached) {
    try { return await net; } catch (e) {
      const home = await cache.match(new URL('index.html', self.registration.scope).href);
      if (home && req.mode === 'navigate') return home;
      throw e;
    }
  }
  try { return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]); }
  catch (e) { return cached; }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // ntfy، ملی‌پیامک و ... دست‌نخورده
  if (url.pathname.includes('/lib/')) e.respondWith(cacheFirst(req));
  else e.respondWith(networkFirst(req));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./');
    })
  );
});
