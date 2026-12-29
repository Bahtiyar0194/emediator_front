/* Каталог медиаторов (GET /catalog/mediators) для главной и страницы /mediators.
   Загружает сервер сайта — список попадает в код страницы и виден поисковикам.
   Ключ общий: при переходе с главной на /mediators второй раз не загружается.
   API недоступен — страница открывается с пустым каталогом */
export const useMediatorCatalog = async () => {
  const { locale } = useI18n();
  const { apiBase } = useRuntimeConfig().public;
  const lang = computed(() => (locale.value === "kk" ? "kk" : "ru"));

  const { data } = await useAsyncData(
    "mediator-catalog",
    () => $fetch("/catalog/mediators", { baseURL: apiBase, params: { lang: lang.value }, timeout: 5000, retry: 0 }).catch(() => null),
    { watch: [lang] },
  );

  return computed(() => data.value?.mediators || []);
};
