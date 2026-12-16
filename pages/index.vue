<template>
  <div class="landing">
    <!-- Шапка: бренд, якоря разделов, язык, вход -->
    <header class="landing-header">
      <div class="landing-container landing-header-inner">
        <nuxt-link to="/" class="landing-brand" aria-label="E-Mediator">
          <span class="db__brand-mark" aria-hidden="true">E</span>
          <span class="landing-brand-name">E-Mediator</span>
        </nuxt-link>

        <nav class="landing-nav" :aria-label="$t('landing.nav.label')">
          <a v-for="item in navItems" :key="item" :href="`#${item}`">{{ $t(`landing.nav.${item}`) }}</a>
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

    <main>
      <!-- Первый экран -->
      <section class="landing-hero">
        <div class="landing-container landing-hero-inner">
          <div class="landing-hero-text">
            <span class="landing-badge">
              <i class="bi bi-patch-check" aria-hidden="true"></i>
              {{ $t("landing.hero.badge") }}
            </span>
            <h1 class="landing-hero-title">{{ $t("landing.hero.title") }}</h1>
            <p class="landing-hero-lead">{{ $t("landing.hero.text") }}</p>

            <div class="landing-hero-actions">
              <nuxt-link :to="cabinetLink" class="btn btn-primary btn-lg landing-cta" @click="reachGoal('start')">
                {{ isLoggedIn ? $t("landing.nav.cabinet") : $t("landing.hero.start") }}
                <i class="bi bi-arrow-right" aria-hidden="true"></i>
              </nuxt-link>
              <a href="#how" class="btn btn-light btn-lg landing-cta">{{ $t("landing.hero.how") }}</a>
            </div>
            <p class="landing-hero-note">
              <i class="bi bi-key" aria-hidden="true"></i>
              {{ $t("landing.hero.note") }}
            </p>
          </div>

          <!-- Иллюстрация: карточка соглашения со статусами подписей -->
          <div class="landing-mock" aria-hidden="true">
            <div class="landing-mock-head">
              <span class="landing-mock-icon"><i class="bi bi-file-earmark-text"></i></span>
              <div class="min-w-0">
                <p class="landing-mock-title">{{ $t("landing.mock.title") }}</p>
                <p class="landing-mock-sub">{{ $t("landing.mock.type") }}</p>
              </div>
            </div>
            <ul class="landing-mock-list">
              <li v-for="row in mockRows" :key="row.key" class="landing-mock-row">
                <span class="landing-mock-avatar" :class="row.state">
                  <i :class="row.icon"></i>
                </span>
                <span class="landing-mock-name">{{ $t(`landing.mock.${row.key}`) }}</span>
                <span class="landing-mock-status" :class="row.state">{{ $t(`landing.mock.${row.state}`) }}</span>
              </li>
            </ul>
            <div class="landing-mock-progress"><span style="width: 66%"></span></div>
            <p class="landing-mock-foot">
              <i class="bi bi-shield-check"></i>
              {{ $t("landing.mock.foot") }}
            </p>
          </div>
        </div>
      </section>

      <!-- Для кого -->
      <section class="landing-section">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.audience.title") }}</h2>
          <div class="landing-audience">
            <article v-for="(group, i) in audience" :key="group.key" v-reveal="i + 1" class="landing-card landing-audience-card">
              <span class="landing-icon"><i :class="group.icon" aria-hidden="true"></i></span>
              <h3 class="landing-card-title">{{ $t(`landing.audience.${group.key}.title`) }}</h3>
              <ul class="landing-checklist">
                <li v-for="n in group.points" :key="n">
                  <i class="bi bi-check2" aria-hidden="true"></i>
                  {{ $t(`landing.audience.${group.key}.p${n}`) }}
                </li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <!-- Возможности -->
      <section id="features" class="landing-section landing-section-muted">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.features.title") }}</h2>
          <p v-reveal="1" class="landing-section-lead">{{ $t("landing.features.lead") }}</p>
          <div class="landing-features">
            <article v-for="(f, i) in features" :key="f.key" v-reveal="(i % 3) + 1" class="landing-card">
              <span class="landing-icon"><i :class="f.icon" aria-hidden="true"></i></span>
              <h3 class="landing-card-title">{{ $t(`landing.features.${f.key}.title`) }}</h3>
              <p class="landing-card-text">{{ $t(`landing.features.${f.key}.text`) }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Как это работает -->
      <section id="how" class="landing-section">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.how.title") }}</h2>
          <ol class="landing-steps">
            <li v-for="n in 4" :key="n" v-reveal="n" class="landing-step">
              <span class="landing-step-num">{{ n }}</span>
              <h3 class="landing-card-title">{{ $t(`landing.how.s${n}.title`) }}</h3>
              <p class="landing-card-text">{{ $t(`landing.how.s${n}.text`) }}</p>
            </li>
          </ol>
        </div>
      </section>

      <!-- Безопасность -->
      <section id="security" class="landing-section landing-section-muted">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.security.title") }}</h2>
          <p v-reveal="1" class="landing-section-lead">{{ $t("landing.security.lead") }}</p>
          <div class="landing-security">
            <article v-for="(item, i) in security" :key="item.key" v-reveal="i + 1" class="landing-card">
              <span class="landing-icon"><i :class="item.icon" aria-hidden="true"></i></span>
              <h3 class="landing-card-title">{{ $t(`landing.security.${item.key}.title`) }}</h3>
              <p class="landing-card-text">{{ $t(`landing.security.${item.key}.text`) }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Отрасли права -->
      <section class="landing-section">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.areas.title") }}</h2>
          <p v-reveal="1" class="landing-section-lead">{{ $t("landing.areas.lead") }}</p>
          <div class="landing-areas">
            <article v-for="(a, i) in areas" :key="a.key" v-reveal="(i % 2) + 1" class="landing-card">
              <div class="landing-area-head">
                <span class="landing-icon"><i :class="a.icon" aria-hidden="true"></i></span>
                <h3 class="landing-card-title mb-0">{{ $t(`landing.areas.${a.key}.title`) }}</h3>
              </div>
              <p class="landing-card-text">{{ $t(`landing.areas.${a.key}.items`) }}</p>
            </article>
          </div>
          <p v-reveal class="landing-areas-note">
            <i class="bi bi-pencil-square" aria-hidden="true"></i>
            {{ $t("landing.areas.custom") }}
          </p>
        </div>
      </section>

      <!-- Стоимость -->
      <section id="pricing" class="landing-section landing-section-muted">
        <div class="landing-container">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.pricing.title") }}</h2>
          <div class="landing-pricing">
            <article v-reveal="1" class="landing-card landing-price-card">
              <span class="landing-icon"><i class="bi bi-people" aria-hidden="true"></i></span>
              <h3 class="landing-card-title">{{ $t("landing.pricing.parties.title") }}</h3>
              <p class="landing-price-value">{{ $t("landing.pricing.parties.value") }}</p>
              <p class="landing-card-text">{{ $t("landing.pricing.parties.text") }}</p>
            </article>
            <article v-reveal="2" class="landing-card landing-price-card featured">
              <span class="landing-icon"><i class="bi bi-briefcase" aria-hidden="true"></i></span>
              <h3 class="landing-card-title">{{ $t("landing.pricing.mediators.title") }}</h3>
              <p class="landing-price-value">{{ $t("landing.pricing.mediators.value") }}</p>
              <ul class="landing-checklist">
                <li v-for="n in 4" :key="n">
                  <i class="bi bi-check2" aria-hidden="true"></i>
                  {{ $t(`landing.pricing.mediators.p${n}`) }}
                </li>
              </ul>
              <nuxt-link :to="cabinetLink" class="btn btn-primary full mt-auto" @click="reachGoal('start_pricing')">
                {{ isLoggedIn ? $t("landing.nav.cabinet") : $t("landing.pricing.try") }}
              </nuxt-link>
            </article>
          </div>
        </div>
      </section>

      <!-- Вопросы -->
      <section id="faq" class="landing-section">
        <div class="landing-container landing-faq-wrap">
          <h2 v-reveal class="landing-section-title">{{ $t("landing.faq.title") }}</h2>
          <div class="landing-faq">
            <details v-for="n in 6" :key="n" v-reveal="Math.min(n, 4)" class="landing-faq-item">
              <summary>
                {{ $t(`landing.faq.q${n}`) }}
                <i class="bi bi-chevron-down" aria-hidden="true"></i>
              </summary>
              <p>
                {{ $t(`landing.faq.a${n}`) }}
                <a v-if="n === 2" :href="edsHelpUrl" target="_blank" rel="noopener noreferrer">
                  {{ $t("pages.auth.help.get_eds") }}
                  <i class="pi pi-external-link text-xs" aria-hidden="true"></i>
                </a>
              </p>
            </details>
          </div>
        </div>
      </section>

      <!-- Контакты -->
      <section id="contacts" class="landing-section landing-section-muted">
        <div class="landing-container">
          <div v-reveal class="landing-contact">
            <div>
              <h2 class="landing-contact-title">{{ $t("landing.contacts.title") }}</h2>
              <p class="landing-card-text mb-0">{{ $t("landing.contacts.text") }}</p>
            </div>
            <div class="landing-contact-actions">
              <a :href="`https://wa.me/${phoneDigits}`" target="_blank" rel="noopener" class="btn btn-success" @click="reachGoal('whatsapp')">
                <i class="bi bi-whatsapp" aria-hidden="true"></i> WhatsApp
              </a>
              <a :href="`tel:+${phoneDigits}`" class="btn btn-light" @click="reachGoal('phone')">
                <i class="bi bi-telephone" aria-hidden="true"></i> {{ $contacts.phone_format }}
              </a>
              <a :href="`mailto:${$contacts.email}`" class="btn btn-light" @click="reachGoal('email')">
                <i class="bi bi-envelope" aria-hidden="true"></i> {{ $contacts.email }}
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="landing-footer">
      <div class="landing-container landing-footer-inner">
        <div>
          <p class="landing-footer-brand">
            <span class="db__brand-mark" aria-hidden="true">E</span>
            E-Mediator
          </p>
          <p>{{ $t("site.description") }}</p>
        </div>
        <div>
          <p>{{ $contacts.legal_name[lang] }}</p>
          <p>{{ $t("landing.footer.bin") }}: {{ $contacts.bin }}</p>
          <p>{{ $contacts.legal_address[lang] }}</p>
        </div>
        <div class="landing-footer-links">
          <button type="button" class="landing-footer-link" @click="policyVisible = true">
            {{ $t("pages.privacy-policy.title") }}
          </button>
          <p>© {{ year }} {{ $contacts.site_name }}</p>
        </div>
      </div>
    </footer>

    <modal
      :show="policyVisible"
      :onClose="() => (policyVisible = false)"
      :className="'modal-full'"
      :showLoader="false"
      :closeOnClickSelf="true"
    >
      <template v-slot:header_content>
        <h3>{{ $t("pages.privacy-policy.title") }}</h3>
      </template>
      <template v-slot:body_content>
        <policyContent />
      </template>
    </modal>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";
import selectLocale from "../components/ui/selectLocale.vue";
import modal from "../components/ui/modal.vue";
import policyContent from "../components/privacy-policy/content.vue";

definePageMeta({ layout: false });

const { t, locale } = useI18n();
const { $contacts } = useNuxtApp();
const user = useSanctumUser();
// Посещаемость главной и цели: login, start, start_pricing, whatsapp, phone, email
const { reachGoal } = useMetrika();

const isLoggedIn = computed(() => Boolean(user.value));
const cabinetLink = computed(() => (isLoggedIn.value ? "/dashboard" : "/auth"));
const lang = computed(() => (locale.value === "kk" ? "kk" : "ru"));
const phoneDigits = String($contacts.phone).replace(/\D/g, "");
const year = new Date().getFullYear();
const policyVisible = ref(false);

const edsHelpUrl = computed(() => `https://egov.kz/cms/${lang.value}/services/pass_onlineecp`);

const navItems = ["features", "how", "security", "pricing", "faq", "contacts"];

const mockRows = [
  { key: "party_1", state: "signed", icon: "bi bi-check-lg" },
  { key: "party_2", state: "signed", icon: "bi bi-check-lg" },
  { key: "mediator", state: "waiting", icon: "bi bi-pen" },
];

const audience = [
  { key: "mediators", icon: "bi bi-briefcase", points: 5 },
  { key: "parties", icon: "bi bi-people", points: 5 },
];

const features = [
  { key: "templates", icon: "bi bi-journal-text" },
  { key: "documents", icon: "bi bi-file-earmark-text" },
  { key: "parties", icon: "bi bi-person-vcard" },
  { key: "eds", icon: "bi bi-pen" },
  { key: "verify", icon: "bi bi-qr-code" },
  { key: "notify", icon: "bi bi-envelope-check" },
];

/*
 * Плавное появление блоков при прокрутке.
 * Скрываем только то, что ниже первого экрана: видимое сразу не мигает.
 * Без JS и при «уменьшить движение» в системе всё показано как есть.
 * Значение директивы — порядковый номер в ряду, для задержки «лесенкой».
 */
let revealObserver = null;

const vReveal = {
  mounted(el, binding) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.setProperty("--reveal-delay", `${(Number(binding.value) || 0) * 90}ms`);
    el.classList.add("reveal");

    revealObserver ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target;
          target.classList.add("revealed");
          revealObserver.unobserve(target);

          // После появления убираем служебные классы, чтобы задержка не мешала эффекту наведения
          const cleanup = (event) => {
            if (event.target !== target || event.propertyName !== "opacity") return;
            target.classList.remove("reveal", "revealed");
            target.style.removeProperty("--reveal-delay");
            target.removeEventListener("transitionend", cleanup);
          };
          target.addEventListener("transitionend", cleanup);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    revealObserver.observe(el);
  },
  unmounted(el) {
    revealObserver?.unobserve(el);
  },
};

onBeforeUnmount(() => {
  revealObserver?.disconnect();
  revealObserver = null;
});

const security = [
  { key: "encryption", icon: "bi bi-lock" },
  { key: "access", icon: "bi bi-person-lock" },
  { key: "pdf", icon: "bi bi-file-earmark-lock" },
  { key: "login", icon: "bi bi-shield-lock" },
];

const areas = [
  { key: "civil", icon: "bi bi-bank" },
  { key: "criminal", icon: "bi bi-shield-exclamation" },
  { key: "administrative", icon: "bi bi-building" },
  { key: "family", icon: "bi bi-house-heart" },
];

/* ---------- SEO ----------
   Единственная индексируемая страница (остальные — noindex в nuxt.config).
   Адрес один для обоих языков (strategy: no_prefix), поисковик видит русскую версию */
const SITE_URL = `https://${$contacts.url}/`;
const OG_IMAGE = `${SITE_URL}og-image.png`;

useSeoMeta({
  title: () => t("landing.meta.title"),
  description: () => t("landing.meta.description"),
  robots: "index, follow",
  ogType: "website",
  ogSiteName: "E-Mediator",
  ogUrl: SITE_URL,
  ogTitle: () => t("landing.meta.title"),
  ogDescription: () => t("landing.meta.description"),
  ogImage: OG_IMAGE,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: () => t("landing.hero.title"),
  ogLocale: () => (lang.value === "kk" ? "kk_KZ" : "ru_RU"),
  twitterCard: "summary_large_image",
  twitterTitle: () => t("landing.meta.title"),
  twitterDescription: () => t("landing.meta.description"),
  twitterImage: OG_IMAGE,
});

// Структурированные данные: организация, сайт, сервис и частые вопросы
const structuredData = computed(() => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}#organization`,
      name: "E-Mediator",
      legalName: $contacts.legal_name[lang.value],
      url: SITE_URL,
      email: $contacts.email,
      telephone: $contacts.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: lang.value === "kk" ? "Әбіш Кекілбаев көш., 142" : "ул. Абиша Кекилбаева, 142",
        addressLocality: lang.value === "kk" ? "Орал" : "Уральск",
        postalCode: $contacts.postal_code,
        addressCountry: "KZ",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}#website`,
      name: "E-Mediator",
      url: SITE_URL,
      inLanguage: ["ru", "kk"],
      publisher: { "@id": `${SITE_URL}#organization` },
    },
    {
      "@type": "WebApplication",
      name: "E-Mediator",
      url: SITE_URL,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: t("landing.meta.description"),
      areaServed: { "@type": "Country", name: "Kazakhstan" },
      provider: { "@id": `${SITE_URL}#organization` },
    },
    {
      "@type": "FAQPage",
      mainEntity: [1, 2, 3, 4, 5, 6].map((n) => ({
        "@type": "Question",
        name: t(`landing.faq.q${n}`),
        acceptedAnswer: { "@type": "Answer", text: t(`landing.faq.a${n}`) },
      })),
    },
  ],
}));

useHead({
  htmlAttrs: { lang: () => lang.value },
  link: [{ rel: "canonical", href: SITE_URL }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: () => JSON.stringify(structuredData.value).replace(/</g, "\\u003c"),
    },
  ],
});
</script>
