/**
 * Директивы полей ввода (v-mask, v-digits-only) работают только в браузере:
 * mask.client.js и digits-only.client.js. На сервере сайта нужны пустые заглушки,
 * иначе страница с таким полем при прямом открытии падает с ошибкой getSSRProps.
 */
export default defineNuxtPlugin((nuxtApp) => {
  for (const name of ["mask", "digits-only"]) {
    nuxtApp.vueApp.directive(name, { getSSRProps: () => ({}) });
  }
});
