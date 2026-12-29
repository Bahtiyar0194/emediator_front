<template>
  <div class="landing">
    <landingHeader :showMediators="true" />

    <main>
      <mediatorCatalog :mediators="catalog" />
    </main>

    <landingFooter />
  </div>
</template>

<script setup>
import { computed, provide } from "vue";
import landingHeader from "../components/landing/landingHeader.vue";
import landingFooter from "../components/landing/landingFooter.vue";
import mediatorCatalog from "../components/landing/mediatorCatalog.vue";

definePageMeta({ layout: false });

const { t, locale } = useI18n();
const { $contacts } = useNuxtApp();

// Посещаемость и цели каталога (catalog_profile, catalog_phone, catalog_call, catalog_whatsapp)
const { reachGoal } = useMetrika();
provide("reachGoal", reachGoal);

const catalog = await useMediatorCatalog();
const lang = computed(() => (locale.value === "kk" ? "kk" : "ru"));

/* ---------- SEO ----------
   Вторая индексируемая страница после главной (robots.txt, sitemap.xml) */
const PAGE_URL = `https://${$contacts.url}/mediators`;
const OG_IMAGE = `https://${$contacts.url}/og-image.png`;

useSeoMeta({
  title: () => t("landing.catalog.meta.title"),
  description: () => t("landing.catalog.meta.description"),
  robots: "index, follow",
  ogType: "website",
  ogSiteName: "E-Mediator",
  ogUrl: PAGE_URL,
  ogTitle: () => t("landing.catalog.meta.title"),
  ogDescription: () => t("landing.catalog.meta.description"),
  ogImage: OG_IMAGE,
  ogLocale: () => (lang.value === "kk" ? "kk_KZ" : "ru_RU"),
  twitterCard: "summary_large_image",
});

useHead({
  htmlAttrs: { lang: () => lang.value },
  link: [{ rel: "canonical", href: PAGE_URL }],
});
</script>
