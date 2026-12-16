/* Яндекс Метрика — только для страницы, которая вызвала useMetrika() (сейчас это главная).
   В кабинете и на страницах документов видны ФИО, ИИН и тексты соглашений, а адрес
   /document?q=… содержит идентификатор документа: туда счётчик попадать не должен.
   Страницы сменяются без перезагрузки, поэтому при уходе счётчик выключается (destruct). */
const COUNTER_ID = 115132162;
const TAG_URL = "https://mc.yandex.ru/metrika/tag.js";

let tagPromise = null;

const loadTag = () => {
  if (tagPromise) return tagPromise;

  window.ym =
    window.ym ||
    function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
  window.ym.l = Date.now();

  tagPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = TAG_URL;
    script.onload = resolve;
    script.onerror = () => {
      // Блокировщик рекламы или нет сети — сайт работает без счётчика
      tagPromise = null;
      script.remove();
      reject(new Error("metrika"));
    };
    document.head.appendChild(script);
  });

  return tagPromise;
};

// Откуда пришли. У своих страниц — только домен: в полном адресе может быть идентификатор
// документа. Пустую строку передавать нельзя: Метрика тогда сама возьмёт document.referrer
const safeReferrer = () => {
  if (!document.referrer) return "";

  const home = `${location.origin}/`;
  return document.referrer.startsWith(home) ? home : document.referrer;
};

export const useMetrika = () => {
  const { $contacts } = useNuxtApp();
  let mounted = false;
  let started = false;

  onMounted(async () => {
    mounted = true;

    // Только боевой сайт: локальные проверки не портят статистику
    if (location.hostname.replace(/^www\./, "") !== $contacts.url) return;

    // Адрес и источник — сразу: пока скрипт грузится, человек может уйти на другую страницу
    const url = location.origin + location.pathname + location.search;
    const referrer = safeReferrer();

    try {
      await loadTag();
    } catch {
      return;
    }

    if (!mounted) return;

    // init сам отправляет просмотр страницы — отдельный hit удвоил бы посещаемость
    window.ym(COUNTER_ID, "init", {
      url,
      referrer,
      webvisor: false,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
    });
    started = true;
  });

  onBeforeUnmount(() => {
    mounted = false;
    if (started) window.ym(COUNTER_ID, "destruct");
    started = false;
  });

  // Цель (JavaScript-событие в настройках Метрики)
  const reachGoal = (goal) => {
    if (started) window.ym(COUNTER_ID, "reachGoal", goal);
  };

  return { reachGoal };
};
