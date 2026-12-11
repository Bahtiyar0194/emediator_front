<template>
  <!-- Остаток подписей в шапке кабинета: число на виду, подробности — по нажатию -->
  <button
    v-if="billing?.payer"
    type="button"
    class="sig-chip"
    :class="state"
    :title="title"
    :aria-label="title"
    @click="openModal()"
  >
    <span class="sig-chip-icon" aria-hidden="true">
      <i class="pi" :class="state === 'empty' ? 'pi-exclamation-circle' : 'pi-pen-to-square'"></i>
    </span>
    <span class="sig-chip-count">{{ balance }}</span>
    <span class="sig-chip-label">{{ label }}</span>
    <span v-if="billing.starter_only && balance > 0" class="sig-chip-gift" aria-hidden="true">
      <i class="pi pi-gift"></i>
    </span>
  </button>
</template>

<script setup>
import { computed, watch } from "vue";

const { t } = useI18n();
const authUser = useSanctumUser();
const { billing, load, openModal } = useBilling();

// Вошёл другой пользователь (выход и вход без перезагрузки) — свой баланс, не прежний
watch(
  () => authUser.value?.user_id,
  (id) => {
    billing.value = null;
    if (id) load();
  },
  { immediate: true },
);

const balance = computed(() => billing.value?.balance ?? 0);

const state = computed(() => {
  if (balance.value < 1) return "empty";
  if (balance.value <= 2) return "low";
  return "ok";
});

// Подпись под числом: «подписи» / «бесплатно» / «пополнить»
const label = computed(() => {
  if (state.value === "empty") return t("billing.header.empty");
  return billing.value?.starter_only ? t("billing.header.free") : t("billing.header.label");
});

const title = computed(() =>
  billing.value?.starter_only && balance.value > 0
    ? t("billing.chip_starter", { count: balance.value })
    : t("billing.chip", { count: balance.value }),
);
</script>
