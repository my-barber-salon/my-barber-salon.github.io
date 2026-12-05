const CACHE_NAME = "barber-salon-v7";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./css/style.css?v=6",
  "./css/admin.css?v=4",
  "./js/firebase-config.js",
  "./js/auth.js",
  "./js/client.js?v=6",
  "./js/admin.js?v=4",
  "./manifest.json",
  "./manifest-admin.json",
];

function fetchWithTimeout(url, options = {}, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
    fetch(url, options)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          STATIC_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: "no-cache" })),
          ),
        ),
      ),
  );
  self.skipWaiting();
});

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

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // الصور: من الكاش فوراً لو موجودة، وإلا من النت مع حفظها
  if (url.pathname.includes("/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      }),
    );
    return;
  }

  // ملفات الكود: نت بمهلة 3 ثوانٍ، ولو بطيء يرجع للكاش فوراً
  event.respondWith(
    fetchWithTimeout(req.url, { cache: "no-cache" }, 3000)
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
