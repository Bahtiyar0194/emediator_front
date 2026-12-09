/**
 * Даты в языке интерфейса.
 *
 * toLocaleString(locale, options) при каждом вызове создаёт новый Intl.DateTimeFormat —
 * на старых телефонах это одна из самых медленных операций со строками. Здесь форматтер
 * создаётся один раз на язык и переиспользуется.
 */

const DAY_OPTIONS = { year: "numeric", month: "2-digit", day: "2-digit" };
const DATE_TIME_OPTIONS = { ...DAY_OPTIONS, hour: "2-digit", minute: "2-digit", hour12: false };

const cache = new Map();

const formatter = (kind, locale, options) => {
  const key = `${kind}|${locale || ""}`;

  if (!cache.has(key)) {
    let instance;
    try {
      instance = new Intl.DateTimeFormat(locale || undefined, options);
    } catch {
      // Неизвестный код языка — формат браузера
      instance = new Intl.DateTimeFormat(undefined, options);
    }
    cache.set(key, instance);
  }

  return cache.get(key);
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// 07.12.2026
export const formatDay = (value, locale) => {
  const date = toDate(value);
  return date ? formatter("day", locale, DAY_OPTIONS).format(date) : "";
};

// 07.12.2026, 14:05
export const formatDateTime = (value, locale) => {
  const date = toDate(value);
  return date ? formatter("datetime", locale, DATE_TIME_OPTIONS).format(date) : "";
};
