// Адрес и название сайта нужны и тогда, когда API недоступен (SEO, Метрика)
const SITE = {
    url: 'emediator.kz',
    name: 'Emediator', // Не удалять
    site_name: 'Emediator.kz',
};

// Пока данных нет, страницы открываются с пустыми контактами, а не с ошибкой
const langs = () => ({ ru: '', kk: '' });
const empty = () => ({
    email: '',
    phone: '',
    phone_format: '',
    bin: '',
    postal_code: '',
    founder: '',
    founder_short: '',
    legal_name: langs(),
    legal_name_full: langs(),
    city: langs(),
    street: langs(),
    legal_address: langs(),
    fact_address: langs(),
});

// Копия на сервере сайта — одна на всех посетителей: API не спрашиваем на каждой странице
const CACHE_MS = 60 * 1000;
let cached = null;
let cachedAt = 0;
let pending = null;

/* Контакты и реквизиты ИП ($contacts) — из базы, таблица operator_details (GET /contacts).
   Загружает их сервер, браузер получает готовые вместе со страницей */
export default defineNuxtPlugin(async () => {
    const { apiBase } = useRuntimeConfig().public;
    const loaded = useState('contacts', () => null);
    const load = () => $fetch('/contacts', { baseURL: apiBase, timeout: 3000, retry: 0 });

    if (import.meta.server) {
        if (!pending && Date.now() - cachedAt > CACHE_MS) {
            // И после сбоя следующая попытка — через минуту: до неё отдаём прежнюю копию
            pending = load()
                .then((data) => { cached = data; })
                .catch((err) => console.error('Contacts are not loaded:', err?.message))
                .finally(() => {
                    cachedAt = Date.now();
                    pending = null;
                });
        }

        // Есть прежняя копия — отдаём её сразу, новая придёт к следующей странице
        if (!cached && pending) await pending;

        loaded.value = cached;
    }

    const contacts = reactive({ ...SITE, ...empty(), ...loaded.value });

    // Сервер их не получил — пробуем из браузера, не задерживая страницу
    if (import.meta.client && !loaded.value) {
        load().then((data) => Object.assign(contacts, data)).catch(() => {});
    }

    return {
        provide: {
            contacts
        }
    }
})
