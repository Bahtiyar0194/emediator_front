<template>
  <!-- Оценки медиатора в карточке пользователя: проверка и исключение (договор присоединения, пункт 8.7).
       Кто оценил — видят только владелец и главный администратор, медиатор — никогда -->
  <section v-if="data && data.items.length" class="signatures-panel">
    <p class="text-inactive mb-1">{{ $t("pages.users.ratings.title") }}</p>
    <p class="font-semibold mb-1">
      <i class="ph-duotone ph-star icon-filled rating-star" aria-hidden="true"></i>
      {{
        data.summary.average !== null
          ? $t("pages.users.ratings.summary", { average: formatAverage(data.summary.average), count: data.summary.count })
          : $t("pages.users.ratings.summary_few", { count: data.summary.count, min: 3 })
      }}
    </p>
    <p class="text-inactive text-sm mb-3">{{ $t("pages.users.ratings.hint") }}</p>

    <ul class="signatures-history">
      <li v-for="item in data.items" :key="item.id" class="signatures-history-row" :class="{ 'opacity-60': item.excluded }">
        <span class="signatures-history-amount tabular-nums">
          <i class="ph-duotone ph-star icon-filled rating-star" aria-hidden="true"></i>
          {{ item.stars }}
        </span>
        <span class="min-w-0 flex-1">
          <b>{{ item.rater }}</b>
          <span class="block text-inactive text-sm whitespace-normal">
            {{ formatDateTime(item.rated_at, localeProperties.code) }} ·
            {{ $t("pages.users.ratings.agreement", { date: formatDateOnly(item.agreement_date) }) }}
            <template v-if="item.excluded"> · {{ $t("pages.users.ratings.excluded") }}</template>
          </span>
        </span>
        <button type="button" class="btn btn-sm btn-light" :disabled="pending" @click="toggle(item)">
          {{ $t(item.excluded ? "pages.users.ratings.restore" : "pages.users.ratings.exclude") }}
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { ref, watch } from "vue";
import { formatDateOnly, formatDateTime } from "../../utils/formatDate";

const props = defineProps({
  userId: { type: Number, required: true },
});

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const data = ref(null);
const pending = ref(false);

const formatAverage = (value) => Number(value).toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const load = async () => {
  try {
    data.value = (await $axiosPlugin.get(`/ratings/user/${props.userId}`)).data;
  } catch {
    data.value = null;
  }
};

const toggle = async (item) => {
  if (!item.excluded && !window.confirm(t("pages.users.ratings.confirm_exclude"))) return;

  pending.value = true;

  try {
    data.value = (
      await $axiosPlugin.post(`/ratings/${item.id}/exclude`, { excluded: !item.excluded, lang: localeProperties.value.code })
    ).data;
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
  } finally {
    pending.value = false;
  }
};

// Карточка открывается для разных пользователей без пересоздания панели
watch(() => props.userId, load, { immediate: true });
</script>
