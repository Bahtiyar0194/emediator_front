<template>
  <!-- Остаток подписей в пакете — рядом с кнопкой «Создать соглашение» -->
  <span
    class="signatures-chip"
    :class="{ empty: balance < 1, low: balance > 0 && balance <= 2 }"
    :title="reserved > 0 ? $t('billing.reserved_hint', { count: reserved }) : $t('billing.one_signature')"
  >
    <i class="pi pi-pen-to-square" aria-hidden="true"></i>
    {{ $t("billing.signatures_left", { count: balance }) }}
  </span>
</template>

<script setup>
defineProps({
  balance: {
    type: Number,
    default: 0,
  },
  // Сколько подписей зарезервировано: соглашения созданы, но ещё не подписаны всеми
  reserved: {
    type: Number,
    default: 0,
  },
});
</script>
