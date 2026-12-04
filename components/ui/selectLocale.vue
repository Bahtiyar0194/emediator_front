<template>
  <!-- Переключатель языка интерфейса: сегменты «Қаз | Рус» -->
  <div class="locale-switch" role="group" :aria-label="localeNames">
    <button
      v-for="l in locales"
      :key="l.code"
      type="button"
      class="locale-switch-item"
      :class="{ active: l.code === locale }"
      :aria-pressed="l.code === locale ? 'true' : 'false'"
      :title="l.name"
      @click="changeLocale(l.code)"
    >
      {{ l.short_name }}
    </button>
  </div>
</template>
<script setup>
import { computed, ref } from "vue";
import { useNuxtApp } from "nuxt/app";
import { useRouter } from "nuxt/app";

const { locale, locales, setLocale, setLocaleCookie } = useI18n();
const authUser = useSanctumUser();
const router = useRouter();
const { $axiosPlugin } = useNuxtApp();

// Подпись группы для экранного диктора: «Қазақша / Русский»
const localeNames = computed(() => locales.value.map((l) => l.name).join(" / "));

const switching = ref(false);

const changeLocale = async (value) => {
  // Уже выбран или переключение идёт — не перезагружаем страницу
  if (value === locale.value || switching.value) return;

  switching.value = true;

  // Cookie с языком записываем до перезагрузки и дожидаемся смены языка.
  // Иначе запрос уходит со старой cookie: сервер рисует страницу на прежнем языке,
  // а в браузере она оживает на новом — тексты на одном языке, переключатель на другом.
  setLocaleCookie(value);
  await setLocale(value);

  if (authUser.value) {
    await $axiosPlugin
      .post("auth/change_language/" + value)
      .then(() => {
        window.location.reload();
      })
      .catch((err) => {
        switching.value = false;

        if (err.response) {
          router.push({
            path: "/error",
            query: {
              status: err.response.status,
              message: err.response.data.message,
              url: err.request.responseURL,
            },
          });
        } else {
          router.push("/error");
        }
      });
  } else {
    window.location.reload();
  }
};
</script>
