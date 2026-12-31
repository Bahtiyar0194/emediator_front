<template>
  <!-- Логотип E-Mediator (public/img/logo): полный везде, на телефоне тоже -->
  <span class="brand-logo" :class="`brand-logo-${size}`">
    <img src="/img/logo/logo-color.svg" alt="E-Mediator" width="614" height="136" class="brand-logo-light" />
    <img src="/img/logo/logo-dark-bg.svg" alt="E-Mediator" width="614" height="136" class="brand-logo-dark" />
  </span>
</template>

<script setup>
defineProps({
  // sm — подвал, md — шапки, lg — страница входа
  size: { type: String, default: "md" },
});
</script>
