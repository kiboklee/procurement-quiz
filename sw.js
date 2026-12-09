/* 오프라인에서도 열리도록 핵심 파일을 캐시한다. */
var CACHE = "pq-v1-20261209";
var CORE = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "data-cards.js",
  "data-ox.js",
  "data-q1.js",
  "data-q2.js",
  "data-q3.js",
  "manifest.webmanifest",
  "icon.svg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {});
        return res;
      }).catch(function () {
        return caches.match("index.html");
      });
    })
  );
});
