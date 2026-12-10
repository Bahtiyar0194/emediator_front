/**
 * Ошибка загрузки JS-файла сборки (chunk), подключаемого через import().
 *
 * Бывает после выкладки: вкладка открыта со старой сборкой, а её файлы на сервере
 * уже заменены новыми. Повтор не помогает — браузер просит тот же старый файл;
 * помогает только перезагрузка страницы.
 *
 * Переходы между страницами Nuxt перезагружает сам (emitRouteChunkError: automatic),
 * а import() внутри компонентов (просмотрщик PDF) — нет: это делаем мы.
 */
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading chunk .+ failed/i;

export const isChunkLoadError = (error) => CHUNK_ERROR.test(String(error?.message || error || ""));
