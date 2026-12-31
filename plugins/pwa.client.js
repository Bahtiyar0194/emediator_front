// Установка сайта как приложения (PWA): регистрируем public/sw.js.
// В режиме разработки не регистрируем — воркер мешал бы горячей перезагрузке
export default defineNuxtPlugin(() => {
  if (import.meta.dev || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
});
