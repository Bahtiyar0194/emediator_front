<template>
  <!-- Логотип E-Mediator (public/img/logo). compact — на узком экране только знак -->
  <span class="brand-logo" :class="[`brand-logo-${size}`, { 'brand-logo-compact': compact }]">
    <img src="/img/logo/logo-color.svg" alt="E-Mediator" width="614" height="136" class="brand-logo-full brand-logo-light" />
    <img src="/img/logo/logo-dark-bg.svg" alt="E-Mediator" width="614" height="136" class="brand-logo-full brand-logo-dark" />
    <template v-if="compact">
      <img src="/img/logo/mark-color.svg" alt="E-Mediator" width="136" height="136" class="brand-logo-mark brand-logo-light" />
      <img src="/img/logo/mark-dark-bg.svg" alt="E-Mediator" width="136" height="136" class="brand-logo-mark brand-logo-dark" />
    </template>
  </span>
</template>

<script setup>
defineProps({
  // sm — подвал, md — шапки, lg — страница входа
  size: { type: String, default: "md" },
  compact: { type: Boolean, default: false },
});
</script>
