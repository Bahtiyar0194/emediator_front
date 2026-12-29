<template>
  <!-- Шапка публичных страниц: бренд, разделы главной, язык, вход -->
  <header class="landing-header">
    <div class="landing-container landing-header-inner">
      <nuxt-link to="/" class="landing-brand" aria-label="E-Mediator">
        <span class="db__brand-mark" aria-hidden="true">E</span>
        <span class="landing-brand-name">E-Mediator</span>
      </nuxt-link>

      <nav class="landing-nav" :aria-label="$t('landing.nav.label')">
        <nuxt-link v-if="showMediators" to="/mediators" :class="{ active: route.path === '/mediators' }">
          {{ $t("landing.nav.mediators") }}
        </nuxt-link>
        <!-- На главной — якоря, на других страницах — ссылки на разделы главной -->
        <a v-for="item in sections" :key="item" :href="`${onHome ? '' : '/'}#${item}`">{{ $t(`landing.nav.${item}`) }}</a>
      </nav>

      <div class="landing-header-actions">
        <selectLocale />
        <nuxt-link :to="cabinetLink" class="btn btn-primary btn-sm landing-header-login" @click="reachGoal('login')">
          <i :class="isLoggedIn ? 'bi bi-grid' : 'bi bi-box-arrow-in-right'" aria-hidden="true"></i>
          {{ isLoggedIn ? $t("landing.nav.cabinet") : $t("landing.nav.login") }}
        </nuxt-link>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed, inject } from "vue";
import selectLocale from "../ui/selectLocale.vue";

defineProps({
  // Пункт «Медиаторы» — когда в каталоге кто-то есть
  showMediators: { type: Boolean, default: false },
});

const route = useRoute();
const user = useSanctumUser();
// Цели Метрики отправляет страница (useMetrika вызывается один раз — в ней)
const reachGoal = inject("reachGoal", () => {});

const sections = ["features", "how", "security", "pricing", "faq", "contacts"];
const onHome = computed(() => route.path === "/");
const isLoggedIn = computed(() => Boolean(user.value));
const cabinetLink = computed(() => (isLoggedIn.value ? "/dashboard" : "/auth"));
</script>
