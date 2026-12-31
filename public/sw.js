// Сервис-воркер E-Mediator (plugins/pwa.client.js): нужен, чтобы сайт можно было установить как приложение.
// Ничего из кабинета и документов не кеширует — там личные данные сторон.
// Хранит только страницу «нет сети» и показывает её, если страница не загрузилась.
const CACHE = "emediator-offline-v1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, "/favicon.svg"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

// Только переходы между страницами; запросы к API и файлы идут как обычно, мимо воркера
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;

  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});
