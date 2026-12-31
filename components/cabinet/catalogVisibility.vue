<template>
  <!-- Согласие на публикацию в каталоге на главной (договор присоединения, 8.1 и 8.3) -->
  <section class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.catalog.title") }}</h2>
    <p>{{ $t("pages.profile.catalog.text") }}</p>

    <!-- Свои оценки: средняя — от rating_min оценок, кто оценил — не показывается (пункт 8.6) -->
    <p v-if="catalog.rating?.count" class="cabinet-rating">
      <i class="ph-duotone ph-star icon-filled rating-star" aria-hidden="true"></i>
      <span v-if="catalog.rating.average !== null">
        {{ $t("pages.profile.catalog.rating", { average: formatAverage(catalog.rating.average), count: catalog.rating.count }) }}
      </span>
      <span v-else>{{ $t("pages.profile.catalog.rating_few", { count: catalog.rating.count, min: catalog.rating_min }) }}</span>
    </p>

    <label class="custom-checkbox">
      <input type="checkbox" :checked="catalog.visible" :disabled="busy" @change="toggle($event.target)" />
      <span>{{ $t("pages.profile.catalog.consent") }}</span>
    </label>

    <div v-if="catalog.listed" class="cabinet-status mt-4" role="status">
      <p class="mb-0">
        <i class="ph ph-check-circle mr-1" aria-hidden="true"></i>
        <b>{{ $t("pages.profile.catalog.listed") }}</b>
        <nuxt-link to="/mediators" class="cabinet-link ml-2">{{ $t("pages.profile.catalog.view") }}</nuxt-link>
      </p>
    </div>

    <!-- Согласие есть, но чего-то не хватает: говорим, чего именно -->
    <div v-else-if="catalog.visible" class="cabinet-status returned mt-4" role="status">
      <p class="mb-1"><b>{{ $t("pages.profile.catalog.not_listed") }}</b></p>
      <ul class="mb-0 pl-5 list-disc">
        <li v-for="key in reasons" :key="key">{{ $t(`pages.profile.catalog.missing.${key}`) }}</li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  // { visible, listed, missing: [...] } из /cabinet/profile
  catalog: { type: Object, required: true },
});

const emit = defineEmits(["update"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const busy = ref(false);

const formatAverage = (value) => Number(value).toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const reasons = computed(() => props.catalog.missing.filter((key) => key !== "consent"));

const toggle = async (input) => {
  const visible = input.checked;
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/catalog", { visible }, { params: { lang: localeProperties.value.code } });
    emit("update", data.catalog);
    toast.success({ title: t(visible ? "pages.profile.catalog.on" : "pages.profile.catalog.off") });
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
    input.checked = !visible; // не сохранилось — галочка возвращается
  } finally {
    busy.value = false;
  }
};
</script>
