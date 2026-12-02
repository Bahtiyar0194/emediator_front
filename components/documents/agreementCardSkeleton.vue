<template>
  <!-- Карточка-заглушка мобильного списка соглашений -->
  <div class="card p-4 flex flex-col gap-3" aria-hidden="true">
    <div class="flex justify-between items-start gap-3">
      <span class="skeleton skeleton-text w-2/3"></span>
      <span class="skeleton skeleton-text w-16"></span>
    </div>
    <div class="flex items-center gap-2">
      <span class="skeleton skeleton-circle w-6 h-6"></span>
      <span class="skeleton skeleton-text w-32"></span>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div class="flex flex-col gap-1.5">
        <span class="skeleton h-2.5 w-20 rounded-full"></span>
        <span class="skeleton skeleton-badge w-24"></span>
      </div>
      <div class="flex flex-col gap-1.5">
        <span class="skeleton h-2.5 w-20 rounded-full"></span>
        <span class="skeleton skeleton-badge w-24"></span>
      </div>
    </div>
  </div>
</template>
