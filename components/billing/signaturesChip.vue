<template>
  <!-- Остаток подписей рядом с кнопкой «Создать соглашение»; клик открывает пояснение о пакете -->
  <button
    type="button"
    class="signatures-chip"
    :class="{ empty: balance < 1, low: balance > 0 && balance <= 2 }"
    :title="$t('billing.info.details')"
    @click="$emit('open')"
  >
    <i class="pi pi-pen-to-square" aria-hidden="true"></i>
    {{
      starterOnly && balance > 0
        ? $t("billing.chip_starter", { count: balance })
        : $t("billing.chip", { count: balance })
    }}
    <i class="pi pi-question-circle signatures-chip-help" aria-hidden="true"></i>
  </button>
</template>

<script setup>
defineProps({
  balance: {
    type: Number,
    default: 0,
  },
  // Пока не было покупок — все подписи стартовые, пишем «бесплатных»
  starterOnly: {
    type: Boolean,
    default: false,
  },
});

defineEmits(["open"]);
</script>
