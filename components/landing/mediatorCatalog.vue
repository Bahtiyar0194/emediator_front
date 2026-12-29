<template>
  <!-- Каталог медиаторов (договор присоединения, раздел 8).
       teaser — блок на главной: первые три и ссылка на /mediators; меньше трёх — блока нет.
       Иначе — полный список страницы /mediators с фильтрами -->
  <section v-if="!teaser || mediators.length >= TEASER" :id="teaser ? 'mediators' : null" class="landing-section">
    <div class="landing-container">
      <h2 v-if="teaser" v-reveal class="landing-section-title">{{ $t("landing.catalog.teaser_title") }}</h2>
      <h1 v-else class="landing-section-title">{{ $t("landing.catalog.title") }}</h1>
      <p v-reveal="1" class="landing-section-lead">{{ $t("landing.catalog.lead") }}</p>

      <!-- Фильтры: только значения, которые есть у медиаторов каталога. Города нет: медиация онлайн -->
      <div v-if="!teaser && mediators.length" class="catalog-filters">
        <label class="catalog-filter">
          <span class="sr-only">{{ $t("landing.catalog.filter_language") }}</span>
          <i class="bi bi-translate" aria-hidden="true"></i>
          <select v-model="filters.language">
            <option value="">{{ $t("landing.catalog.all_languages") }}</option>
            <option v-for="code in languages" :key="code" :value="code">{{ $t(`pages.profile.languages.${code}`) }}</option>
          </select>
        </label>
        <label class="catalog-filter">
          <span class="sr-only">{{ $t("landing.catalog.filter_category") }}</span>
          <i class="bi bi-briefcase" aria-hidden="true"></i>
          <select v-model="filters.category">
            <option value="">{{ $t("landing.catalog.all_categories") }}</option>
            <option v-for="code in categories" :key="code" :value="code">{{ $t(`pages.profile.specializations.${code}`) }}</option>
          </select>
        </label>
      </div>

      <div v-if="filtered.length" class="catalog-grid">
        <!-- Сетка: фото слева, рядом данные; виды дел и кнопка — под данными (на телефоне — во всю ширину) -->
        <article v-for="m in shown" :key="m.id" class="landing-card catalog-card">
          <img v-if="m.avatar" :src="photoUrl(m)" :alt="m.name" loading="lazy" decoding="async" class="catalog-photo" />

          <div class="catalog-info">
            <h3 class="catalog-name">{{ m.name }}</h3>
            <!-- Надписи идут друг за другом, как текст, и переносятся, когда не помещаются -->
            <p class="catalog-meta-row">
              <span>
                <i class="bi bi-people" aria-hidden="true"></i>
                {{ m.association_name_short }}
              </span>
              <span v-if="m.city">
                <i class="bi bi-geo-alt" aria-hidden="true"></i>
                {{ m.city }}
              </span>
              <span>
                <i class="bi bi-translate" aria-hidden="true"></i>
                {{ languageNames(m) }}
              </span>
              <span>
                <i class="bi bi-file-earmark-check" aria-hidden="true"></i>
                {{ $t("landing.catalog.mediations", { count: m.mediations }) }}
              </span>
            </p>
          </div>

          <div class="badge-wrap catalog-wide">
            <span v-for="code in m.specializations" :key="code" class="badge badge-sm badge-light">
              {{ $t(`pages.profile.specializations.${code}`) }}
            </span>
          </div>

          <div class="catalog-wide catalog-actions">
            <button type="button" class="btn btn-primary full" @click="open(m)">
              {{ $t("landing.catalog.details") }}
            </button>
          </div>
        </article>
      </div>

      <div v-else-if="!mediators.length" class="catalog-empty">
        <p class="mb-0">{{ $t("landing.catalog.none") }}</p>
      </div>
      <div v-else class="catalog-empty">
        <p class="mb-3">{{ $t("landing.catalog.empty") }}</p>
        <button type="button" class="btn btn-light btn-sm" @click="resetFilters">{{ $t("landing.catalog.reset") }}</button>
      </div>

      <div v-if="teaser" class="flex justify-center mt-8">
        <nuxt-link to="/mediators" class="btn btn-primary" @click="reachGoal('catalog_all')">
          {{ $t("landing.catalog.all", { count: mediators.length }) }}
          <i class="bi bi-arrow-right" aria-hidden="true"></i>
        </nuxt-link>
      </div>
      <div v-else-if="filtered.length > limit" class="flex justify-center mt-8">
        <button type="button" class="btn btn-light" @click="limit += PAGE">
          {{ $t("landing.catalog.more") }}
        </button>
      </div>

      <p v-if="!teaser" class="landing-areas-note">
        <i class="bi bi-info-circle" aria-hidden="true"></i>
        {{ $t("landing.catalog.note") }}
      </p>
    </div>

    <!-- Профиль медиатора -->
    <modal :show="Boolean(current)" :onClose="close" :className="'modal-lg'" :showLoader="false" :closeOnClickSelf="true">
      <template v-slot:header_content>
        <h3>{{ current?.name }}</h3>
      </template>
      <template v-slot:body_content>
        <div v-if="current" class="catalog-profile">
          <div class="catalog-card-head">
            <img v-if="current.avatar" :src="photoUrl(current)" :alt="current.name" class="catalog-photo catalog-photo-lg" />
            <div class="min-w-0">
              <p class="catalog-meta">{{ current.association_name_full }}</p>
              <p v-if="current.city" class="catalog-meta">
                <i class="bi bi-geo-alt" aria-hidden="true"></i>
                {{ current.city }}
              </p>
              <p class="catalog-meta">
                <i class="bi bi-file-earmark-check" aria-hidden="true"></i>
                {{ $t("landing.catalog.mediations", { count: current.mediations }) }}
              </p>
            </div>
          </div>

          <dl class="catalog-facts">
            <div>
              <dt>{{ $t("landing.catalog.certificate") }}</dt>
              <dd>
                {{ $t("landing.catalog.cert_value", { num: current.cert_num, date: formatDateOnly(current.cert_date) }) }}
                <a v-if="registryLink" :href="registryLink" target="_blank" rel="noopener noreferrer nofollow" class="catalog-link">
                  {{ $t("landing.catalog.registry") }}
                  <i class="pi pi-external-link text-xs" aria-hidden="true"></i>
                </a>
              </dd>
            </div>
            <div>
              <dt>{{ $t("landing.catalog.languages") }}</dt>
              <dd>{{ languageNames(current) }}</dd>
            </div>
            <div>
              <dt>{{ $t("landing.catalog.categories") }}</dt>
              <dd>{{ current.specializations.map((code) => $t(`pages.profile.specializations.${code}`)).join(", ") }}</dd>
            </div>
            <div>
              <dt>{{ $t("landing.catalog.about") }}</dt>
              <dd class="whitespace-pre-line">{{ current.about }}</dd>
            </div>
          </dl>

          <!-- Телефон — по кнопке: в общем списке его нет -->
          <div class="btn-wrap mt-5">
            <template v-if="phone">
              <a :href="`tel:+${phone.digits}`" class="btn btn-primary" @click="reachGoal('catalog_call')">
                <i class="bi bi-telephone" aria-hidden="true"></i> {{ phone.phone }}
              </a>
              <a :href="`https://wa.me/${phone.digits}`" target="_blank" rel="noopener" class="btn btn-success" @click="reachGoal('catalog_whatsapp')">
                <i class="bi bi-whatsapp" aria-hidden="true"></i> WhatsApp
              </a>
            </template>
            <button v-else type="button" class="btn btn-primary" :disabled="phoneLoading" @click="showPhone">
              <i class="bi" :class="phoneLoading ? 'bi-arrow-repeat catalog-spin' : 'bi-telephone'" aria-hidden="true"></i>
              {{ $t("landing.catalog.show_phone") }}
            </button>
          </div>
          <p v-if="phoneError" class="catalog-error" role="alert">{{ $t("landing.catalog.phone_error") }}</p>
        </div>
      </template>
    </modal>
  </section>
