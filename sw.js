const CACHE_NAME = "barber-salon-v6";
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
  "./assets/icon-client.png",
  "./assets/icon-admin.png",
  "./assets/images/auth-bg.jpg",
  "./assets/images/slide-1.jpg",
  "./assets/images/slide-2.jpg",
  "./assets/images/slide-3.jpg",
];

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

  event.respondWith(
    fetch(req.url, { cache: "no-cache" })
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
