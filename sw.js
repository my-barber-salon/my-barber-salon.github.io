const CACHE_NAME = "barber-salon-v1";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./css/style.css?v=3",
  "./css/admin.css?v=3",
  "./js/firebase-config.js",
  "./js/auth.js",
  "./js/client.js?v=3",
  "./js/admin.js?v=3",
  "./manifest.json",
  "./manifest-admin.json",
  "./assets/icon-client.svg",
  "./assets/icon-admin.svg",
];

// التثبيت وتخزين الهيكل الأساسي
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url))),
      ),
  );
  self.skipWaiting();
});

// التفعيل وحذف أي كاش قديم تلقائياً
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

// استراتيجية Network-First لملفات التطبيق فقط (تجاهل Firebase والروابط الخارجية)
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return networkRes;
      })
      .catch(() => caches.match(req)),
  );
});
