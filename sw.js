/* 오프라인에서도 열리도록 핵심 파일을 캐시한다.
   내용이 바뀌면 네트워크를 먼저 확인하므로, 새 버전이 바로 반영된다. */
var CACHE = "pq-v1-20261212a";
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
  "data-practical.js",
  "data-theory.js",
  "manifest.webmanifest",
  "icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "privacy.html",
  "terms.html"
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
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {});
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match("index.html");
      });
    })
  );
});
