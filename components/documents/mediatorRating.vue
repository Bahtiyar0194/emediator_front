<template>
  <!-- Оценка медиатора по соглашению, подписанному всеми (договор присоединения, пункт 8.6) -->
  <div class="mediator-rating" :class="{ done: rated }">
    <template v-if="rated">
      <span class="mediator-rating-stars" aria-hidden="true">
        <i v-for="n in 5" :key="n" :class="n <= rating.stars ? 'ph-duotone ph-star icon-filled on' : 'ph ph-star'"></i>
      </span>
      <span>{{ $t("pages.documents.rating.done", { stars: rating.stars }) }}</span>
    </template>

    <template v-else>
      <div class="min-w-0">
        <p class="mediator-rating-title">{{ $t("pages.documents.rating.title") }}</p>
        <p class="mediator-rating-hint">{{ $t("pages.documents.rating.hint") }}</p>
      </div>
      <div class="mediator-rating-stars" role="radiogroup" :aria-label="$t('pages.documents.rating.title')" @mouseleave="hover = 0">
        <button
          v-for="n in 5"
          :key="n"
          type="button"
          role="radio"
          :aria-checked="false"
          :aria-label="$t('pages.documents.rating.star', { count: n })"
          :disabled="busy"
          @mouseenter="hover = n"
          @focus="hover = n"
          @blur="hover = 0"
          @click="rate(n)"
        >
          <i :class="n <= hover ? 'ph-duotone ph-star icon-filled on' : 'ph ph-star'" aria-hidden="true"></i>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  uuid: { type: String, required: true },
  // { stars } из agreement/get: stars = null — ещё не оценил
  rating: { type: Object, required: true },
});

const emit = defineEmits(["update"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const busy = ref(false);
const hover = ref(0);

const rated = computed(() => props.rating.stars !== null);

const rate = async (stars) => {
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post(`agreement/rate/${props.uuid}`, { stars, lang: localeProperties.value.code });
    emit("update", data.rating);
    toast.success({ title: t("pages.documents.rating.saved") });
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};
</script>
