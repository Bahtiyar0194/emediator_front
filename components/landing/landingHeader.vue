<template>
  <!-- Шапка публичных страниц: бренд, разделы главной, язык, вход -->
  <header class="landing-header">
    <div class="landing-container landing-header-inner">
      <nuxt-link to="/" class="landing-brand">
        <brandLogo />
      </nuxt-link>

      <nav class="landing-nav" :aria-label="$t('landing.nav.label')">
        <nuxt-link v-if="showMediators" to="/mediators" :class="{ active: route.path === '/mediators' }">
          {{ $t("landing.nav.mediators") }}
        </nuxt-link>
        <!-- На главной — якоря, на других страницах — ссылки на разделы главной -->
        <a v-for="item in sections" :key="item" :href="sectionHref(item)">{{ $t(`landing.nav.${item}`) }}</a>
      </nav>

      <div class="landing-header-actions">
        <selectLocale class="landing-header-locale" />
        <nuxt-link :to="cabinetLink" class="btn btn-primary btn-sm landing-header-login" @click="reachGoal('login')">
          <i :class="isLoggedIn ? 'ph ph-squares-four' : 'ph ph-sign-in'" aria-hidden="true"></i>
          {{ isLoggedIn ? $t("landing.nav.cabinet") : $t("landing.nav.login") }}
        </nuxt-link>
        <!-- Бургер: на экранах уже 1280 px меню разделов спрятано в выезжающую панель -->
        <button
          ref="toggle"
          type="button"
          class="landing-burger"
          :aria-expanded="open ? 'true' : 'false'"
          aria-controls="landing-mobile-menu"
          :aria-label="$t(open ? 'landing.nav.menu_close' : 'landing.nav.menu_open')"
          @click="open ? close() : show()"
        >
          <i class="ph" :class="open ? 'ph-x' : 'ph-list'" aria-hidden="true"></i>
        </button>
      </div>
    </div>

    <Transition name="landing-menu-fade">
      <div v-if="open" class="landing-menu-backdrop" aria-hidden="true" @click="close()"></div>
    </Transition>
    <Transition name="landing-menu-slide">
      <nav
        v-if="open"
        id="landing-mobile-menu"
        ref="panel"
        class="landing-menu"
        :aria-label="$t('landing.nav.label')"
      >
        <ul class="landing-menu-list">
          <li v-if="showMediators">
            <nuxt-link to="/mediators" class="landing-menu-link" :class="{ active: route.path === '/mediators' }" @click="close()">
              <span class="landing-menu-icon"><i class="ph-duotone ph-users-three" aria-hidden="true"></i></span>
              <span class="landing-menu-text">{{ $t("landing.nav.mediators") }}</span>
              <i class="ph ph-caret-right landing-menu-caret" aria-hidden="true"></i>
            </nuxt-link>
          </li>
          <li v-for="item in sections" :key="item">
            <a :href="sectionHref(item)" class="landing-menu-link" @click="close()">
              <span class="landing-menu-icon"><i class="ph-duotone" :class="icons[item]" aria-hidden="true"></i></span>
              <span class="landing-menu-text">{{ $t(`landing.nav.${item}`) }}</span>
              <i class="ph ph-caret-right landing-menu-caret" aria-hidden="true"></i>
            </a>
          </li>
        </ul>
        <div class="landing-menu-footer">
          <span class="landing-menu-footer-label">{{ $t("landing.nav.language") }}</span>
          <selectLocale />
        </div>
      </nav>
    </Transition>
  </header>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from "vue";
import selectLocale from "../ui/selectLocale.vue";
import brandLogo from "../ui/brandLogo.vue";

defineProps({
  // Пункт «Медиаторы» — когда в каталоге кто-то есть
  showMediators: { type: Boolean, default: false },
});

const route = useRoute();
const user = useSanctumUser();
// Цели Метрики отправляет страница (useMetrika вызывается один раз — в ней)
const reachGoal = inject("reachGoal", () => {});

const sections = ["features", "how", "security", "pricing", "faq", "contacts"];
const icons = {
  features: "ph-sparkle",
  how: "ph-path",
  security: "ph-shield-check",
  pricing: "ph-tag",
  faq: "ph-question",
  contacts: "ph-chat-circle-dots",
};
const onHome = computed(() => route.path === "/");
const isLoggedIn = computed(() => Boolean(user.value));
const cabinetLink = computed(() => (isLoggedIn.value ? "/dashboard" : "/auth"));
const sectionHref = (item) => `${onHome.value ? "" : "/"}#${item}`;

const open = ref(false);
const toggle = ref(null);
const panel = ref(null);
// Широкий экран: меню и так видно в шапке, панель не нужна
let wide = null;

function lockScroll(lock) {
  document.documentElement.classList.toggle("landing-menu-open", lock);
}

function onWide(e) {
  if (e.matches) close();
}

async function show() {
  open.value = true;
  lockScroll(true);
  wide = window.matchMedia("(min-width: 1280px)");
  wide.addEventListener("change", onWide);
  document.addEventListener("keydown", onKey);
  await nextTick();
  panel.value?.querySelector("a")?.focus();
}

function close(returnFocus = false) {
  if (!open.value) return;
  open.value = false;
  lockScroll(false);
  wide?.removeEventListener("change", onWide);
  document.removeEventListener("keydown", onKey);
  if (returnFocus) toggle.value?.focus();
}

function onKey(e) {
  if (e.key === "Escape") close(true);
}

// Переход на другую страницу (например, «Медиаторы») закрывает панель
watch(() => route.path, () => close());

onBeforeUnmount(() => close());
</script>