</template>

<script setup>
import { computed, inject, reactive, ref, watch } from "vue";
import modal from "../ui/modal.vue";
import { formatDateOnly } from "../../utils/formatDate";

const PAGE = 6;
const TEASER = 3;

const props = defineProps({
  // Список с сервера (GET /catalog/mediators), уже в порядке показа
  mediators: { type: Array, default: () => [] },
  // Блок на главной: без фильтров, первые три и кнопка «Все медиаторы»
  teaser: { type: Boolean, default: false },
});

const { t } = useI18n();
const { apiBase } = useRuntimeConfig().public;
// Цели Метрики отправляет страница: useMetrika вызывается один раз — в ней
const reachGoal = inject("reachGoal", () => {});

const filters = reactive({ language: "", category: "" });
const limit = ref(PAGE);

const unique = (values) => [...new Set(values.filter(Boolean))];
const languages = computed(() => unique(props.mediators.flatMap((m) => m.languages)));
const categories = computed(() => unique(props.mediators.flatMap((m) => m.specializations)));

const filtered = computed(() =>
  props.mediators.filter(
    (m) =>
      (!filters.language || m.languages.includes(filters.language)) &&
      (!filters.category || m.specializations.includes(filters.category)),
  ),
);
const shown = computed(() => filtered.value.slice(0, props.teaser ? TEASER : limit.value));

// Новые условия — снова с начала списка
watch(filters, () => (limit.value = PAGE));

const resetFilters = () => Object.assign(filters, { language: "", category: "" });

const photoUrl = (m) => `${apiBase}/auth/get_avatar/${m.avatar}`;
const languageNames = (m) => m.languages.map((code) => t(`pages.profile.languages.${code}`)).join(", ");

/* ---------- Профиль и телефон ---------- */

const current = ref(null);
const phone = ref(null);
const phoneLoading = ref(false);
const phoneError = ref(false);

// Ссылку на реестр вписал сам медиатор: открываем только http(s)
const registryLink = computed(() => (/^https?:\/\//i.test(current.value?.registry_url || "") ? current.value.registry_url : null));

const open = (m) => {
  current.value = m;
  phone.value = null;
  phoneError.value = false;
  reachGoal("catalog_profile");
};

const close = () => (current.value = null);

const showPhone = async () => {
  const id = current.value.id;
  phoneLoading.value = true;
  phoneError.value = false;

  try {
    const data = await $fetch(`/catalog/mediators/${id}/phone`, { baseURL: apiBase, timeout: 10000, retry: 0 });
    if (current.value?.id === id) phone.value = data;
    reachGoal("catalog_phone");
  } catch {
    phoneError.value = true;
  } finally {
    phoneLoading.value = false;
  }
};

/* Появление при прокрутке — та же директива, что на главной */
const vReveal = {
  mounted(el, binding) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.setProperty("--reveal-delay", `${(Number(binding.value) || 0) * 90}ms`);
    el.classList.add("reveal");

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        el.classList.add("revealed");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    observer.observe(el);
  },
};
</script>
